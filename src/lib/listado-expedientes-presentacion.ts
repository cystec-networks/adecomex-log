import { indiceBusquedaExpediente, normalizarBusqueda, type ExpedienteBuscable } from "./expedientes-busqueda";
import { FILAS_POR_PAGINA_INICIAL, normalizarFilasPorPagina, type FilasPorPaginaExpedientes } from "./expedientes-paginacion";

export const COLUMNAS_EXPEDIENTES = ["numero", "cliente", "estado", "alerta", "eta", "dias", "mercancia", "bl", "puerto", "despacho", "dua", "vuce", "acciones"] as const;
export type ColumnaExpediente = typeof COLUMNAS_EXPEDIENTES[number];
export const COLUMNAS_ANTERIORES: ColumnaExpediente[] = ["numero", "cliente", "mercancia", "dua", "bl", "eta", "dias", "puerto", "vuce", "despacho", "estado", "alerta", "acciones"];
export const COLUMNAS_OBLIGATORIAS: ColumnaExpediente[] = ["numero", "cliente", "estado", "acciones"];
export const COLUMNAS_INICIALES: ColumnaExpediente[] = COLUMNAS_EXPEDIENTES.filter(c => c !== "dua" && c !== "vuce");
export const ORDEN_COLUMNAS_INICIAL: ColumnaExpediente[] = [...COLUMNAS_EXPEDIENTES];
export const COLUMNAS_MOVIBLES: ColumnaExpediente[] = COLUMNAS_EXPEDIENTES.filter(c => c !== "numero" && c !== "cliente" && c !== "acciones");
export const ETIQUETAS_COLUMNAS: Record<ColumnaExpediente, string> = { numero: "Expediente", cliente: "Cliente", estado: "Estado", alerta: "Alerta", eta: "ETA", dias: "Días", mercancia: "Mercancía", bl: "BL/AWB", puerto: "Puerto", despacho: "N.º Despacho", dua: "DUA", vuce: "Permiso VUCE", acciones: "Acciones" };

export function normalizarColumnas(valor: unknown): ColumnaExpediente[] {
  if (!Array.isArray(valor)) return [...COLUMNAS_INICIALES];
  return COLUMNAS_EXPEDIENTES.filter(c => COLUMNAS_OBLIGATORIAS.includes(c) || valor.includes(c));
}

/** Orden completo y válido: Expediente y Cliente fijas al inicio; Acciones siempre última. */
export function normalizarOrdenColumnas(valor: unknown): ColumnaExpediente[] {
  const resultado: ColumnaExpediente[] = [];
  if (Array.isArray(valor)) {
    for (const columna of valor) {
      if (COLUMNAS_MOVIBLES.includes(columna) && !resultado.includes(columna)) resultado.push(columna);
    }
  }
  for (const columna of COLUMNAS_MOVIBLES) if (!resultado.includes(columna)) resultado.push(columna);
  return ["numero", "cliente", ...resultado, "acciones"];
}

export function columnasVisiblesEnOrden(orden: unknown, visibles: unknown): ColumnaExpediente[] {
  const activas = new Set(normalizarColumnas(visibles));
  return normalizarOrdenColumnas(orden).filter(columna => activas.has(columna));
}

export function moverColumnaEnOrden(orden: ColumnaExpediente[], activo: string, destino: string): ColumnaExpediente[] {
  const actual = normalizarOrdenColumnas(orden);
  if (!COLUMNAS_MOVIBLES.includes(activo as ColumnaExpediente) || !COLUMNAS_MOVIBLES.includes(destino as ColumnaExpediente)) return actual;
  const desde = actual.indexOf(activo as ColumnaExpediente);
  const hasta = actual.indexOf(destino as ColumnaExpediente);
  if (desde < 0 || hasta < 0 || desde === hasta) return actual;
  const siguiente = [...actual];
  const [columna] = siguiente.splice(desde, 1);
  if (!columna) return actual;
  siguiente.splice(hasta, 0, columna);
  return normalizarOrdenColumnas(siguiente);
}

