import { puedeVerPresentacionNueva } from "./presentacion-vistas";

export const CLAVE_LISTADO_PREVIO = "adecomex:listado-expedientes:v1";
export const EVENTO_LISTADO_PREVIO = "adecomex:listado-expedientes-preferencia";
export function puedeVerListadoPrevio(id: string | null | undefined) {
  return puedeVerPresentacionNueva(id);
}
export function listadoPrevioActivo(id: string | null | undefined, preferencia: string | null) {
  return puedeVerListadoPrevio(id) && preferencia !== "anterior";
}