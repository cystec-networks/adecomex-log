/** Presentation rollout only; never grants permission to an expediente operation. */
export const USUARIO_VISTA_PREVIA_BARRA = "301fd236-8cc0-4307-a1d5-4597fda4004d";
export const CLAVE_VISTA_PREVIA_BARRA = "adecomex:barra-expediente:v1";
export function puedeVerBarraPrevia(usuarioId: string | null | undefined) {
  return usuarioId === USUARIO_VISTA_PREVIA_BARRA;
}
export function barraPreviaActiva(usuarioId: string | null | undefined, preferencia: string | null) {
  return puedeVerBarraPrevia(usuarioId) && preferencia === "activa";
}