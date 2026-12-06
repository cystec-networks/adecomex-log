import type { QueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { limpiarCachePdf } from "./pdf-cache-navegador";

const PROPIETARIO = "adecomex-pdf-cache-usuario";
const EVENTO = "adecomex-pdf-cache-invalidada";
export function esConsultaArchivo(clave: readonly unknown[]): boolean {
  return typeof clave[0] === "string" && /^(documentos|documento-versiones|archivos-|facturas|factura-|vista-previa)/.test(clave[0]);
}
export function crearControlSesionCache(limpiar: () => Promise<void>, inicial: string | null = null) {
  let anterior = inicial;
  return (usuario: string | null, evento: string): Promise<void> => {
    const borrar = !usuario || usuario !== anterior || evento === "SIGNED_OUT";
    anterior = usuario;
    return borrar ? limpiar() : Promise.resolve();
  };
}
/** Mounted globally; no auth API calls inside the auth callback. */
export function instalarLimpiezaCachePdf(queryClient: QueryClient): () => void {
  let propietario: string | null = null;
  try { propietario = localStorage.getItem(PROPIETARIO); } catch { /* unavailable */ }
  const limpiarYNotificar = async () => {
    const trabajo = limpiarCachePdf(); // Synchronously invalidates in-flight readers/writers.
    try { localStorage.setItem(EVENTO, crypto.randomUUID()); } catch { /* unavailable */ }
    await trabajo;
  };
  const cambiar = crearControlSesionCache(limpiarYNotificar, propietario);
  const { data } = supabase.auth.onAuthStateChange((evento, sesion) => {
    const usuario = sesion?.user.id ?? null;
    void cambiar(usuario, evento);
    try {
      if (usuario) localStorage.setItem(PROPIETARIO, usuario);
      else localStorage.removeItem(PROPIETARIO);
    } catch { /* unavailable */ }
  });
  // Every file replacement/trash/restore already invalidates these read queries.
  const desuscribir = queryClient.getQueryCache().subscribe((evento) => {
    if (evento.type === "updated" && evento.action.type === "invalidate" && esConsultaArchivo(evento.query.queryKey)) {
      void limpiarYNotificar();
    }
  });
  const recibir = (evento: StorageEvent) => {
    if (evento.key === EVENTO || evento.key === PROPIETARIO) void limpiarCachePdf();
  };
  window.addEventListener("storage", recibir);
  return () => {
    data.subscription.unsubscribe();
    desuscribir();
    window.removeEventListener("storage", recibir);
  };
}