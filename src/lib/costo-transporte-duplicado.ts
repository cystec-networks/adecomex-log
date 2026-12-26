// Dashboard Financiero: un pago de transporte registrado como gasto operativo no se suma
// otra vez cuando su NCF e importe coinciden con el costo de Transportes ya contado en
// «Costos directos · Transporte». Solo decide el cálculo; nunca cambia gastos ni Transportes.

export const CATEGORIA_PAGO_TRANSPORTES = "pago_transportes_ncf";
const TOLERANCIA = 0.01;
const MAX_VIAJES_SUBCONJUNTO = 14;

export type GastoPagoTransporte = { id: string; monto: number; ncf: string | null | undefined };
export type CostoTransporte = { id: string; numero: string; costo: number; ncf: string | null | undefined };
export type MotivoSinCoincidencia = "sin_ncf" | "ncf_sin_transporte" | "importe_distinto";
export type SinCoincidencia = {
  gastoId: string;
  motivo: MotivoSinCoincidencia;
  /** Transportes con ese mismo NCF y la suma de su costo (para explicar la diferencia). */
  transportes: string[];
  costoTransportes: number;
};
export type ResultadoCoincidencia = {
  /** Gasto → Transportes cuyo costo ya lo incluye. */
  coincidencias: Map<string, string[]>;
  sinCoincidencia: SinCoincidencia[];
};

/** Un comprobante: serie + secuencia sin ceros de relleno («B01009563» = «B0100009563»). */
function clave(texto: string): string {
  const limpio = texto.toUpperCase().replace(/[^A-Z0-9]/g, "");
  const m = /^([A-Z]\d{2})(\d+)$/.exec(limpio);
  if (!m) return limpio;
  return `${m[1] ?? ""}:${(m[2] ?? "").replace(/^0+/, "") || "0"}`;
}

/** Comprobantes escritos en un campo; «B0100010293/296» nombra dos (…293 y …296). */
export function clavesNcf(valor: string | null | undefined): string[] {
  const partes = (valor ?? "").split(/[\/,;\s]+/).map((p) => p.trim()).filter(Boolean);
  const primera = partes[0];
  if (!primera) return [];
  const base = primera.toUpperCase().replace(/[^A-Z0-9]/g, "");
  const claves = new Set<string>([clave(base)]);
  for (const p of partes.slice(1)) {
    const resto = p.toUpperCase().replace(/[^A-Z0-9]/g, "");
    if (!resto) continue;
    const completo = /^\d+$/.test(resto) && resto.length < base.length ? base.slice(0, base.length - resto.length) + resto : resto;
    claves.add(clave(completo));
  }
  claves.delete("");
  return [...claves];
}

const centavos = (n: number) => Math.round((Number(n) || 0) * 100);
const igual = (a: number, b: number) => Math.abs(a - b) <= Math.round(TOLERANCIA * 100);

/** Subconjunto de viajes cuyo costo suma exactamente el objetivo (uno solo primero, luego todos, luego grupos). */
function subconjunto(viajes: { id: string; c: number }[], objetivo: number): string[] | null {
  const uno = viajes.find((v) => igual(v.c, objetivo));
  if (uno) return [uno.id];
  if (igual(viajes.reduce((s, v) => s + v.c, 0), objetivo)) return viajes.map((v) => v.id);
  if (viajes.length > MAX_VIAJES_SUBCONJUNTO) return null;
  const total = 1 << viajes.length;
  for (let mascara = 1; mascara < total; mascara++) {
    let suma = 0;
    for (let i = 0; i < viajes.length; i++) if (mascara & (1 << i)) suma += viajes[i]?.c ?? 0;
    if (igual(suma, objetivo)) return viajes.filter((_, i) => mascara & (1 << i)).map((v) => v.id);
  }
  return null;
}

export function coincidenciasPagoTransporte(gastos: GastoPagoTransporte[], transportes: CostoTransporte[]): ResultadoCoincidencia {
  const coincidencias = new Map<string, string[]>();
  const sinCoincidencia: SinCoincidencia[] = [];
  const numero = new Map(transportes.map((t) => [t.id, t.numero]));

  // Grupos unidos por comprobante: un Transporte con dos NCF une los dos pagos.
  const padre = new Map<string, string>();
  const raiz = (x: string): string => {
    let r = x;
    while (padre.get(r) !== undefined && padre.get(r) !== r) r = padre.get(r) as string;
    padre.set(x, r);
    return r;
  };
  const unir = (a: string, b: string) => { padre.set(raiz(a), raiz(b)); };
  const trClaves = transportes
    .filter((t) => centavos(t.costo) > 0)
    .map((t) => ({ id: t.id, c: centavos(t.costo), claves: clavesNcf(t.ncf) }))
    .filter((t) => t.claves.length > 0);
  for (const t of trClaves) for (const k of t.claves) { if (!padre.has(k)) padre.set(k, k); unir(k, t.claves[0] as string); }

  const gruposG = new Map<string, { id: string; m: number; k: string }[]>();
  for (const g of gastos) {
    const k = clavesNcf(g.ncf)[0];
    if (!k) { sinCoincidencia.push({ gastoId: g.id, motivo: "sin_ncf", transportes: [], costoTransportes: 0 }); continue; }
    if (!padre.has(k)) { sinCoincidencia.push({ gastoId: g.id, motivo: "ncf_sin_transporte", transportes: [], costoTransportes: 0 }); continue; }
    const r = raiz(k);
    gruposG.set(r, [...(gruposG.get(r) ?? []), { id: g.id, m: centavos(g.monto), k }]);
  }

  for (const [r, gs] of gruposG) {
    const trs = trClaves.filter((t) => raiz(t.claves[0] as string) === r);
    const nombres = (ids: string[]) => ids.map((id) => numero.get(id) ?? id);
    // Agrupando: todos los pagos del grupo frente a todos sus viajes.
    if (igual(gs.reduce((s, g) => s + g.m, 0), trs.reduce((s, t) => s + t.c, 0))) {
      for (const g of gs) coincidencias.set(g.id, nombres(trs.filter((t) => t.claves.includes(g.k)).map((t) => t.id)));
      continue;
    }
    // Directo o por subconjunto de viajes del mismo comprobante; cada viaje respalda un solo pago.
    const usados = new Set<string>();
    for (const g of gs) {
      const propios = trs.filter((t) => t.claves.includes(g.k));
      const hallado = subconjunto(propios.filter((t) => !usados.has(t.id)), g.m);
      if (hallado) { hallado.forEach((id) => usados.add(id)); coincidencias.set(g.id, nombres(hallado)); }
      else sinCoincidencia.push({ gastoId: g.id, motivo: "importe_distinto", transportes: nombres(propios.map((t) => t.id)), costoTransportes: propios.reduce((s, t) => s + t.c, 0) / 100 });
    }
  }
  return { coincidencias, sinCoincidencia };
}
