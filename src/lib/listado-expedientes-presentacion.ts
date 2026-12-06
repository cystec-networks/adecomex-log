import { indiceBusquedaExpediente, normalizarBusqueda, type ExpedienteBuscable } from "./expedientes-busqueda";

export const COLUMNAS_EXPEDIENTES = ["numero", "cliente", "estado", "alerta", "eta", "dias", "mercancia", "bl", "puerto", "despacho", "dua", "vuce", "acciones"] as const;
export type ColumnaExpediente = typeof COLUMNAS_EXPEDIENTES[number];
export const COLUMNAS_ANTERIORES: ColumnaExpediente[] = ["numero", "cliente", "mercancia", "dua", "bl", "eta", "dias", "puerto", "vuce", "despacho", "estado", "alerta", "acciones"];
export const COLUMNAS_OBLIGATORIAS: ColumnaExpediente[] = ["numero", "cliente", "estado", "acciones"];
export const COLUMNAS_INICIALES: ColumnaExpediente[] = COLUMNAS_EXPEDIENTES.filter(c => c !== "dua" && c !== "vuce");
export const ETIQUETAS_COLUMNAS: Record<ColumnaExpediente, string> = { numero: "Expediente", cliente: "Cliente", estado: "Estado", alerta: "Alerta", eta: "ETA", dias: "Días", mercancia: "Mercancía", bl: "BL/AWB", puerto: "Puerto", despacho: "N.º Despacho", dua: "DUA", vuce: "Permiso VUCE", acciones: "Acciones" };
export function normalizarColumnas(valor: unknown): ColumnaExpediente[] {
  if (!Array.isArray(valor)) return [...COLUMNAS_INICIALES];
  return COLUMNAS_EXPEDIENTES.filter(c => COLUMNAS_OBLIGATORIAS.includes(c) || valor.includes(c));
}
export function coincidenciasEnCompletados<T extends ExpedienteBuscable & { estado?: string | null }>(filas: T[], consulta: string) {
  const q = normalizarBusqueda(consulta.trim());
  if (!q) return [];
  return filas.filter(e => e.estado === "completado" && indiceBusquedaExpediente(e).includes(q));
}
export function hayFiltrosListado(consulta: string, estado: string, eta: string, urgentes: boolean) {
  return consulta.trim().length > 0 || estado !== "todos" || eta !== "all" || urgentes;
}