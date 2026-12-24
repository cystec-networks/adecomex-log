/**
 * Facturación de un Transporte frente al total de su pedido. Un viaje se factura en varias partes;
 * el estado se calcula siempre al momento (nunca se guarda) con la misma regla en todas las pantallas.
 * Total del pedido = total base (viajes × precio por viaje) + cargos adicionales registrados.
 * Los importes se comparan sin ITBIS.
 */
const r2 = (v: number) => Math.round((v + Number.EPSILON) * 100) / 100;

/** Diferencia que se tolera sin aviso entre lo facturado y el total del pedido (RD$). */
export const TOLERANCIA_FACTURACION = 1;

export const MOTIVOS_CARGO_ADICIONAL = [
  { value: "cargo_adicional", label: "Cargo adicional" },
  { value: "ajuste_precio", label: "Ajuste de precio" },
  { value: "otro", label: "Otro" },
] as const;
export type MotivoCargoAdicional = (typeof MOTIVOS_CARGO_ADICIONAL)[number]["value"];
export const esMotivoCargo = (v: unknown): v is MotivoCargoAdicional => MOTIVOS_CARGO_ADICIONAL.some((m) => m.value === v);
export const etiquetaMotivoCargo = (v: string | null | undefined) => MOTIVOS_CARGO_ADICIONAL.find((m) => m.value === v)?.label ?? "Otro";

export type EstadoFacturacion = "sin_total" | "sin_facturar" | "parcial" | "completo";
export const ETIQUETA_ESTADO_FACTURACION: Record<EstadoFacturacion, string> = {
  sin_total: "Sin total", sin_facturar: "Sin facturar", parcial: "Facturado parcial", completo: "Facturado completo",
};

export type FacturacionTransporte = {
  estado: EstadoFacturacion;
  /** Viajes × precio por viaje; null si el Transporte no lo tiene. */
  totalBase: number | null;
  cargos: number;
  /** Total base + cargos adicionales. */
  total: number | null;
  facturado: number;
  saldo: number | null;
  /** Lo facturado por encima del total, solo si supera la tolerancia. */
  exceso: number;
};

export function facturacionTransporte(p: { totalBase?: number | null; cargos?: number | null; facturado?: number | null }): FacturacionTransporte {
  const facturado = r2(Math.max(0, Number(p.facturado) || 0));
  const cargos = r2(Math.max(0, Number(p.cargos) || 0));
  const base = p.totalBase != null && Number(p.totalBase) > 0 ? r2(Number(p.totalBase)) : null;
  if (base == null) return { estado: "sin_total", totalBase: null, cargos, total: null, facturado, saldo: null, exceso: 0 };
  const total = r2(base + cargos);
  const diferencia = r2(total - facturado);
  const estado: EstadoFacturacion = facturado <= 0 ? "sin_facturar" : diferencia <= TOLERANCIA_FACTURACION ? "completo" : "parcial";
  return {
    estado, totalBase: base, cargos, total, facturado,
    saldo: estado === "completo" ? 0 : Math.max(0, diferencia),
    exceso: -diferencia > TOLERANCIA_FACTURACION ? r2(-diferencia) : 0,
  };
}

/** «Facturado X de Y · Saldo Z» (o «Facturado X · Sin total del pedido»). */
export function textoFacturacion(f: FacturacionTransporte, fmt: (n: number) => string) {
  if (f.total == null || f.saldo == null) return `Facturado ${fmt(f.facturado)} · Sin total del pedido`;
  return `Facturado ${fmt(f.facturado)} de ${fmt(f.total)} · Saldo ${fmt(f.saldo)}`;
}

/** «total del pedido X + cargos adicionales Y» cuando hay cargos; si no, cadena vacía. */
export function textoCargos(f: FacturacionTransporte, fmt: (n: number) => string) {
  return f.totalBase != null && f.cargos > 0 ? `total del pedido ${fmt(f.totalBase)} + cargos adicionales ${fmt(f.cargos)}` : "";
}

/** Parte sin ITBIS de un monto de un renglón cuyo importe incluye ITBIS. */
export function sinItbis(monto: number, base: number | null | undefined, importe: number) {
  if (base == null || !(importe > 0)) return r2(monto);
  return r2(monto * Math.min(1, Math.max(0, base / importe)));
}

/** ¿El saldo pendiente coincide con el importe de la factura (dentro de la tolerancia)? */
export function saldoCoincide(f: FacturacionTransporte, importe: number | null | undefined) {
  return f.saldo != null && f.saldo > 0 && importe != null && importe > 0 && Math.abs(f.saldo - importe) <= TOLERANCIA_FACTURACION;
}
