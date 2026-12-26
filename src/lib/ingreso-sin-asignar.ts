// Dashboard Financiero: una e-CF sin Expediente ni Transporte cuenta como «Ingreso sin asignar».
// Si además coincide con el ingreso escrito a mano de un Transporte (mismo cliente, importe y
// fecha cercanos), se cuenta solo la factura y la pareja se propone como vinculación.
// Solo decide el cálculo y la propuesta; nunca vincula ni cambia facturas o Transportes.

/** Días de distancia máximos entre la emisión de la factura y la fecha del viaje. */
export const DIAS_CERCANOS = 15;
/** Diferencia de importe admitida (1 %). */
export const TOLERANCIA_IMPORTE = 0.01;

export type FacturaSinAsignar = { id: string; numero: string; clienteId: string | null; fecha: string; monto: number };
export type TransporteAMano = {
  id: string; numero: string; clienteId: string | null; fecha: string;
  /** Ingreso escrito a mano que hoy cuenta el Dashboard. */
  ingreso: number;
  viajes: number; precio: number;
};
export type VinculacionPropuesta = {
  transporteId: string; transporte: string; fechaTransporte: string;
  facturaId: string; factura: string; fechaFactura: string;
  importeFactura: number;
  /** Parte del ingreso a mano que la factura cubre (todo el viaje o N viajes × precio). */
  importeTransporte: number;
  viajes: number;
  diferencia: number;
};
export type ResultadoIngresoSinAsignar = {
  propuestas: VinculacionPropuesta[];
  /** Transporte → importe a mano que ya no se suma porque lo cubre una factura. */
  cubierto: Map<string, number>;
};

const dia = (fecha: string) => Math.round(Date.parse(`${fecha.slice(0, 10)}T00:00:00Z`) / 86_400_000);
const r2 = (n: number) => Math.round(n * 100) / 100;
const cerca = (a: number, b: number) => b > 0 && Math.abs(a - b) <= b * TOLERANCIA_IMPORTE + 0.005;

export function facturasQueCubrenTransportes(
  facturas: FacturaSinAsignar[],
  transportes: TransporteAMano[],
): ResultadoIngresoSinAsignar {
  const propuestas: VinculacionPropuesta[] = [];
  const cubierto = new Map<string, number>();
  const usadas = new Set<string>();
  const orden = [...transportes]
    .filter((t) => t.clienteId && t.ingreso > 0 && !Number.isNaN(dia(t.fecha)))
    .sort((a, b) => dia(a.fecha) - dia(b.fecha) || a.numero.localeCompare(b.numero));

  for (const t of orden) {
    const candidatas = () => facturas
      .filter((f) => !usadas.has(f.id) && f.monto > 0 && f.clienteId === t.clienteId && Math.abs(dia(f.fecha) - dia(t.fecha)) <= DIAS_CERCANOS)
      .sort((a, b) => Math.abs(dia(a.fecha) - dia(t.fecha)) - Math.abs(dia(b.fecha) - dia(t.fecha)) || a.numero.localeCompare(b.numero));
    const anotar = (f: FacturaSinAsignar, importeTransporte: number, viajes: number) => {
      usadas.add(f.id);
      cubierto.set(t.id, r2((cubierto.get(t.id) ?? 0) + importeTransporte));
      propuestas.push({
        transporteId: t.id, transporte: t.numero, fechaTransporte: t.fecha.slice(0, 10),
        facturaId: f.id, factura: f.numero, fechaFactura: f.fecha.slice(0, 10),
        importeFactura: r2(f.monto), importeTransporte: r2(importeTransporte), viajes,
        diferencia: r2(f.monto - importeTransporte),
      });
    };

    // 1) Una factura por el viaje completo.
    const completa = candidatas().find((f) => cerca(f.monto, t.ingreso));
    if (completa) { anotar(completa, t.ingreso, Math.max(1, t.viajes)); continue; }

    // 2) Varias facturas, cada una por uno o más viajes al precio del Transporte.
    if (!(t.precio > 0) || t.viajes < 2) continue;
    let viajesLibres = t.viajes;
    let libre = t.ingreso;
    for (const f of candidatas()) {
      if (viajesLibres <= 0 || libre <= 0) break;
      const n = Math.round(f.monto / t.precio);
      if (n < 1 || n > viajesLibres || !cerca(f.monto, n * t.precio)) continue;
      const parte = Math.min(libre, n * t.precio);
      anotar(f, parte, n);
      viajesLibres -= n;
      libre = r2(libre - parte);
    }
  }
  return { propuestas, cubierto };
}
