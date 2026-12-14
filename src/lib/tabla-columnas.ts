/**
 * Columnas opcionales de una tabla que usa la zona común. Se guarda la lista de
 * ocultas (no la de visibles) para que una columna añadida más adelante aparezca
 * a quien ya había elegido las suyas. Las fijas nunca se ocultan.
 */
export type ColumnaTabla<Id extends string = string> = {
  id: Id;
  etiqueta: string;
  /** Siempre visible (identificador de la fila, Acciones). */
  fija?: boolean;
  /** Oculta para quien nunca eligió. */
  ocultaInicio?: boolean;
};

export type PreferenciasColumnasTabla<Id extends string = string> = { ocultas: Id[]; actualizadoEn?: string };

const ocultables = <Id extends string>(columnas: readonly ColumnaTabla<Id>[]) => columnas.filter((c) => !c.fija);

export function columnasInicialesTabla<Id extends string>(columnas: readonly ColumnaTabla<Id>[]): PreferenciasColumnasTabla<Id> {
  return { ocultas: ocultables(columnas).filter((c) => c.ocultaInicio).map((c) => c.id) };
}

export function normalizarColumnasTabla<Id extends string>(columnas: readonly ColumnaTabla<Id>[], valor: unknown): PreferenciasColumnasTabla<Id> {
  const registro = valor && typeof valor === "object" ? (valor as Record<string, unknown>) : null;
  const lista = registro?.["ocultas"];
  if (!Array.isArray(lista)) return columnasInicialesTabla(columnas);
  const ocultas = ocultables(columnas).filter((c) => lista.includes(c.id)).map((c) => c.id);
  const fecha = registro?.["actualizadoEn"];
  return typeof fecha === "string" && Number.isFinite(Date.parse(fecha)) ? { ocultas, actualizadoEn: fecha } : { ocultas };
}

export function columnasVisiblesTabla<Id extends string>(columnas: readonly ColumnaTabla<Id>[], pref: PreferenciasColumnasTabla<Id>): Id[] {
  return columnas.filter((c) => c.fija || !pref.ocultas.includes(c.id)).map((c) => c.id);
}

export function alternarColumnaTabla<Id extends string>(
  columnas: readonly ColumnaTabla<Id>[], pref: PreferenciasColumnasTabla<Id>, columna: Id, visible: boolean, ahora: Date,
): PreferenciasColumnasTabla<Id> {
  const ocultas = ocultables(columnas).filter((c) => (c.id === columna ? !visible : pref.ocultas.includes(c.id))).map((c) => c.id);
  return { ocultas, actualizadoEn: ahora.toISOString() };
}

export function restablecerColumnasTabla<Id extends string>(columnas: readonly ColumnaTabla<Id>[], ahora: Date): PreferenciasColumnasTabla<Id> {
  return { ...columnasInicialesTabla(columnas), actualizadoEn: ahora.toISOString() };
}
