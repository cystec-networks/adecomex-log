import { useCallback, useEffect, useMemo, useSyncExternalStore } from "react";
import { useCurrentUser } from "@/lib/auth-hooks";
import { supabase } from "@/integrations/supabase/client";
import { CLAVE_VISTA_PREVIA_BARRA } from "@/lib/barra-expediente-vista-previa";
import { CLAVE_LISTADO_PREVIO } from "@/lib/listado-expedientes-vista-previa";
import { CLAVE_PANEL_DOS_NIVELES } from "@/lib/panel-expediente-dos-niveles";
import { elegirPreferenciaSincronizada, guardarPreferenciaCuenta, leerPreferenciaCuenta, type EstadoSincronizacionPreferencia } from "@/lib/preferencias-cuenta";
import {
  CLAVE_CUENTA_PRESENTACION, claveLocalPresentacion, EVENTO_PRESENTACION, migrarPresentacionLocal, normalizarPresentacion,
  PRESENTACION_INICIAL, puedeVerPresentacionNueva, type PreferenciasPresentacion,
} from "@/lib/presentacion-vistas";

type Estado = { usuarioId: string | null; preferencias: PreferenciasPresentacion; cargado: boolean; sincronizacion: EstadoSincronizacionPreferencia };

// One shared copy for the shell, the list and the detail, so they can never disagree.
let estado: Estado = { usuarioId: null, preferencias: PRESENTACION_INICIAL, cargado: false, sincronizacion: "local" };
const INICIAL_SERVIDOR = estado;
const oyentes = new Set<() => void>();
let revision = 0;
let cola: Promise<void> = Promise.resolve();

function publicar(siguiente: Estado) { estado = siguiente; oyentes.forEach(o => o()); }
function suscribir(oyente: () => void) { oyentes.add(oyente); return () => { oyentes.delete(oyente); }; }

function leerLocal(usuarioId: string): PreferenciasPresentacion {
  try {
    const guardado = localStorage.getItem(claveLocalPresentacion(usuarioId));
    if (guardado) return normalizarPresentacion(JSON.parse(guardado));
    return migrarPresentacionLocal({
      listado: localStorage.getItem(CLAVE_LISTADO_PREVIO),
      barra: localStorage.getItem(CLAVE_VISTA_PREVIA_BARRA),
      panel: localStorage.getItem(CLAVE_PANEL_DOS_NIVELES),
      marco: localStorage.getItem(`adecomex:marco-comun:v1:${usuarioId}`),
    });
  } catch { return PRESENTACION_INICIAL; }
}

function guardarLocal(usuarioId: string, valor: PreferenciasPresentacion) {
  try { localStorage.setItem(claveLocalPresentacion(usuarioId), JSON.stringify(valor)); } catch { /* The account copy is the main one. */ }
}

function subir(usuarioId: string, valor: PreferenciasPresentacion) {
  publicar({ ...estado, sincronizacion: "cargando" });
  cola = cola.then(async () => {
    let destino: EstadoSincronizacionPreferencia = "cuenta";
    try { await guardarPreferenciaCuenta(supabase, usuarioId, CLAVE_CUENTA_PRESENTACION, valor); } catch { destino = "local"; }
    if (estado.usuarioId === usuarioId && estado.preferencias.actualizadoEn === valor.actualizadoEn) publicar({ ...estado, sincronizacion: destino });
  });
}

function cargar(usuarioId: string) {
  if (estado.usuarioId === usuarioId) return;
  const marca = ++revision;
  const local = leerLocal(usuarioId);
  publicar({ usuarioId, preferencias: local, cargado: false, sincronizacion: "cargando" });
  void leerPreferenciaCuenta(supabase, usuarioId, CLAVE_CUENTA_PRESENTACION).then(remota => {
    if (revision !== marca) return;
    const eleccion = elegirPreferenciaSincronizada(local, remota, normalizarPresentacion);
    let valor = eleccion.valor;
    if (eleccion.subir && !valor.actualizadoEn) valor = { ...valor, actualizadoEn: new Date().toISOString() };
    guardarLocal(usuarioId, valor);
    publicar({ usuarioId, preferencias: valor, cargado: true, sincronizacion: eleccion.subir ? "cargando" : "cuenta" });
    if (eleccion.subir) subir(usuarioId, valor);
  }).catch(() => {
    if (revision === marca) publicar({ usuarioId, preferencias: local, cargado: true, sincronizacion: "local" });
  });
}

function actualizarPresentacion(cambio: Partial<Omit<PreferenciasPresentacion, "actualizadoEn">>) {
  const usuarioId = estado.usuarioId;
  if (!usuarioId) return;
  revision += 1;
  const valor = normalizarPresentacion({ ...estado.preferencias, ...cambio, actualizadoEn: new Date().toISOString() });
  guardarLocal(usuarioId, valor);
  publicar({ usuarioId, preferencias: valor, cargado: true, sincronizacion: "cargando" });
  subir(usuarioId, valor);
  window.dispatchEvent(new Event(EVENTO_PRESENTACION));
}

/** Per-person choice of the new list, detail bar, two-level panel and common frame, kept in the account. */
export function usePresentacionVistas() {
  const { user } = useCurrentUser();
  const usuarioId = user?.id ?? null;
  const disponible = puedeVerPresentacionNueva(usuarioId);
  const actual = useSyncExternalStore(suscribir, () => estado, () => INICIAL_SERVIDOR);

  useEffect(() => {
    if (!usuarioId || !disponible) return;
    cargar(usuarioId);
    // Another tab of the same browser changed the choice.
    const alCambiar = (evento: StorageEvent) => {
      if (evento.key !== claveLocalPresentacion(usuarioId) || estado.usuarioId !== usuarioId) return;
      revision += 1;
      publicar({ ...estado, preferencias: leerLocal(usuarioId), cargado: true });
    };
    window.addEventListener("storage", alCambiar);
    return () => window.removeEventListener("storage", alCambiar);
  }, [disponible, usuarioId]);

  const propio = disponible && actual.usuarioId === usuarioId;
  const actualizar = useCallback((cambio: Partial<Omit<PreferenciasPresentacion, "actualizadoEn">>) => {
    if (disponible) actualizarPresentacion(cambio);
  }, [disponible]);

  return useMemo(() => ({
    disponible,
    usuarioId: usuarioId ?? undefined,
    // Until the account answers, keep what this browser last knew (same first paint as before).
    listado: disponible && (propio ? actual.preferencias.listado : true),
    barra: propio && actual.preferencias.barra,
    panel: propio ? actual.preferencias.panel : true,
    marco: propio ? actual.preferencias.marco : true,
    cargado: propio && actual.cargado,
    sincronizacion: propio ? actual.sincronizacion : "local" as EstadoSincronizacionPreferencia,
    actualizar,
  }), [actual, actualizar, disponible, propio, usuarioId]);
}
