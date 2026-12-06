/** Presentation eligibility only: mutations still use the existing closing panel. */
export const AVISO_GUARDADO_MS = 4000;
export function razonEstadoOrdinario(editando: boolean, autorizado: boolean, actual: string, destino: number, origen: number) {
  if (!autorizado) return "No tienes permiso para cambiar el estado";
  if (actual === "completado") return "Requiere Reabrir (Administrador)";
  if (!editando) return "Pulsa Editar para cambiar el estado";
  if (destino < origen) return "Usa Cambiar estado para regresar";
  return null;
}
export const razonCompletarMenu = (estado: string) => estado === "facturar" ? null : estado === "completado" ? "El expediente ya está Completado" : "Disponible desde Facturado";
export const razonReabrirMenu = (estado: string) => estado === "completado" ? null : "Disponible en Completado";
export const mostrarListoCierre = (estado: string, listo: boolean) => estado === "facturar" && listo;