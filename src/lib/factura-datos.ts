// Datos propios de una factura comercial leídos por reglas fijas sobre el texto del PDF (sin IA):
// N.º de factura, emisor, fecha de emisión, orden de compra del cliente y moneda. La lectura con
// IA ya guardada solo respalda el N.º y el emisor cuando las reglas no los encuentran.
// El texto llega por renglones con las celdas separadas por « | » (ver `pdf-texto.server`).
import { fechaDocumentoIso } from "./fecha-documento";
import { importesSinLeer } from "./factura-cuadre";

export type DatosFactura = {
  referencia: string | null;
  emitido_por: string | null;
  fecha_emision: string | null;
  orden_compra: string | null;
  moneda: string | null;
};
export const CAMPOS_DATO_FACTURA = ["referencia", "emitido_por", "fecha_emision", "orden_compra", "moneda"] as const;
export type CampoDatoFactura = (typeof CAMPOS_DATO_FACTURA)[number];
export const ETIQUETA_DATO_FACTURA: Record<CampoDatoFactura, string> = {
  referencia: "N.º de factura", emitido_por: "Emitido por", fecha_emision: "Fecha de emisión",
  orden_compra: "Orden de compra", moneda: "Moneda",
};

const limpio = (v: unknown) => String(v ?? "").replace(/\s+/g, " ").trim();
const sinTildes = (v: string) => v.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
const vacio = (v: unknown) => v === "" || v === null || v === undefined;

/** N.º de factura para comparar: sin separadores, en mayúsculas y sin ceros a la izquierda. */
export function claveNumeroFactura(v: unknown): string {
  return sinTildes(limpio(v)).toUpperCase().replace(/[^A-Z0-9]/g, "").replace(/^0+(?=.)/, "");
}
/** «0000010564» y «10564» son la misma factura; se guarda como viene impreso. */
export function mismoNumeroFactura(a: unknown, b: unknown): boolean {
  const x = claveNumeroFactura(a), y = claveNumeroFactura(b);
  return !!x && x === y;
}

export function monedaFactura(v: unknown): "USD" | "EUR" | "DOP" | null {
  const t = sinTildes(limpio(v)).toUpperCase();
  if (!t) return null;
  if (/US\s*\$|\bUSD\b|\bU\.S\.\s*D|DOLAR|DOLLAR/.test(t)) return "USD";
  if (/\bEUR\b|EURO|€/.test(t)) return "EUR";
  if (/RD\s*\$|\bDOP\b|PESOS? DOMINICAN/.test(t)) return "DOP";
  return null;
}

/** Renglones del texto divididos en celdas (una celda por fragmento separado del PDF). */
function celdasPorRenglon(texto: string): string[][] {
  return texto.split(/\r?\n/).map((l) => l.split("|").map(limpio).filter(Boolean)).filter((c) => c.length);
}

const unico = (valores: string[], clave: (v: string) => string = (v) => v.toUpperCase()): string | null => {
  const vistos = new Map<string, string>();
  for (const v of valores) if (v && !vistos.has(clave(v))) vistos.set(clave(v), v);
  return vistos.size === 1 ? [...vistos.values()][0] ?? null : null;
};

const CODIGO = String.raw`[A-Z0-9][A-Z0-9\-\/.]*`;
const esCodigo = (v: string, minimo = 3) => new RegExp(`^${CODIGO}$`, "i").test(v) && /\d/.test(v) && v.replace(/[^A-Z0-9]/gi, "").length >= minimo;

/**
 * Valor de una etiqueta: en la misma celda («Etiqueta: valor»), en la celda siguiente del renglón
 * o, si la etiqueta cierra el renglón, en la primera celda del siguiente.
 */
