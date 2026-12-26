import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { X } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useReminders, leerTodasLasFilas } from "@/lib/reminders";
import { useMyRoles } from "@/lib/auth-hooks";
import { puedeVerRentabilidad } from "@/lib/rentabilidad-transporte";
import { AGENTE_AVISO_MS, elegirAvisoAgente, colocarBurbuja, puedeMostrarAviso, type AvisoAgente, type RectAgente } from "@/lib/agente-aviso";

export function AgenteBurbuja({ usuarioId, sesion, icono, pantalla, activo, onSaludo }: {
  usuarioId: string; sesion: string; icono: RectAgente; pantalla: { ancho: number; alto: number }; activo: boolean; onSaludo: () => void;
}) {
  const reminders = useReminders();
  const roles = useMyRoles();
  const viajes = useQuery({ queryKey: ["agente-viajes-sin-facturar", usuarioId], enabled: activo && puedeVerRentabilidad(roles.data ?? []), staleTime: 300000,
    queryFn: () => leerTodasLasFilas((a, b) => supabase.from("v_transporte_viajes_facturados").select("transporte_id,numero_viaje,estado,cantidad_viajes,total_pedido,facturado_transporte,cierre_id").in("estado", ["entregado", "facturado"]).is("cierre_id", null).order("transporte_id").range(a, b), "avisos de viajes del Agente") });
  const [aviso, setAviso] = useState<AvisoAgente | null>(null);
  const [rect, setRect] = useState<RectAgente | null>(null);
  const [terminado, setTerminado] = useState(false);
  const clave = `agente-aviso:${usuarioId}:${sesion}`;
  useEffect(() => { if (!activo) setAviso(null); }, [activo]);
  useEffect(() => {
    if (!activo || terminado || reminders.isLoading || reminders.isError || roles.isLoading || (puedeVerRentabilidad(roles.data ?? []) && !viajes.isSuccess)) return;
    const candidato = elegirAvisoAgente(reminders.visible, viajes.data ?? []);
    let visto = false;
    try { visto = sessionStorage.getItem(clave) === "1"; } catch { visto = true; }
    if (!puedeMostrarAviso(activo, visto, candidato)) return;
    const medir = () => {
      const botones = Array.from(document.querySelectorAll("[data-tabla-acciones] button, [data-tabla-acciones] a, tbody button, tbody a")).map((e) => e.getBoundingClientRect()).filter((r) => r.width > 0 && r.height > 0);
      const lugar = colocarBurbuja(icono, pantalla, botones);
      if (!lugar) return;
      try { sessionStorage.setItem(clave, "1"); } catch { return; }
      setRect(lugar); setAviso(candidato); setTerminado(true); onSaludo();
    };
    medir();
  }, [activo, terminado, reminders.isLoading, reminders.isError, reminders.visible, roles.isLoading, roles.data, viajes.isSuccess, viajes.data, clave, icono, pantalla, onSaludo]);
  useEffect(() => {
    if (!aviso) return;
    const timer = window.setTimeout(() => setAviso(null), AGENTE_AVISO_MS);
    return () => window.clearTimeout(timer);
  }, [aviso]);
  useEffect(() => {
    if (!aviso) return;
    const revisar = () => {
      const botones = Array.from(document.querySelectorAll("[data-tabla-acciones] button, [data-tabla-acciones] a, tbody button, tbody a")).map((e) => e.getBoundingClientRect()).filter((r) => r.width > 0 && r.height > 0);
      const lugar = colocarBurbuja(icono, pantalla, botones);
      if (!lugar) setAviso(null); else setRect(lugar);
    };
    revisar(); window.addEventListener("scroll", revisar, true); window.addEventListener("resize", revisar);
    const observer = new MutationObserver(revisar);
    const main = document.querySelector("main");
    if (main) observer.observe(main, { childList: true, subtree: true });
    return () => { observer.disconnect(); window.removeEventListener("scroll", revisar, true); window.removeEventListener("resize", revisar); };
  }, [aviso, icono.x, icono.y, icono.width, icono.height, pantalla.ancho, pantalla.alto]);
  if (!aviso || !rect || !activo) return null;
  return <aside data-testid="agente-burbuja" aria-label="Aviso del Agente" className="agente-burbuja fixed flex flex-col justify-between rounded-lg border bg-popover p-3 text-popover-foreground shadow-sm" style={{ left: rect.x, top: rect.y, width: rect.width, height: rect.height }}>
    <div className="flex items-start gap-2"><p role="status" className="line-clamp-3 min-w-0 flex-1 text-[12px] leading-4">{aviso.texto}</p><button type="button" className="shrink-0 rounded focus-visible:ring-2 focus-visible:ring-ring" aria-label="Cerrar aviso del Agente" onClick={() => setAviso(null)}><X className="h-4 w-4" /></button></div>
    <Link to={aviso.href} onClick={() => setAviso(null)} className="self-start text-[12px] font-medium text-primary">Ver →</Link>
  </aside>;
}