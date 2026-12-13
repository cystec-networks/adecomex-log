// Reglas puras: cuándo un PDF es digital completo y qué tipo indica su título (clasificación sin IA).

export const MAX_CARACTERES_TEXTO = 60_000;

export const INSTRUCCION_CANTIDAD = " Agrega 'cantidad': la cantidad total de bultos/unidades tal como aparece (ej. '2,000 BAGS'), o null.";
const MIN_POR_PAGINA = 80;

/** Solo PDFs digitales completos: cada página con texto suficiente y sin exceder el tamaño manejable. */
export function textoDigitalSuficiente(paginas: string[]): boolean {
  if (!paginas.length) return false;
  const total = paginas.reduce((s, p) => s + p.replace(/\s/g, "").length, 0);
  if (total > MAX_CARACTERES_TEXTO) return false;
  // Formularios con solo etiquetas (valores como imagen o campos de formulario) casi no tienen cifras.
  if (paginas.join("").replace(/\D/g, "").length < 15) return false;
  return paginas.every((p) => p.replace(/\s/g, "").length >= MIN_POR_PAGINA);
}

const REGLAS: Array<[string, RegExp]> = [
  ["Factura proforma", /^(PRO\s?-?FORMA(\s+INVOICE)?|FACTURA\s+PRO\s?-?FORMA)$/],
  // «Invoice» o «Factura» a secas no está aquí a propósito: ver `tituloFacturaDudoso`.
  ["Factura comercial", /^(COMMERCIAL\s+INVOICE|FACTURA\s+COMERCIAL|(SALES|EXPORT)\s+INVOICE|FACTURA\s+DE\s+EXPORTACION)$/],
  ["Lista de empaque", /^(PACKING\s+(LIST|SLIP)|WEIGHT\s+LIST|PACKING\s+AND\s+WEIGHT\s+LIST|LISTAS?\s+DE\s+EMPAQUES?|DETALLE\s+DE\s+EMPAQUE)$/],
  ["Guía aérea", /^(((HOUSE|MASTER)\s+)?AIR\s?WAY\s?BILL|HAWB|MAWB|GUIA\s+AEREA)$/],
  ["Bill of Lading", /^((((OCEAN|MASTER|HOUSE|EXPRESS)\s+)?BILL\s+OF\s+LADING|(MULTIMODAL|COMBINED)\s+TRANSPORT\s+BILL\s+OF\s+LADING|SEA\s?WAY\s?BILL|CONOCIMIENTO\s+DE\s+EMBARQUE))( FOR (OCEAN|COMBINED) TRANSPORT( OR (PORT TO PORT|MULTIMODAL) SHIPMENT)?)?$/],
  ["Certificado de análisis", /^(CERTIFICATE\s+OF\s+(ANALYSIS|QUALITY)|QUALITY\s+CERTIFICATE|COA|CERTIFICADO\s+DE\s+(ANALISIS|CALIDAD))$/],
  ["Certificado Sanitario/Fitosanitario", /^(PHYTOSANITARY\s+CERTIFICATE(\s+FOR\s+RE-?EXPORT)?|CERTIFICADO\s+(FITOSANITARIO|SANITARIO|ZOOSANITARIO|DE\s+FUMIGACION)|(HEALTH|SANITARY|FUMIGATION|VETERINARY(\s+HEALTH)?)\s+CERTIFICATE|CERTIFICATE\s+OF\s+FUMIGATION)$/],
  ["Certificado de origen", /^(((CAFTA-DR|DR-CAFTA)\s+)?CERTIFICATE\s+OF\s+ORIGIN|CERTIFICADO\s+DE\s+ORIGEN(\s+(CAFTA-DR|DR-CAFTA))?|CERTIFICATION\s+OF\s+ORIGIN|MOVEMENT\s+CERTIFICATE)$/],
  ["Póliza de seguro", /^(((MARINE\s+CARGO|CARGO|MARINE)\s+)?INSURANCE\s+(POLICY|CERTIFICATE)|CERTIFICATE\s+OF\s+INSURANCE|POLIZA\s+DE\s+SEGUROS?|CERTIFICADO\s+DE\s+SEGURO)$/],
];
const ADORNOS = /^(ORIGINAL|COPY|COPIA|NON[\s-]?NEGOTIABLE|DRAFT)\s+|\s+(ORIGINAL|COPY|COPIA|NON[\s-]?NEGOTIABLE|DRAFT)$/g;

/**
 * Tipo por el título del documento: solo cuando un renglón (o celda) de la página 1 es exactamente
 * el título y un único tipo aparece así. Una etiqueta como «Bill of Lading No» dentro de una factura
 * no cuenta. Cualquier duda devuelve null y decide el modelo económico.
 */