function valoresEtiqueta(renglones: string[][], etiqueta: RegExp, valido: (v: string) => string | null): string[] {
  const salida: string[] = [];
  renglones.forEach((celdas, r) => celdas.forEach((celda, c) => {
    const m = sinTildes(celda).match(etiqueta);
    if (!m || m.index === undefined) return;
    const resto = limpio(celda.slice(m.index + m[0].length).replace(/^[\s:.#-]+/, ""));
    const candidato = resto || celdas[c + 1] || (c === celdas.length - 1 ? renglones[r + 1]?.[0] ?? "" : "");
    const v = valido(candidato);
    if (v) salida.push(v);
  }));
  return salida;
}

const primerCodigo = (v: string, minimo = 3) => {
  const t = limpio(v).split(" ")[0] ?? "";
  return esCodigo(t, minimo) ? t : null;
};

const ETIQUETA_NUMERO_EXPLICITA = /\b(?:FACTURA(?: COMERCIAL)?|INVOICE|COMMERCIAL INVOICE)\s*(?:(?:NO|NRO|NUM(?:ERO)?|NUMBER)(?![A-Z])|N[°º]|#)/i;
// Etiqueta suelta: la celda es solo «No:», «N°», «Nro.»… y el número va en otra celda.
const ETIQUETA_NUMERO_SUELTA = /^(?:NO|NRO|NUM(?:ERO)?|NUMBER|N[°º])\s*[.:]?$/i;

function numeroFactura(renglones: string[][]): string | null {
  const explicitos = valoresEtiqueta(renglones, ETIQUETA_NUMERO_EXPLICITA, (v) => primerCodigo(v, 3));
  const explicito = unico(explicitos, claveNumeroFactura);
  if (explicito) return explicito;
  if (explicitos.length) return null;
  const sueltos: string[] = [];
  renglones.forEach((celdas, r) => celdas.forEach((celda, c) => {
    if (!ETIQUETA_NUMERO_SUELTA.test(sinTildes(celda))) return;
    const v = primerCodigo(celdas[c + 1] ?? (c === celdas.length - 1 ? renglones[r + 1]?.[0] ?? "" : ""), 4);
    if (v) sueltos.push(v);
  }));
  return unico(sueltos, claveNumeroFactura);
}

const FORMA_JURIDICA = /(?:\bS\.?\s?A\.?(?:\s?S\.?|\s+DE\s+C\.?V\.?)?|\bS\.?\s?R\.?\s?L\.?|\bL\.?L\.?C\.?|\bINC\.?|\bLTDA?\.?|\bLIMITED|\bGMBH|\bCORP(?:ORATION)?\.?|\bCO\.?,?\s*LTD\.?|\bB\.?V\.?|\bS\.?P\.?A\.?|\bPTE\.?\s*LTD\.?|\bE\.?I\.?R\.?L\.?|\bS\.?A\.?S\.?|\bA\.?G\.?)$/i;
const ETIQUETA_RECEPTOR = /\b(?:RECEPTOR|FACTURA A|FACTURAR A|CLIENTE|CONSIGNATARIO|COMPRADOR|SENORES|VENDIDO A|BILL TO|SOLD TO|SHIP TO|CONSIGNEE|BUYER|CUSTOMER|IMPORTER|IMPORTADOR)\b\s*:?/i;
const ID_FISCAL = /\bR\.?\s?U\.?\s?C\.?|\bR\.?\s?N\.?\s?C\.?|\bNIT\b|\bTAX ID\b|\bVAT\b|\bEIN\b|\bCUIT\b/i;

/** Emisor: primera razón social (forma jurídica al final) impresa antes de los datos del receptor. */
function emisorFactura(renglones: string[][]): { nombre: string | null; idFiscal: string | null } {
  let nombre: string | null = null, idFiscal: string | null = null;
  for (const celdas of renglones) {
    if (celdas.some((c) => ETIQUETA_RECEPTOR.test(sinTildes(c)))) break;
    for (const celda of celdas) {
      if (!nombre && celda.length <= 80 && !/\d{3,}/.test(celda) && !celda.includes(":") && FORMA_JURIDICA.test(sinTildes(celda).trim())) nombre = celda;
      if (!idFiscal && ID_FISCAL.test(celda)) idFiscal = celda.replace(ID_FISCAL, "").match(/[A-Z]?\d[\d-]{4,}\d/i)?.[0] ?? null;
    }
  }
  return { nombre, idFiscal };
}

const ETIQUETA_FECHA = /\b(?:FECHA(?: DE)?(?: LA)? (?:EMISION|FACTURA|FACTURACION)|INVOICE DATE|DATE OF (?:ISSUE|INVOICE)|ISSUE DATE|FECHA DOCUMENTO)\s*[.:]?/i;
const ETIQUETA_ORDEN = /\b(?:ORDEN DE COMPRA|ORDEN COMPRA|O\/C|PURCHASE ORDER|CUSTOMER (?:PO|ORDER)|P\.?O\.?\s*(?:NO|NUMBER|#)|YOUR ORDER|SU PEDIDO|PEDIDO DEL CLIENTE)\s*(?:NO|NRO|NUMBER|N[°º]|#)?\s*[.:]?/i;
const ETIQUETA_MONEDA = /\b(?:MONEDA|CURRENCY|DIVISA)\s*[.:]?/i;

export type LecturaReglasFactura = Partial<DatosFactura> & { id_fiscal_emisor?: string };

/** Datos de la factura por reglas fijas. Una etiqueta con valores distintos no elige ninguno. */
export function datosFacturaDesdeTexto(texto: string | null | undefined): LecturaReglasFactura {
  const t = String(texto ?? "").replace(/[ \t\u00a0]+/g, " ");
  if (!t.trim()) return {};
  const renglones = celdasPorRenglon(t);
  const salida: LecturaReglasFactura = {};
  const numero = numeroFactura(renglones);
  if (numero) salida.referencia = numero.slice(0, 120);
  const emisor = emisorFactura(renglones);
  if (emisor.nombre) salida.emitido_por = emisor.nombre.slice(0, 200);
  if (emisor.idFiscal) salida.id_fiscal_emisor = emisor.idFiscal;
  const fecha = unico(valoresEtiqueta(renglones, ETIQUETA_FECHA, (v) => fechaDocumentoIso(v.slice(0, 40))));
  if (fecha) salida.fecha_emision = fecha;
  const orden = unico(valoresEtiqueta(renglones, ETIQUETA_ORDEN, (v) => primerCodigo(v, 2)), claveNumeroFactura);
  if (orden) salida.orden_compra = orden.slice(0, 80);
  const moneda = unico(valoresEtiqueta(renglones, ETIQUETA_MONEDA, monedaFactura))
    ?? (/\b(?:VALOR|TOTAL|VALUE)\s+(?:FOB|CFR|CIF|CPT|CIP)\s+US\s*\$|\bUSD\b/i.test(t) ? "USD" : null);
  if (moneda) salida.moneda = moneda;
  return salida;
}

export type LecturaDatosFactura = { datos: DatosFactura; idFiscalEmisor: string | null; conIa: CampoDatoFactura[] };

/**
 * Reglas primero; la lectura guardada (IA) solo respalda lo que las reglas no lograron.
 * `conIa` nombra los datos que salieron del respaldo.
 */
export function datosFacturaDesdeLectura(datosIa: Record<string, unknown> | null | undefined, texto?: string | null): LecturaDatosFactura {
  const d = datosIa ?? {};
  const regla = datosFacturaDesdeTexto(texto);
  const respaldo: DatosFactura = {
    referencia: limpio(d["factura_comercial"] ?? d["numero_documento"]).slice(0, 120) || null,
    emitido_por: limpio(d["suplidor"]).slice(0, 200) || null,
    fecha_emision: fechaDocumentoIso(limpio(d["fecha_factura"] ?? d["fecha_emision"])),
    orden_compra: limpio(d["orden_compra"]).slice(0, 80) || null,
    moneda: monedaFactura(d["moneda_factura"] ?? d["moneda"]),
  };
  const conIa: CampoDatoFactura[] = [];
  const datos = {} as DatosFactura;
  for (const c of CAMPOS_DATO_FACTURA) {
    datos[c] = regla[c] ?? respaldo[c] ?? null;
    if (regla[c] == null && respaldo[c] != null) conIa.push(c);
  }
  return { datos, idFiscalEmisor: regla.id_fiscal_emisor ?? null, conIa };
}

/** Solo los datos vacíos del documento reciben lo leído: lo escrito a mano nunca se pisa. */
export function datosFacturaParaCompletar(actual: Partial<Record<CampoDatoFactura, unknown>>, leido: DatosFactura): Partial<DatosFactura> {
  const cambios: Partial<DatosFactura> = {};
  for (const c of CAMPOS_DATO_FACTURA) if (vacio(actual[c]) && leido[c]) cambios[c] = leido[c];
  return cambios;
}

/** N.º guardado a mano que no coincide con el leído (ignorando ceros a la izquierda). */
export function numeroFacturaDifiere(guardado: unknown, leido: unknown): boolean {
  return !vacio(guardado) && !vacio(leido) && !mismoNumeroFactura(guardado, leido);
}

/**
 * Datos que la factura no tiene, con su nombre, para el aviso «No se pudo leer: …». La orden de
 * compra no entra: muchas facturas no la traen. Flete y Seguro tampoco: vacíos cuentan como cero.
 */
export function datosFacturaSinLeer(doc: Record<string, unknown>): string[] {
  const propios = (["referencia", "emitido_por", "fecha_emision", "moneda"] as const).filter((c) => vacio(doc[c])).map((c) => ETIQUETA_DATO_FACTURA[c]);
  return [...propios, ...importesSinLeer(doc)];
}
export const avisoSinLeer = (faltan: readonly string[]) => (faltan.length ? `No se pudo leer: ${faltan.join(", ")}` : "");

export type OrdenCandidata = { id: string; numero?: string | null; pedido_cliente?: string | null };
/**
 * Orden que coincide con la orden de compra impresa (por su pedido/PO del cliente o por su número).
 * Solo sugiere: una coincidencia única; con varias no se propone ninguna.
 */
export function ordenPorOrdenCompra<T extends OrdenCandidata>(ordenCompra: unknown, ordenes: readonly T[] | null | undefined): T | null {
  const buscada = claveNumeroFactura(ordenCompra);
  if (!buscada) return null;
  const coinciden = (ordenes ?? []).filter((o) => claveNumeroFactura(o.pedido_cliente) === buscada || claveNumeroFactura(o.numero) === buscada);
  return coinciden.length === 1 ? coinciden[0] ?? null : null;
}
