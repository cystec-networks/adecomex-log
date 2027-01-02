// Cuadre de facturas comerciales de un Expediente. Reglas puras: la lectura (IA o texto del PDF)
// solo aporta las cifras impresas; las sumas y comparaciones se hacen aquí, sin consumir IA.
// Nunca escribe Valores CIF, Liquidación ni el XML: es un panel de comprobación.
import { modoSeguro, montoSeguroPorTasa, type DatosSeguro } from "./seguro-expediente";

/** Diferencia máxima (US$) para considerar que dos importes cuadran. */
export const TOLERANCIA_CUADRE = 0.05;
/** Diferencia absoluta que todavía puede ser redondeo; también se admite 0,01 % del FOB. */
export const TOLERANCIA_REDONDEO = 0.50;
export const TOLERANCIA_REDONDEO_FOB_PCT = 0.0001;

export type ImportesFactura = {
  incoterm: string | null;
  valor_fob: number | null;
  valor_flete: number | null;
  valor_seguro: number | null;
  valor_total: number | null;
};
export const CAMPOS_IMPORTE = ["valor_fob", "valor_flete", "valor_seguro", "valor_total"] as const;
export type CampoImporte = (typeof CAMPOS_IMPORTE)[number];
export const ETIQUETA_IMPORTE: Record<CampoImporte | "incoterm", string> = {
  incoterm: "Incoterm", valor_fob: "FOB", valor_flete: "Flete", valor_seguro: "Seguro", valor_total: "Total",
};

const INCOTERMS = ["EXW", "FCA", "FAS", "FOB", "CFR", "CIF", "CPT", "CIP", "DAP", "DPU", "DDP"] as const;
const redondear = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;
const vacio = (v: unknown) => v === "" || v === null || v === undefined;

/**
 * Importe impreso → número. Acepta «US$249,199.73», «USD 595.15», «$ 1,200», «249.199,73» y números.
 * Con los dos separadores, el último es el decimal; una coma sola es decimal solo si deja 1–2 cifras.
 */
export function importeDesdeTexto(v: unknown): number | null {
  if (typeof v === "number") return Number.isFinite(v) && v >= 0 ? redondear(v) : null;
  if (typeof v !== "string") return null;
  const t = v.replace(/US\s*\$|USD|RD\s*\$|\$|\s/gi, "");
  if (!/^\d[\d.,]*$/.test(t)) return null;
  const coma = t.lastIndexOf(","), punto = t.lastIndexOf(".");
  let normal: string;
  if (coma >= 0 && punto >= 0) normal = coma > punto ? t.replace(/\./g, "").replace(",", ".") : t.replace(/,/g, "");
  else if (coma >= 0) normal = /^\d+,\d{1,2}$/.test(t) ? t.replace(",", ".") : t.replace(/,/g, "");
  else normal = (t.match(/\./g) ?? []).length > 1 ? t.replace(/\./g, "") : t;
  const n = Number(normal.replace(/[.,]$/, ""));
  return Number.isFinite(n) ? redondear(n) : null;
}

export function normalizarIncoterm(v: unknown): string | null {
  const t = String(v ?? "").toUpperCase().replace(/C\s*&\s*F|CNF|C\s+AND\s+F/g, "CFR");
  return INCOTERMS.find((i) => new RegExp(`(^|[^A-Z])${i}([^A-Z]|$)`).test(t)) ?? null;
}

const MONTO = String.raw`(?:US\s*\$|USD|\$)?\s*(\d[\d.,]*\d|\d)`;
const SEPARA = String.raw`[^\d\n]{0,30}?`;

/** Todos los importes que siguen a una etiqueta; varios valores distintos = ambiguo (null). */
function importeEtiqueta(texto: string, etiqueta: string): number | null {
  const valores = new Set<number>();
  for (const m of texto.matchAll(new RegExp(`${etiqueta}${SEPARA}${MONTO}`, "gi"))) {
    const n = importeDesdeTexto(m[m.length - 1]);
    if (n != null) valores.add(n);
  }
  return valores.size === 1 ? [...valores][0] ?? null : null;
}

/**
 * Cifras por reglas fijas desde el texto de la factura: «VALOR FOB US$ …», «FLETE US$ …»,
 * «SEGURO US$ …», «VALOR CFR US$ …». No suma ni calcula: si una etiqueta aparece con importes
 * distintos no se elige ninguno.
 */
