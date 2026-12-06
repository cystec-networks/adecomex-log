import { useCallback, useEffect, useMemo, useState } from "react";
import { useCurrentUser } from "@/lib/auth-hooks";
import { ANCHO_MINIMO_ESCRITORIO, claveInterfazEscritorio, EVENTO_INTERFAZ_ESCRITORIO, normalizarPreferenciasInterfaz, puedeVerInterfazEscritorio, type ModoInterfaz, type PreferenciasInterfazEscritorio } from "@/lib/interfaz-escritorio-vista-previa";

export function useInterfazEscritorioPreview(aplicarEnDocumento = true) {
  const { user, loading } = useCurrentUser();
  const usuarioId = user?.id;
  const clave = usuarioId ? claveInterfazEscritorio(usuarioId) : null;
  const [preferencias, setPreferencias] = useState<PreferenciasInterfazEscritorio>(() => normalizarPreferenciasInterfaz(null, null));
  const [pantallaEscritorio, setPantallaEscritorio] = useState(false);

  useEffect(() => {
    const leer = () => {
      let guardado: unknown = null;
      try { guardado = clave ? JSON.parse(localStorage.getItem(clave) ?? "null") : null; } catch { /* Defaults below. */ }
      setPreferencias(normalizarPreferenciasInterfaz(usuarioId, guardado));
    };
    leer();
    window.addEventListener(EVENTO_INTERFAZ_ESCRITORIO, leer);
    window.addEventListener("storage", leer);
    return () => {
      window.removeEventListener(EVENTO_INTERFAZ_ESCRITORIO, leer);
      window.removeEventListener("storage", leer);
    };
  }, [clave, usuarioId]);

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
    const siguiente = normalizarPreferenciasInterfaz(usuarioId, { ...preferencias, ...cambio });
    setPreferencias(siguiente);
    try { if (clave) localStorage.setItem(clave, JSON.stringify(siguiente)); } catch { /* Session-only preference. */ }
    window.dispatchEvent(new Event(EVENTO_INTERFAZ_ESCRITORIO));
  }, [clave, preferencias, usuarioId]);

  return useMemo(() => ({
    ...preferencias,
    disponible: puedeVerInterfazEscritorio(usuarioId),
    cargando: loading,
    modo,
    actualizar,
  }), [actualizar, loading, modo, preferencias, usuarioId]);
}
