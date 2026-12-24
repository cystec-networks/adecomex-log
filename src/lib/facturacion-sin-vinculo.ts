type Destino = { expediente_id?: string | null; transporte_id?: string | null };
type FacturaVinculos = {
  id: string;
  expedientes?: readonly unknown[] | null;
  transportes?: readonly unknown[] | null;
  facturas_ecf_lineas?: readonly Destino[] | null;
  facturas_ecf_asignaciones?: readonly Destino[] | null;
};

/** Universo completo, independiente de los filtros visibles de Facturación. */
export function contarEcfSinVinculo(
  facturas: readonly FacturaVinculos[],
  puente: ReadonlyMap<string, readonly unknown[]>,
): number {
  return facturas.filter((f) =>
    !f.expedientes?.length && !f.transportes?.length && !puente.get(f.id)?.length &&
    !f.facturas_ecf_lineas?.some((l) => l.expediente_id || l.transporte_id) &&
    !f.facturas_ecf_asignaciones?.length,
  ).length;
}