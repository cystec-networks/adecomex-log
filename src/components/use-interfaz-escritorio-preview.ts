import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useCurrentUser } from "@/lib/auth-hooks";
import { supabase } from "@/integrations/supabase/client";
import { ANCHO_MINIMO_ESCRITORIO, claveInterfazEscritorio, EVENTO_INTERFAZ_ESCRITORIO, normalizarPreferenciasInterfaz, puedeVerInterfazEscritorio, type ModoInterfaz, type PreferenciasInterfazEscritorio } from "@/lib/interfaz-escritorio-vista-previa";
import { elegirPreferenciaSincronizada, guardarPreferenciaCuenta, leerPreferenciaCuenta, type EstadoSincronizacionPreferencia } from "@/lib/preferencias-cuenta";

const CLAVE_CUENTA = "interfaz-escritorio-preferencias-v1";

export function useInterfazEscritorioPreview(aplicarEnDocumento = true) {
  const { user, loading } = useCurrentUser();
  const usuarioId = user?.id;
  const disponible = puedeVerInterfazEscritorio(usuarioId);
  const clave = usuarioId ? claveInterfazEscritorio(usuarioId) : null;
  const [preferencias, setPreferencias] = useState<PreferenciasInterfazEscritorio>(() => normalizarPreferenciasInterfaz(null, null));
  const [pantallaEscritorio, setPantallaEscritorio] = useState(false);
  const [sincronizacion, setSincronizacion] = useState<EstadoSincronizacionPreferencia>("local");
  const preferenciasRef = useRef(preferencias);
  const revision = useRef(0);
  const montado = useRef(true);
  const colaGuardado = useRef<Promise<void>>(Promise.resolve());

  useEffect(() => { montado.current = true; return () => { montado.current = false; }; }, []);

  const instalar = useCallback((siguiente: PreferenciasInterfazEscritorio) => {
    preferenciasRef.current = siguiente;
    if (montado.current) setPreferencias(siguiente);
  }, []);

  const guardarLocal = useCallback((siguiente: PreferenciasInterfazEscritorio) => {
    try { if (clave) localStorage.setItem(clave, JSON.stringify(siguiente)); } catch { /* La cuenta es el respaldo principal. */ }
  }, [clave]);

  const programarGuardado = useCallback((siguiente: PreferenciasInterfazEscritorio) => {
    if (!usuarioId || !disponible) { if (montado.current) setSincronizacion("local"); return; }
    if (montado.current) setSincronizacion("cargando");
    colaGuardado.current = colaGuardado.current.then(async () => {
      try {
        await guardarPreferenciaCuenta(supabase, usuarioId, CLAVE_CUENTA, siguiente);
        if (montado.current && preferenciasRef.current.actualizadoEn === siguiente.actualizadoEn) setSincronizacion("cuenta");
      } catch {
        if (montado.current && preferenciasRef.current.actualizadoEn === siguiente.actualizadoEn) setSincronizacion("local");
      }
    });
  }, [disponible, usuarioId]);

  useEffect(() => {
    revision.current += 1;
    let activo = true;
    const leer = () => {
      revision.current += 1;
      let guardado: unknown = null;
      try { guardado = clave ? JSON.parse(localStorage.getItem(clave) ?? "null") : null; } catch { /* Defaults below. */ }
      instalar(normalizarPreferenciasInterfaz(usuarioId, guardado));
    };
    leer();
    const revisionInicial = revision.current;
    window.addEventListener(EVENTO_INTERFAZ_ESCRITORIO, leer);
    window.addEventListener("storage", leer);
    if (!usuarioId || !disponible) setSincronizacion("local");
    else {
      setSincronizacion("cargando");
      const local = preferenciasRef.current;
      void leerPreferenciaCuenta(supabase, usuarioId, CLAVE_CUENTA).then(remota => {
        if (!activo || revision.current !== revisionInicial) return;
        const eleccion = elegirPreferenciaSincronizada(local, remota, valor => normalizarPreferenciasInterfaz(usuarioId, valor));
        let siguiente = eleccion.valor;
        if (eleccion.subir && !siguiente.actualizadoEn) siguiente = { ...siguiente, actualizadoEn: new Date().toISOString() };
        instalar(siguiente);
        guardarLocal(siguiente);
        // Cada instancia aplica la misma respuesta; solo los cambios del usuario emiten el evento.
        // Solo la instancia del marco principal migra automáticamente el respaldo local.
        if (eleccion.subir && aplicarEnDocumento) programarGuardado(siguiente);
        else if (eleccion.subir) setSincronizacion("local");
        else setSincronizacion("cuenta");
      }).catch(() => {
        if (activo && revision.current === revisionInicial) setSincronizacion("local");
      });
    }
    return () => {
      activo = false;
      window.removeEventListener(EVENTO_INTERFAZ_ESCRITORIO, leer);
      window.removeEventListener("storage", leer);
    };
  }, [aplicarEnDocumento, clave, disponible, guardarLocal, instalar, programarGuardado, usuarioId]);

  useEffect(() => {
    if (!preferencias.activa) return;
    const consulta = window.matchMedia(`(min-width: ${ANCHO_MINIMO_ESCRITORIO}px)`);
    const actualizar = () => setPantallaEscritorio(consulta.matches);
    actualizar();
    consulta.addEventListener("change", actualizar);
    return () => consulta.removeEventListener("change", actualizar);
  }, [preferencias.activa]);

  const modo: ModoInterfaz = preferencias.activa ? (pantallaEscritorio ? "escritorio" : "tactil") : "adaptable";

  useEffect(() => {
    if (!aplicarEnDocumento) return;
    const raiz = document.documentElement;
    const modoAnterior = raiz.getAttribute("data-modo-interfaz");
    const tamanoAnterior = raiz.getAttribute("data-tamano-interfaz");
    if (preferencias.activa) {
      raiz.setAttribute("data-modo-interfaz", modo);
      raiz.setAttribute("data-tamano-interfaz", preferencias.tamano);
    } else {
      raiz.removeAttribute("data-modo-interfaz");
      raiz.removeAttribute("data-tamano-interfaz");
    }
    return () => {
      if (modoAnterior === null) raiz.removeAttribute("data-modo-interfaz"); else raiz.setAttribute("data-modo-interfaz", modoAnterior);
      if (tamanoAnterior === null) raiz.removeAttribute("data-tamano-interfaz"); else raiz.setAttribute("data-tamano-interfaz", tamanoAnterior);
    };
  }, [aplicarEnDocumento, modo, preferencias.activa, preferencias.tamano]);

  const actualizar = useCallback((cambio: Partial<PreferenciasInterfazEscritorio>) => {
    revision.current += 1;
    const siguiente = normalizarPreferenciasInterfaz(usuarioId, { ...preferenciasRef.current, ...cambio, actualizadoEn: new Date().toISOString() });
    instalar(siguiente);
    guardarLocal(siguiente);
    programarGuardado(siguiente);
    window.dispatchEvent(new Event(EVENTO_INTERFAZ_ESCRITORIO));
  }, [guardarLocal, instalar, programarGuardado, usuarioId]);

  return useMemo(() => ({
    ...preferencias,
    disponible,
    cargando: loading,
    modo,
    actualizar,
    sincronizacion,
  }), [actualizar, disponible, loading, modo, preferencias, sincronizacion]);
}
