import { USUARIO_VISTA_PREVIA_BARRA } from "./barra-expediente-vista-previa";

export const CLAVE_LISTADO_PREVIO = "adecomex:listado-expedientes:v1";
export const EVENTO_LISTADO_PREVIO = "adecomex:listado-expedientes-preferencia";
export function puedeVerListadoPrevio(id: string | null | undefined) {
  return id === USUARIO_VISTA_PREVIA_BARRA;
}
export function listadoPrevioActivo(id: string | null | undefined, preferencia: string | null) {
  return puedeVerListadoPrevio(id) && preferencia !== "anterior";
}