/** Primeros renglones de la página 1 (sin acentos, en mayúsculas) y sus celdas que son solo palabras. */
function partesTitulo(texto: string): { renglones: string[]; celdas: string[] } {
  const pagina1 = texto.replace(/^--- Página 1 ---\n/, "").split(/\n--- Página \d+ ---\n/)[0] ?? "";
  const normal = pagina1.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toUpperCase();
  const renglones = normal.split("\n").slice(0, 30);
  // Solo celdas que son únicamente palabras (sin numeración, puntos ni cifras: «2) Factura Comercial.» no es un título).
  const celdas = renglones.flatMap((r) => r.split(" | ")).map((c) => c.trim()).filter((c) => /^[A-Z][A-Z\s-]*$/.test(c)).map((c) => c.replace(/\s+/g, " ").replace(ADORNOS, "").trim());
  return { renglones, celdas };
}

export function tipoPorEncabezado(texto: string): string | null {
  const { renglones, celdas } = partesTitulo(texto);
  // Constancia oficial SIGA «Recepción de Prueba de Origen»: es el Certificado de Origen DGA, no el comercial.
  // Reporte SIGA «Estado de Desaduanización» (seguimiento del embarque).
  if (renglones.some((r) => /ESTADO\s+DE\s+DESADUANIZACION/.test(r))) return "Seguimiento SIGA (Estado de Desaduanización)";
  if (renglones.some((r) => /RECEPCION\s+DE\s+PRUEBA\s+DE\s+ORIGEN|TRATAMIENTO\s+ARANCELARIO\s+PREFERENCIAL/.test(r))) return "Certificado de Origen DGA";
  if (renglones.some((r) => /\b(STATEMENT|ESTADO\s+DE\s+CUENTA|QUOTATION|COTIZACION|DEBIT\s+NOTE|ARRIVAL\s+NOTICE|AVISO\s+DE\s+LLEGADA|VUCE|PIN|RECIBO|COMPROBANTE)\b/.test(r))) return null;
  const hallados = new Set(REGLAS.filter(([, re]) => celdas.some((c) => re.test(c))).map(([t]) => t));
  if (hallados.size === 2 && hallados.has("Factura proforma") && hallados.has("Factura comercial")) return "Factura proforma";
  // «Certificación de Aduana» de una aseguradora (p. ej. Seguros Sura): solo con evidencia de seguro en la misma página.
  if (!hallados.size && celdas.includes("CERTIFICACION DE ADUANA") && renglones.some((r) => /\b(SEGUROS?|ASEGURAD[AO]|POLIZA)\b/.test(r))) return "Póliza de seguro";
  return hallados.size === 1 ? [...hallados][0] ?? null : null;
}

/**
 * Título «Invoice», «Tax Invoice» o «Factura» a secas: también lo usan las facturas de servicios locales
 * (naviera, agencia, almacén), así que el título no decide y el documento pasa a la lectura completa.
 */
export function tituloFacturaDudoso(texto: string): boolean {
  if (tipoPorEncabezado(texto)) return false;
  return partesTitulo(texto).celdas.some((c) => /^((TAX\s+)?INVOICE|FACTURA)$/.test(c));
}

/** Texto sin acentos y en mayúsculas de la página 1 completa (sirve aunque el OCR desordene los renglones). */
function pagina1Normal(texto: string): string {
  const pagina1 = texto.replace(/^--- Página 1 ---\n/, "").split(/\n--- Página \d+ ---\n/)[0] ?? "";
  return pagina1.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toUpperCase();
}

/**
 * «Sales Settlement Sheet» (liquidación de venta de un proveedor de granos): es la factura del proveedor
 * solo cuando la propia hoja trae las tres cosas: mercancía, precio con importe y comprador. Si falta
 * alguna es «otro». null = el documento no es una liquidación de venta. Regla fija, sin IA.
 */
export function liquidacionVenta(texto: string): "factura" | "otro" | null {
  const { celdas } = partesTitulo(texto);
  if (!celdas.includes("SALES SETTLEMENT SHEET")) return null;
  const renglones = pagina1Normal(texto).split("\n");
  // Valor en el mismo renglón que su etiqueta: «Commodity: | BK | BLACK BEAN», «Sold To: | Cliente SRL».
  const conValor = (etiqueta: RegExp) => renglones.some((r) => {
    const m = etiqueta.exec(r);
    return !!m && /[A-Z]{3,}/.test(r.slice(m.index + m[0].length).replace(/[|:]/g, " "));
  });
  const mercancia = conValor(/\b(COMMODITY|PRODUCT|DESCRIPTION OF GOODS)\b\s*:?/);
  const comprador = conValor(/\b(SOLD TO|BUYER|BILL TO)\b\s*:?/);
  const precio = renglones.some((r) => /\bPRICE\b/.test(r)) && renglones.some((r) => /\b\d{1,3}(,\d{3})*\.\d{2}\b/.test(r) && !/^0+\.00$/.test(r.trim()));
  return mercancia && comprador && precio ? "factura" : "otro";
}