export function importesFacturaDesdeTexto(texto: string | null | undefined): Partial<ImportesFactura> {
  const t = String(texto ?? "").replace(/[ \t\u00a0]+/g, " ");
  if (!t.trim()) return {};
  const salida: Partial<ImportesFactura> = {};
  const fob = importeEtiqueta(t, String.raw`\b(?:VALOR|TOTAL|VALUE)\s+FOB\b`);
  if (fob != null) salida.valor_fob = fob;
  const flete = importeEtiqueta(t, String.raw`\b(?:FLETE|FREIGHT)\b`);
  if (flete != null) salida.valor_flete = flete;
  const seguro = importeEtiqueta(t, String.raw`\b(?:SEGURO|INSURANCE)\b`);
  if (seguro != null) salida.valor_seguro = seguro;
  const conTermino = String.raw`\b(?:VALOR|TOTAL|VALUE)\s+(?:CFR|CIF|CPT|CIP|CNF|C\s*&\s*F|DAP|DPU|DDP)\b`;
  const total = importeEtiqueta(t, conTermino);
  if (total != null) {
    salida.valor_total = total;
    const termino = normalizarIncoterm(t.match(new RegExp(conTermino, "i"))?.[0]);
    if (termino) salida.incoterm = termino;
  }
  if (!salida.incoterm) {
    const declarado = normalizarIncoterm(t.match(/\bINCOTERMS?\b[^\n]{0,20}/i)?.[0]?.replace(/INCOTERMS?/i, ""));
    if (declarado) salida.incoterm = declarado;
  }
  return salida;
}

/** Cifras de la factura: primero las reglas sobre el texto; lo que falte, de la lectura guardada. */
export function importesFacturaDesdeLectura(datos: Record<string, unknown> | null | undefined, texto?: string | null): ImportesFactura {
  const d = datos ?? {};
  const regla = importesFacturaDesdeTexto(texto);
  return {
    incoterm: regla.incoterm ?? normalizarIncoterm(d["incoterm"]),
    valor_fob: regla.valor_fob ?? importeDesdeTexto(d["fob_total"]),
    valor_flete: regla.valor_flete ?? importeDesdeTexto(d["flete"]),
    valor_seguro: regla.valor_seguro ?? importeDesdeTexto(d["seguro"]),
    valor_total: regla.valor_total ?? importeDesdeTexto(d["total_factura"]),
  };
}

/** Solo los campos vacíos del documento reciben lo leído: un valor escrito a mano nunca se pisa. */
export function importesParaCompletar(actual: Partial<Record<keyof ImportesFactura, unknown>>, leido: ImportesFactura): Partial<ImportesFactura> {
  const cambios: Partial<ImportesFactura> = {};
  if (vacio(actual.incoterm) && leido.incoterm) cambios.incoterm = leido.incoterm;
  for (const c of CAMPOS_IMPORTE) if (vacio(actual[c]) && leido[c] != null) cambios[c] = leido[c];
  return cambios;
}

/** Datos necesarios para cuadrar que la factura no tiene (FOB y Total). */
export function importesSinLeer(f: Partial<Record<keyof ImportesFactura, unknown>>): string[] {
  return (["valor_fob", "valor_total"] as const).filter((c) => vacio(f[c])).map((c) => ETIQUETA_IMPORTE[c]);
}

export type EstadoCuadre = "cuadra" | "redondeo" | "diferencia" | "informativo" | "sin_datos";
export type ResultadoCuadre = { estado: EstadoCuadre; texto: string; diferencia: number | null; detalle?: string };

