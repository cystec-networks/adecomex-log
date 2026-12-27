/**
 * Seguro del Expediente (Valores CIF): una sola regla para la ficha, Pre-Liquidación,
 * Liquidación Final, Calculadora Rápida y el XML de la DGA.
 * - porcentaje: tasa (% del Total FOB); el monto se recalcula con el FOB.
 * - fijo: monto de la póliza; no se recalcula.
 * - sin_seguro: cero explícito.
 * - sin modo (Expedientes anteriores): se respeta el monto guardado; vacío = «no calculado».
 */
export type ModoSeguro = "porcentaje" | "fijo" | "sin_seguro";

export const MODOS_SEGURO: ReadonlyArray<{ valor: ModoSeguro; etiqueta: string }> = [
  { valor: "porcentaje", etiqueta: "% del FOB" },
  { valor: "fijo", etiqueta: "Monto fijo (póliza)" },
  { valor: "sin_seguro", etiqueta: "Sin seguro" },
];
export const ETIQUETA_MODO_SEGURO: Record<ModoSeguro, string> = { porcentaje: "% del FOB", fijo: "Monto fijo (póliza)", sin_seguro: "Sin seguro" };

/** Tasa inicial de los Expedientes nuevos mientras Ajustes no tenga otra guardada. */
export const TASA_SEGURO_INICIAL = 2;
export const CLAVE_TASA_SEGURO = "seguro_tasa_defecto";
export const ACCION_SEGURO_CAMBIADO = "seguro_modo_cambiado";

export type DatosSeguro = { seguro?: unknown; seguro_modo?: unknown; seguro_tasa?: unknown };

const vacio = (v: unknown) => v === "" || v === null || v === undefined;
const numero = (v: unknown) => {
  const n = vacio(v) ? NaN : Number(v);
  return Number.isFinite(n) ? n : 0;
};
const redondear = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;

export function modoSeguro(v: unknown): ModoSeguro | null {
  return v === "porcentaje" || v === "fijo" || v === "sin_seguro" ? v : null;
}

/** Tasa válida entre 0 y 100; cualquier otro valor usa el respaldo. */
export function normalizarTasaSeguro(v: unknown, respaldo = TASA_SEGURO_INICIAL): number {
  const n = vacio(v) ? NaN : Number(v);
  return Number.isFinite(n) && n >= 0 && n <= 100 ? n : respaldo;
}

export function montoSeguroPorTasa(totalFob: unknown, tasa: unknown): number {
  return redondear(Math.max(numero(totalFob), 0) * (numero(tasa) / 100));
}

/** Monto del seguro (US$) que entra al CIF y a los impuestos. */
export function seguroEfectivo(d: DatosSeguro | null | undefined, totalFob: unknown): number {
  const modo = modoSeguro(d?.seguro_modo);
  if (modo === "sin_seguro") return 0;
  if (modo === "porcentaje") return montoSeguroPorTasa(totalFob, d?.seguro_tasa);
  return numero(d?.seguro);
}

/** Modo que muestra el selector: un Expediente anterior con monto guardado se comporta como monto fijo. */
export function modoSeguroVisible(d: DatosSeguro | null | undefined): ModoSeguro | null {
  return modoSeguro(d?.seguro_modo) ?? (vacio(d?.seguro) ? null : "fijo");
}

/** Hay un seguro decidido: «Sin seguro» cuenta; vacío sin modo es «no calculado». */
export function seguroDefinido(d: DatosSeguro | null | undefined): boolean {
  const modo = modoSeguro(d?.seguro_modo);
  if (modo === "sin_seguro") return true;
  if (modo === "porcentaje") return !vacio(d?.seguro_tasa) && Number.isFinite(Number(d?.seguro_tasa));
  return !vacio(d?.seguro);
}

const dinero = (v: unknown) => `US$ ${numero(v).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const describirEstado = (modo: unknown, tasa: unknown, monto: unknown) => {
  const m = modoSeguro(modo);
  if (m === "sin_seguro") return "Sin seguro";
  if (m === "porcentaje") return `% del FOB (${numero(tasa)} %)`;
  if (m === "fijo") return `Monto fijo (${dinero(monto)})`;
  return vacio(monto) ? "sin definir" : `monto guardado (${dinero(monto)})`;
};

/** Texto de la línea de Auditoría que anota la base de datos al cambiar el modo o la tasa. */
export function describirCambioSeguro(c: Record<string, unknown>): string {
  return `Seguro: ${describirEstado(c["modo_anterior"], c["tasa_anterior"], c["monto_anterior"])} → ${describirEstado(c["modo"], c["tasa"], c["monto"])}`;
}