/**
 * Certificado de registro de un producto (plaguicida, fertilizante o veterinario) emitido por la autoridad:
 * es un documento del producto, no un permiso ni un certificado del embarque. Se reconoce por el título
 * exacto o, cuando el OCR desordena el texto, por sus palabras propias (registrante, fabricante o formulador,
 * vigencia). Un certificado de no objeción o un trámite VUCE nunca cuentan.
 */
export function certificadoRegistroProducto(texto: string): boolean {
  const { celdas } = partesTitulo(texto);
  if (celdas.some((c) => /^CERTIFICADOS? DE REGISTRO( DE (PLAGUICIDAS?|AGROQUIMICOS?|FERTILIZANTES?|PRODUCTOS? (AGRO)?QUIMICOS?|PRODUCTOS? VETERINARIOS?))?$/.test(c))) return true;
  const t = pagina1Normal(texto);
  if (/NO\s*OBJECION|VUCE|VENTANILLA\s+UNICA/.test(t)) return false;
  return /REGISTRANTE/.test(t) && /FORMULADOR|FABRICANTE/.test(t) && /REGISTRO/.test(t) && /CERTIFIC(ADO|O)/.test(t)
    && /PLAGUICIDA|FERTILIZANTE|AGROQUIMIC|VETERINARI/.test(t) && /VIGENCIA|VENCIMIENTO|RENOVACION/.test(t);
}

export type MotivoOtroSeguro = "liquidacion_venta" | "carta_ministerio" | "certificado_registro";

/**
 * Documentos que siempre son «Otro» por su texto, sin IA, para que el mismo documento dé siempre el
 * mismo resultado: «Sales Settlement Sheet» sin mercancía, precio o comprador; certificados de registro
 * de productos (plaguicidas) y cartas dirigidas a un Ministerio (autorización, compromiso, solicitud de
 * permiso), que nunca son el «Permiso VUCE previo».
 */
export function otroSeguroPorTexto(texto: string): MotivoOtroSeguro | null {
  const { renglones } = partesTitulo(texto);
  if (liquidacionVenta(texto) === "otro") return "liquidacion_venta";
  if (certificadoRegistroProducto(texto)) return "certificado_registro";
  // Carta dirigida a un Ministerio: saludo «Señores:» con el Ministerio como destinatario (debajo del saludo, o en el
  // bloque de dirección previo cuando el membrete no es del propio Ministerio: un permiso emitido por él no es una carta a él).
  const saludo = /^((DISTINGUIDOS|ESTIMADOS)\s+)?(SENORES|SRES)\s*[:.]?$/;
  const ministerio = /\bMINISTERIO\b/;
  const i = renglones.findIndex((r) => r.split(" | ").some((c) => saludo.test(c.trim())));
  if (i >= 0) {
    if (renglones.slice(i + 1, i + 4).some((r) => ministerio.test(r))) return "carta_ministerio";
    const membreteOficial = renglones.slice(0, 3).some((r) => ministerio.test(r));
    if (!membreteOficial && renglones.slice(Math.max(0, i - 10), i).some((r) => ministerio.test(r))) return "carta_ministerio";
  }
  return null;
}

const PISTAS_NOMBRE: Array<[string, RegExp]> = [
  ["Póliza de seguro", /\b(INSURANCE|SEGUROS?|POLIZA)\b/],
  ["Factura proforma", /\bPRO ?FORMA\b/],
  ["Factura comercial", /\b(INVOICE|FACTURAS?|FAC)\b/],
  ["Lista de empaque", /\b(PACKING|EMPAQUES?)\b/],
  ["Bill of Lading", /\b(BL|LADING)\b/],
  ["Guía aérea", /\b(AWB|AIRWAYBILL|AIR WAYBILL)\b/],
  ["Certificado de origen", /\b(ORIGIN|ORIGEN)\b/],
  ["Certificado Sanitario/Fitosanitario", /\b(PHYTO|PHYTOSANITARY|FITOSANITARIO|SANITARIO|SANITARY|FUMIGATION|FUMIGACION|HEALTH)\b/],
  ["Certificado de análisis", /\b(COA|COAS|ANALYSIS|ANALISIS)\b/],
];

/**
 * Tipo que sugiere el nombre del archivo, solo cuando sugiere uno único. Es una pista para pedir una
 * segunda opinión antes de dejar el documento en «Otro»: nunca asigna el tipo por sí sola.
 */
export function pistaNombreArchivo(nombre: string): string | null {
  const n = nombre.replace(/\.[a-z0-9]{2,5}$/i, "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toUpperCase().replace(/[^A-Z0-9]+/g, " ").trim();
  const hallados = new Set(PISTAS_NOMBRE.filter(([, re]) => re.test(n)).map(([t]) => t));
  if (hallados.has("Factura proforma")) hallados.delete("Factura comercial");
  return hallados.size === 1 ? [...hallados][0] ?? null : null;
}