export const DENSIDADES_EXPEDIENTES = ["compacta", "comoda"] as const;
export type DensidadExpedientes = typeof DENSIDADES_EXPEDIENTES[number];
export const DENSIDAD_INICIAL: DensidadExpedientes = "compacta";
export const COLOREAR_FILAS_INICIAL = true;
export function normalizarDensidad(valor: unknown): DensidadExpedientes {
  return DENSIDADES_EXPEDIENTES.includes(valor as DensidadExpedientes) ? valor as DensidadExpedientes : DENSIDAD_INICIAL;
}
export function normalizarColorearFilas(valor: unknown) {
  return typeof valor === "boolean" ? valor : COLOREAR_FILAS_INICIAL;
}

export function normalizarGruposColapsados(valor: unknown): Record<string, boolean> {
  if (!valor || typeof valor !== "object" || Array.isArray(valor)) return {};
  return Object.fromEntries(Object.entries(valor).filter((entrada): entrada is [string, boolean] => typeof entrada[1] === "boolean"));
}

export type PreferenciasListadoExpedientes = {
  orden: ColumnaExpediente[];
  visibles: ColumnaExpediente[];
  densidad: DensidadExpedientes;
  colorearFilas: boolean;
  filasPorPagina: FilasPorPaginaExpedientes;
  colapsados: Record<string, boolean>;
  modoEnfoque: boolean;
  actualizadoEn?: string;
};

export function normalizarPreferenciasListado(valor: unknown): PreferenciasListadoExpedientes {
  const registro = valor && typeof valor === "object" ? valor as Record<string, unknown> : {};
  return {
    orden: normalizarOrdenColumnas(registro.orden),
    visibles: normalizarColumnas(registro.visibles ?? registro.columnas),
    densidad: normalizarDensidad(registro.densidad),
    colorearFilas: normalizarColorearFilas(registro.colorearFilas),
    filasPorPagina: normalizarFilasPorPagina(registro.filasPorPagina ?? FILAS_POR_PAGINA_INICIAL),
    colapsados: normalizarGruposColapsados(registro.colapsados),
    modoEnfoque: registro.modoEnfoque === true,
    ...(typeof registro.actualizadoEn === "string" ? { actualizadoEn: registro.actualizadoEn } : {}),
  };
}

export type TonoAtrasoEta = "rojo" | "naranja" | "neutro";
/** Presentation only: never feeds the existing urgency filter or alert rules. */
export function tonoAtrasoEta(diasRestantes: number | null): TonoAtrasoEta {
  if (diasRestantes !== null && diasRestantes <= -10) return "rojo";
  if (diasRestantes !== null && diasRestantes <= -5) return "naranja";
  return "neutro";
}

export function coincidenciasEnCompletados<T extends ExpedienteBuscable & { estado?: string | null }>(filas: T[], consulta: string) {
  const q = normalizarBusqueda(consulta.trim());
  if (!q) return [];
  return filas.filter(e => e.estado === "completado" && indiceBusquedaExpediente(e).includes(q));
}
export function hayFiltrosListado(consulta: string, estado: string, eta: string, urgentes: boolean) {
  return consulta.trim().length > 0 || estado !== "todos" || eta !== "all" || urgentes;
}

/** Fixed desktop dimensions in CSS pixels at the base interface size. */
export const ANCHOS_COLUMNAS_FIJAS: Record<ColumnaExpediente, number> = { numero: 116, cliente: 160, estado: 136, alerta: 56, eta: 80, dias: 58, mercancia: 160, bl: 148, puerto: 88, despacho: 124, dua: 190, vuce: 150, acciones: 148 };
/** Minimum table width; only the table scrolls horizontally, the page never does. */
export function anchoTablaFija(columnas: ColumnaExpediente[]) {
  return columnas.reduce((total, columna) => total + ANCHOS_COLUMNAS_FIJAS[columna], 0);
}
