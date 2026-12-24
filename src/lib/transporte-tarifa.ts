/** Tarifa de venta; el comprobante y el costo del transportista nunca se reescriben. */
export const SERVICIOS_TARIFA = [{ value: "normal", label: "Normal" }, { value: "exportacion", label: "Exportación" }, { value: "medio_viaje", label: "Medio viaje" }] as const;
export type ServicioTarifa = (typeof SERVICIOS_TARIFA)[number]["value"];
export type TarifaCliente = { id: string; cliente_id: string; origen: string; destino: string; desde: string; precio: number; precio_comprobante: number | null; activo: boolean; tipo_servicio: string };
export type ViajeTarifa = { cliente_id?: string | null; origen?: string | null; destino?: string | null; fecha_salida?: string | null; cantidad_viajes?: number | string | null; precio_viaje?: number | string | null; tipo_servicio_venta?: string | null; observaciones?: string | null };
const ruta = (v: string | null | undefined) => (v ?? "").trim().toUpperCase();
const r2 = (v: number) => Math.round(v * 100) / 100;
export function servicioDelViaje(t: ViajeTarifa): ServicioTarifa {
  const explicito = SERVICIOS_TARIFA.find((s) => s.value === t.tipo_servicio_venta);
  if (explicito) return explicito.value;
  if (/medio\s+viaje/i.test(t.observaciones ?? "")) return "medio_viaje";
  if (/exportaci[oó]n/i.test(t.observaciones ?? "")) return "exportacion";
  return "normal";
}
export function tarifaDelViaje(t: ViajeTarifa, tarifas: readonly TarifaCliente[]) {
  if (!t.fecha_salida || !t.cliente_id || !t.origen || !t.destino) return null;
  return tarifas.filter((f) => f.activo && f.tipo_servicio === servicioDelViaje(t) && f.cliente_id === t.cliente_id && ruta(f.origen) === ruta(t.origen) && ruta(f.destino) === ruta(t.destino)
    && f.desde <= t.fecha_salida!.slice(0, 10) && (f.precio_comprobante == null || Math.abs(f.precio_comprobante - Number(t.precio_viaje)) < 0.005))
    .sort((a, b) => b.desde.localeCompare(a.desde) || Number(b.precio_comprobante != null) - Number(a.precio_comprobante != null) || a.id.localeCompare(b.id))[0] ?? null;
}
export function ventaDelViaje(t: ViajeTarifa, tarifas: readonly TarifaCliente[]) {
  const tarifa = tarifaDelViaje(t, tarifas);
  const precio = tarifa?.precio ?? (t.precio_viaje == null ? null : Number(t.precio_viaje));
  const total = t.cantidad_viajes != null && precio != null && Number(t.cantidad_viajes) > 0 && precio > 0 ? r2(Number(t.cantidad_viajes) * precio) : null;
  return { tarifa, precio, total, servicio: servicioDelViaje(t), aviso: tarifa ? null : "Sin tarifa ajustada" };
}

/** Solo para el saldo de facturación: no altera ingresos históricos, CxC ni facturas fiscales. */
export function baseTransporteLegado(lineas: readonly { tipo_concepto?: string | null; descripcion?: string | null; valor?: number | string | null }[]) {
  if (!lineas.length) return null; // Sin evidencia de renglones: no inventar un reparto.
  return r2(lineas.filter((l) => l.tipo_concepto !== "gestion_aduanal" && !/gesti[oó]n.*aduanal|servicios de gesti[oó]n/i.test(l.descripcion ?? ""))
    .reduce((s, l) => s + (Number(l.valor) || 0), 0));
}

/** La retirada conserva el registro original, pero jamás vuelve a ampliar el pedido. */
export function sumarCargosActivos(cargos: readonly { monto: number | string; retirado_en?: string | null }[]) {
  return r2(cargos.filter((c) => !c.retirado_en).reduce((s, c) => s + Number(c.monto), 0));
}