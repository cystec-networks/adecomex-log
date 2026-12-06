import { useEffect, useState } from "react";
import { useCurrentUser } from "@/lib/auth-hooks";
import { CLAVE_LISTADO_PREVIO, EVENTO_LISTADO_PREVIO, listadoPrevioActivo, puedeVerListadoPrevio } from "@/lib/listado-expedientes-vista-previa";

export function useListadoExpedientesPreview() {
  const { user } = useCurrentUser();
  const [preferencia, setPreferencia] = useState<string | null>(null);
  useEffect(() => {
    const leer = () => {
      try { setPreferencia(localStorage.getItem(CLAVE_LISTADO_PREVIO)); } catch { setPreferencia(null); }
    };
    leer();
    window.addEventListener(EVENTO_LISTADO_PREVIO, leer);
    window.addEventListener("storage", leer);
    return () => {
      window.removeEventListener(EVENTO_LISTADO_PREVIO, leer);
      window.removeEventListener("storage", leer);
    };
  }, []);
  const activa = listadoPrevioActivo(user?.id, preferencia);
  const alternar = () => {
    const valor = activa ? "anterior" : "activa";
    setPreferencia(valor);
    try { localStorage.setItem(CLAVE_LISTADO_PREVIO, valor); } catch { /* Session-only fallback. */ }
    window.dispatchEvent(new Event(EVENTO_LISTADO_PREVIO));
  };
  return { activa, disponible: puedeVerListadoPrevio(user?.id), usuarioId: user?.id, alternar };
}