export const dineroCuadre = (n: number) => `US$ ${Math.abs(n).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const num = (v: unknown) => (vacio(v) || !Number.isFinite(Number(v)) ? null : Number(v));
/** El tramo ámbar usa el límite más permisivo entre US$ 0,50 y 0,01 % del FOB. */
export const limiteRedondeoCuadre = (fob: unknown): number =>
  Math.max(TOLERANCIA_REDONDEO, Math.abs(num(fob) ?? 0) * TOLERANCIA_REDONDEO_FOB_PCT);
const comparar = (diferencia: number, detalle?: string, fob?: unknown): ResultadoCuadre => {
  const d = redondear(diferencia);
  if (Math.abs(d) <= TOLERANCIA_CUADRE + 1e-9) {
    return { estado: "cuadra", texto: "Cuadra", diferencia: d, ...(detalle ? { detalle } : {}) };
  }
  if (Math.abs(d) <= limiteRedondeoCuadre(fob) + 1e-9) {
    return { estado: "redondeo", texto: `Redondeo ${dineroCuadre(d)}`, diferencia: d, ...(detalle ? { detalle } : {}) };
  }
  return { estado: "diferencia", texto: `Diferencia ${dineroCuadre(d)}`, diferencia: d, ...(detalle ? { detalle } : {}) };
};

/** (a) Por factura: FOB + Flete + Seguro = Total. Flete y Seguro vacíos cuentan como cero. */
export function cuadreFactura(f: Partial<Record<keyof ImportesFactura, unknown>>): ResultadoCuadre {
  const faltan = importesSinLeer(f);
  if (faltan.length) return { estado: "sin_datos", texto: `Falta ${faltan.join(" y ")}`, diferencia: null };
  const suma = (num(f.valor_fob) ?? 0) + (num(f.valor_flete) ?? 0) + (num(f.valor_seguro) ?? 0);
  return comparar((num(f.valor_total) ?? 0) - suma, undefined, num(f.valor_fob));
}

export type FacturaCuadre = Partial<Record<keyof ImportesFactura, unknown>> & {
  /** Datos físicos directos, si existen; el respaldo es la lectura operativa guardada. */
  peso_neto?: unknown; peso_bruto?: unknown; bultos?: unknown;
  lectura_operativa?: unknown;
};

export type CuadreExpediente = {
  facturas: ResultadoCuadre[];
  sumaFob: number; sumaFlete: number; sumaSeguro: number; sumaTotal: number;
  sumaPesoNeto: number | null; sumaPesoBruto: number | null; sumaBultos: number | null;
  fob: ResultadoCuadre; flete: ResultadoCuadre; seguro: ResultadoCuadre;
  pesoNeto: ResultadoCuadre; pesoBruto: ResultadoCuadre; bultos: ResultadoCuadre;
  /** Cuentas para el resumen de una línea. */
  diferencias: number; redondeos: number; sinDatos: number;
};

/** (d) Seguro contra su modo actual; nunca se compara con las facturas. */
export function cuadreSeguro(seguro: DatosSeguro | null | undefined, totalFob: unknown): ResultadoCuadre {
  const modo = modoSeguro(seguro?.seguro_modo);
  const monto = num(seguro?.seguro);
  if (modo === "porcentaje") {
    const tasa = num(seguro?.seguro_tasa);
    if (tasa == null) return { estado: "sin_datos", texto: "Falta la tasa", diferencia: null, detalle: "% del FOB" };
    const esperado = montoSeguroPorTasa(totalFob, tasa);
    return comparar((monto ?? 0) - esperado, `% del FOB: ${tasa} % de ${dineroCuadre(num(totalFob) ?? 0)} = ${dineroCuadre(esperado)}; guardado ${dineroCuadre(monto ?? 0)}`, totalFob);
  }
  if (modo === "sin_seguro") return comparar(monto ?? 0, "Sin seguro: el monto debe ser cero", totalFob);
  if (monto == null) return { estado: "sin_datos", texto: "No calculado", diferencia: null, detalle: "Sin modo ni monto de seguro" };
  return { estado: "informativo", texto: `Póliza ${dineroCuadre(monto)}`, diferencia: null,
    detalle: modo === "fijo" ? "Monto fijo (póliza): no se recalcula" : "Monto guardado sin modo: se trata como monto fijo" };
}

/** (a)–(d) del panel «Cuadre», más pesos y bultos informativos. */
type ClaveFisica = "peso_neto" | "peso_bruto" | "bultos";
const CLAVE_LECTURA_FISICA: Record<ClaveFisica, string> = {
  peso_neto: "peso_neto_kg", peso_bruto: "peso_bruto_kg", bultos: "cantidad",
};
function datoFisico(f: FacturaCuadre, campo: ClaveFisica): number | null {
  const lectura = (f.lectura_operativa as { datos?: Record<string, unknown> } | null | undefined)?.datos;
  return num(f[campo] ?? lectura?.[CLAVE_LECTURA_FISICA[campo]]);
}
function sumaFisica(facturas: readonly FacturaCuadre[], campo: ClaveFisica): { suma: number | null; faltantes: number } {
  const valores = facturas.map((f) => datoFisico(f, campo));
  const faltantes = valores.filter((v) => v == null).length;
  return { suma: faltantes ? null : redondear(valores.reduce<number>((s, v) => s + (v ?? 0), 0)), faltantes };
}
const medida = (n: number) => Math.abs(n).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
function cuadrePeso(facturas: readonly FacturaCuadre[], datos: { suma: number | null; faltantes: number }, esperado: unknown, etiqueta: string): ResultadoCuadre {
  if (!facturas.length) return { estado: "sin_datos", texto: "Sin facturas", diferencia: null };
  if (datos.faltantes) return { estado: "sin_datos", texto: `Incompleto: ${datos.faltantes} sin ${etiqueta.toLowerCase()}`, diferencia: null };
  const actual = num(esperado);
  if (actual == null) return { estado: "sin_datos", texto: `Falta ${etiqueta} del Expediente`, diferencia: null };
  const d = redondear(actual - (datos.suma ?? 0));
  // Se conserva la tolerancia operativa existente de 1 % para pesos.
  const tolerancia = Math.max(Math.abs(actual), Math.abs(datos.suma ?? 0)) * 0.01;
  return Math.abs(d) <= tolerancia + 1e-9
    ? { estado: "cuadra", texto: "Cuadra", diferencia: d }
    : { estado: "diferencia", texto: `Diferencia ${medida(d)} kg`, diferencia: d };
}
function cuadreBultos(facturas: readonly FacturaCuadre[], datos: { suma: number | null; faltantes: number }, esperado: unknown): ResultadoCuadre {
  if (!facturas.length) return { estado: "sin_datos", texto: "Sin facturas", diferencia: null };
  if (datos.faltantes) return { estado: "informativo", texto: "Incompleto", diferencia: null, detalle: `${datos.faltantes} factura${datos.faltantes === 1 ? "" : "s"} sin bultos` };
  const actual = num(esperado);
  if (actual == null) return { estado: "sin_datos", texto: "Faltan bultos del Expediente", diferencia: null };
  const d = redondear(actual - (datos.suma ?? 0));
  return d === 0
    ? { estado: "cuadra", texto: "Cuadra", diferencia: d }
    : { estado: "diferencia", texto: `Diferencia ${Math.abs(d).toLocaleString("en-US", { maximumFractionDigits: 0 })} bultos`, diferencia: d };
}

export function cuadreExpediente(
  facturas: ReadonlyArray<FacturaCuadre>,
  exp: { totalFob: unknown; flete: unknown; seguro: DatosSeguro | null | undefined; pesoNeto?: unknown; pesoBruto?: unknown; bultos?: unknown },
): CuadreExpediente {
  const sumar = (c: CampoImporte) => redondear(facturas.reduce((s, f) => s + (num(f[c]) ?? 0), 0));
  const porFactura = facturas.map(cuadreFactura);
  const sinFob = facturas.filter((f) => num(f.valor_fob) == null).length;
  const sumaFob = sumar("valor_fob"), sumaFlete = sumar("valor_flete");
  const referenciaFob = num(exp.totalFob) ?? sumaFob;
  const fob: ResultadoCuadre = !facturas.length || sinFob
    ? { estado: "sin_datos", texto: facturas.length ? `${sinFob} factura${sinFob === 1 ? "" : "s"} sin FOB` : "Sin facturas", diferencia: null }
    : comparar((num(exp.totalFob) ?? 0) - sumaFob, undefined, referenciaFob);
  const difFlete = redondear((num(exp.flete) ?? 0) - sumaFlete);
  const fleteComparado = comparar(difFlete, undefined, referenciaFob);
  const flete: ResultadoCuadre = !facturas.length
    ? { estado: "sin_datos", texto: "Sin facturas", diferencia: null }
    : fleteComparado.estado === "diferencia" && difFlete > 0
      ? { estado: "informativo", texto: `Flete adicional ${dineroCuadre(difFlete)}`, diferencia: difFlete, detalle: "Flete de Valores CIF por encima del flete de las facturas (informativo)" }
      : { ...fleteComparado, ...(difFlete < 0 && fleteComparado.estado === "diferencia" ? { detalle: "El flete de las facturas supera el Flete de Valores CIF" } : {}) };
  const seguro = cuadreSeguro(exp.seguro, exp.totalFob);
  const neto = sumaFisica(facturas, "peso_neto"), bruto = sumaFisica(facturas, "peso_bruto"), bultosSuma = sumaFisica(facturas, "bultos");
  const pesoNeto = cuadrePeso(facturas, neto, exp.pesoNeto, "Peso neto");
  const pesoBruto = cuadrePeso(facturas, bruto, exp.pesoBruto, "Peso bruto");
  const bultos = cuadreBultos(facturas, bultosSuma, exp.bultos);
  const todos = [...porFactura, fob, flete, seguro, pesoNeto, pesoBruto, bultos];
  return {
    facturas: porFactura, sumaFob, sumaFlete, sumaSeguro: sumar("valor_seguro"), sumaTotal: sumar("valor_total"),
    sumaPesoNeto: neto.suma, sumaPesoBruto: bruto.suma, sumaBultos: bultosSuma.suma,
    fob, flete, seguro, pesoNeto, pesoBruto, bultos,
    diferencias: todos.filter((r) => r.estado === "diferencia").length,
    redondeos: todos.filter((r) => r.estado === "redondeo").length,
    sinDatos: todos.filter((r) => r.estado === "sin_datos").length,
  };
}
