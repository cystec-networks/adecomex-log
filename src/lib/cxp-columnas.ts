/**
 * Columnas del listado de Cuentas por Pagar. Proveedor y Acciones no figuran
 * aquí porque siempre se muestran. Se guarda la lista de ocultas (no la de
 * visibles) para que una columna añadida más adelante aparezca a quien ya
 * había elegido las suyas.
 */
export const COLUMNAS_CXP = [
  "rnc", "numero_factura", "ncf", "categoria", "total", "pagado", "saldo", "fecha", "vencimiento", "estado",
] as const;
export type ColumnaCxp = (typeof COLUMNAS_CXP)[number];

export const ETIQUETAS_COLUMNAS_CXP: Record<ColumnaCxp, string> = {
  rnc: "RNC",
  numero_factura: "No. factura",
  ncf: "NCF",
  categoria: "Categoría",
  total: "Total",
  pagado: "Pagado",
  saldo: "Saldo",
  fecha: "Fecha de factura",
  vencimiento: "Vencimiento",
  estado: "Estado",
};

/** Menos usadas: ocultas de inicio para que la tabla quepa a 1366 px sin desplazar. */
export const COLUMNAS_CXP_OCULTAS_INICIO: readonly ColumnaCxp[] = ["rnc", "categoria", "pagado"];

export type PreferenciasColumnasCxp = { ocultas: ColumnaCxp[]; actualizadoEn?: string };

const esColumna = (v: unknown): v is ColumnaCxp => typeof v === "string" && (COLUMNAS_CXP as readonly string[]).includes(v);

export function normalizarColumnasCxp(valor: unknown): PreferenciasColumnasCxp {
  const registro = valor && typeof valor === "object" ? (valor as Record<string, unknown>) : null;
  const lista = registro?.["ocultas"];
  if (!Array.isArray(lista)) return { ocultas: [...COLUMNAS_CXP_OCULTAS_INICIO] };
  const ocultas = COLUMNAS_CXP.filter((c) => lista.some((v) => esColumna(v) && v === c));
  const fecha = registro?.["actualizadoEn"];
  return typeof fecha === "string" && Number.isFinite(Date.parse(fecha)) ? { ocultas, actualizadoEn: fecha } : { ocultas };
}

export function columnasVisiblesCxp(pref: PreferenciasColumnasCxp): ColumnaCxp[] {
  return COLUMNAS_CXP.filter((c) => !pref.ocultas.includes(c));
}

export function alternarColumnaCxp(pref: PreferenciasColumnasCxp, columna: ColumnaCxp, visible: boolean, ahora: Date): PreferenciasColumnasCxp {
  const ocultas = COLUMNAS_CXP.filter((c) => (c === columna ? !visible : pref.ocultas.includes(c)));
  return { ocultas, actualizadoEn: ahora.toISOString() };
}
