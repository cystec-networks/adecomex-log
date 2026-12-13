/**
 * Factura de proveedor (Cuentas por Pagar): reglas puras de la lectura.
 * - Las fechas llegan tal como están impresas y se convierten con la regla día/mes/año
 *   de los documentos de importación (`fecha-documento`); el lector nunca las convierte.
 * - El vencimiento de pago y la vigencia del e-NCF son campos distintos.
 * - La moneda es la del total; las equivalencias en otra moneda son solo una nota.
 * - El «Estado» impreso por el proveedor no se lee ni se usa.
 * - El QR de la DGII manda sobre el texto y cualquier diferencia se avisa.
 */
import { fechaDocumentoIso } from "./fecha-documento";

export const RNC_ADECOMEX = "130481301";
export type MonedaFactura = "DOP" | "USD" | "EUR";
export type LineaFactura = { descripcion: string; cantidad: number | null; precio_unitario: number | null; total: number | null };

export type LecturaFactura = {
  proveedor_nombre: string | null;
  proveedor_rnc: string | null;
  comprador_nombre: string | null;
  comprador_rnc: string | null;
  ncf_proveedor: string | null;
  numero_factura: string | null;
  fecha_factura: string | null;
  fecha_factura_impresa: string | null;
  fecha_vencimiento: string | null;
  fecha_vencimiento_impresa: string | null;
  vigencia_ncf: string | null;
  vigencia_ncf_impresa: string | null;
  condiciones_pago: string | null;
  dias_credito: number | null;
  moneda: MonedaFactura | null;
  subtotal: number | null;
  descuento: number | null;
  itbis: number | null;
  monto_total: number | null;
  equivalencias: string | null;
  concepto: string | null;
  lineas: LineaFactura[];
  contenedores: string[];
  bls: string[];
  codigo_seguridad: string | null;
  fecha_firma_impresa: string | null;
  /** El lector devolvió el RNC de ADECOMEX como emisor: se descarta y se avisa. */
  emisor_era_adecomex: boolean;
};

export type QrFactura = {
  url: string;
  rnc_emisor: string | null;
  rnc_comprador: string | null;
  encf: string | null;
  fecha_emision: string | null;
  fecha_emision_impresa: string | null;
  monto_total: number | null;
  fecha_firma_impresa: string | null;
  codigo_seguridad: string | null;
};

export type NivelAviso = "alerta" | "aviso" | "nota";
export type AvisoFactura = { nivel: NivelAviso; codigo: string; texto: string };

const texto = (v: unknown): string | null => {
  if (v === null || v === undefined) return null;
  const s = String(v).replace(/\s+/g, " ").trim();
  return s && !/^(null|n\/a|ninguno)$/i.test(s) ? s : null;
};
const digitos = (v: unknown): string | null => texto(v)?.replace(/\D/g, "") || null;

export function numeroFactura(v: unknown): number | null {
  if (v === null || v === undefined || v === "") return null;
  if (typeof v === "number") return Number.isFinite(v) ? v : null;
  const s = String(v).replace(/[^\d.,-]/g, "");
  if (!/\d/.test(s)) return null;
  // Formato dominicano: coma de miles y punto decimal. Una coma final con 1–2 cifras es decimal.
  const limpio = /,\d{1,2}$/.test(s) && !s.includes(".") ? s.replace(",", ".") : s.replace(/,/g, "");
  const n = Number(limpio);
  return Number.isFinite(n) ? n : null;
}

export function monedaFactura(v: unknown): MonedaFactura | null {
  const s = texto(v)?.toUpperCase() ?? "";
  if (!s) return null;
  if (/USD|US\$|D[OÓ]LAR/.test(s)) return "USD";
  if (/EUR|€/.test(s)) return "EUR";
  if (/DOP|RD|PESO/.test(s)) return "DOP";
  return null;
}

/** Comprobante fiscal en mayúsculas, sin espacios ni ceros de relleno delante de la letra. */
export function limpiarNcf(v: unknown): string | null {
  let s = texto(v)?.toUpperCase().replace(/[\s-]/g, "") ?? "";
  if (!s) return null;
  const m = s.match(/[BE]\d+$/);
  if (m && /^0+[BE]\d+$/.test(s)) s = m[0];
  return s;
}
/** e-NCF: E + 12 dígitos (13 posiciones). NCF: B + 10 dígitos (11 posiciones). */
export const ncfValido = (ncf: string | null | undefined): boolean => !!ncf && (/^E\d{12}$/.test(ncf) || /^B\d{10}$/.test(ncf));

const CONTENEDOR = /^[A-Z]{4}\d{7}$/;
export const contenedorComparable = (v: unknown): string => String(v ?? "").toUpperCase().replace(/[^A-Z0-9]/g, "");
/** BL sin el prefijo «B/L» impreso; se conserva el resto tal como está. */
export const blImpreso = (v: unknown): string | null => texto(v)?.toUpperCase().replace(/^B\s*\/?\s*L\b[\s\-:#.]*/i, "").trim() || null;
/** BL solo con letras y números, para comparar con los Expedientes. */
export const blComparable = (v: unknown): string => (blImpreso(v) ?? "").replace(/[^A-Z0-9]/g, "");

const unicos = (xs: (string | null)[]): string[] => [...new Set(xs.filter((x): x is string => !!x))];
const lista = (v: unknown): unknown[] => (Array.isArray(v) ? v : typeof v === "string" && v.trim() ? v.split(/[,;\n]+/) : []);

/** Convierte la respuesta del lector (literal) en la lectura normalizada. Nunca inventa datos. */
export function normalizarLecturaFactura(cruda: unknown): LecturaFactura {
  const c = (cruda && typeof cruda === "object" ? cruda : {}) as Record<string, unknown>;
  let rncEmisor = digitos(c["emisor_rnc"]);
  const emisorEraAdecomex = rncEmisor === RNC_ADECOMEX;
  if (emisorEraAdecomex) rncEmisor = null;
  const ncf = limpiarNcf(c["encf"]);
  let numero = texto(c["numero_interno"]);
  // El número interno es distinto del comprobante: si el lector repitió el e-NCF, se deja vacío.
  if (numero && ncf && limpiarNcf(numero) === ncf) numero = null;
  const emision = texto(c["fecha_emision_literal"]);
  const vence = texto(c["fecha_vencimiento_pago_literal"]);
  const vigencia = texto(c["fecha_vigencia_encf_literal"]);
  const dias = numeroFactura(c["dias_credito"]);
  const lineas: LineaFactura[] = lista(c["lineas"]).flatMap((l) => {
    if (!l || typeof l !== "object") return [];
    const o = l as Record<string, unknown>;
    const descripcion = texto(o["descripcion"]);
    return descripcion ? [{ descripcion, cantidad: numeroFactura(o["cantidad"]), precio_unitario: numeroFactura(o["precio_unitario"]), total: numeroFactura(o["total"]) }] : [];
  });
  return {
    proveedor_nombre: texto(c["emisor_nombre"]),
    proveedor_rnc: rncEmisor,
    comprador_nombre: texto(c["comprador_nombre"]),
    comprador_rnc: digitos(c["comprador_rnc"]),
    ncf_proveedor: ncf,
    numero_factura: numero,
    fecha_factura: fechaDocumentoIso(emision),
    fecha_factura_impresa: emision,
    fecha_vencimiento: fechaDocumentoIso(vence),
    fecha_vencimiento_impresa: vence,
    vigencia_ncf: fechaDocumentoIso(vigencia),
    vigencia_ncf_impresa: vigencia,
    condiciones_pago: texto(c["condiciones_pago"]),
    dias_credito: dias !== null && Number.isInteger(dias) && dias >= 0 ? dias : null,
    moneda: monedaFactura(c["moneda_factura"]),
    subtotal: numeroFactura(c["subtotal"]),
    descuento: numeroFactura(c["descuento"]),
    itbis: numeroFactura(c["itbis"]),
    monto_total: numeroFactura(c["total"]),
    equivalencias: texto(c["equivalencias_informativas"]),
    concepto: texto(c["concepto"]),
    lineas,
    contenedores: unicos(lista(c["contenedores"]).map((x) => contenedorComparable(x)).filter((x) => CONTENEDOR.test(x))),
    bls: unicos(lista(c["bls"]).map(blImpreso)),
    codigo_seguridad: texto(c["codigo_seguridad"]),
    fecha_firma_impresa: texto(c["fecha_firma_literal"]),
    emisor_era_adecomex: emisorEraAdecomex,
  };
}

/** Lee el enlace de consulta de la DGII que trae el QR de un e-CF. Otro contenido no cuenta como QR de factura. */
export function leerQrFactura(contenido: string | null | undefined): QrFactura | null {
  const s = (contenido ?? "").trim();
  if (!s) return null;
  let url: URL;
  try { url = new URL(s); } catch { return null; }
  if (!/(^|\.)dgii\.gov\.do$/i.test(url.hostname)) return null;
  const p = new Map<string, string>();
  for (const [k, v] of url.searchParams) p.set(k.toLowerCase(), v.trim());
  const encf = limpiarNcf(p.get("encf"));
  const emisor = digitos(p.get("rncemisor"));
  if (!encf && !emisor) return null;
  const emision = texto(p.get("fechaemision"));
  return {
    url: s,
    rnc_emisor: emisor,
    rnc_comprador: digitos(p.get("rnccomprador")),
    encf,
    fecha_emision: fechaDocumentoIso(emision),
    fecha_emision_impresa: emision,
    monto_total: numeroFactura(p.get("montototal")),
    fecha_firma_impresa: texto(p.get("fechafirma")),
    codigo_seguridad: texto(p.get("codigoseguridad")),
  };
}

/** Fecha y hora de firma como AAAAMMDDhhmmss para comparar formatos distintos (20-11-2026 14:24:38 = 20/11/2026 14:24:38). */
export function firmaComparable(literal: string | null | undefined): string | null {
  const m = (literal ?? "").match(/(\d{1,2})[-/.](\d{1,2})[-/.](\d{4}|\d{2})\D+(\d{1,2}):(\d{2})(?::(\d{2}))?/);
  if (!m) return null;
  const y = (m[3] ?? "").length === 2 ? `20${m[3]}` : m[3];
  const dos = (v: string | undefined) => (v ?? "0").padStart(2, "0");
  return `${y}${dos(m[2])}${dos(m[1])}${dos(m[4])}${dos(m[5])}${dos(m[6])}`;
}

const dinero = (n: number) => n.toLocaleString("es-DO", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const iguales = (a: number, b: number) => Math.abs(a - b) < 0.005;

/**
 * Contrasta la lectura del texto con el QR. El QR es lectura exacta: manda sobre RNC, e-NCF,
 * fecha de emisión, total (en facturas en pesos), firma y código de seguridad. Cada diferencia se avisa.
 */
export function contrastarConQr(lectura: LecturaFactura, qr: QrFactura | null): { lectura: LecturaFactura; avisos: AvisoFactura[] } {
  if (!qr) return { lectura, avisos: [{ nivel: "nota", codigo: "sin_qr", texto: "No se pudo leer el código QR: los datos no están contrastados con la DGII." }] };
  const out: LecturaFactura = { ...lectura };
  const avisos: AvisoFactura[] = [];
  const difiere = (campo: string, delTexto: string | null, delQr: string | null) => {
    if (delTexto && delQr && delTexto !== delQr) avisos.push({ nivel: "alerta", codigo: `qr_${campo}`, texto: `${ETIQUETA[campo] ?? campo}: el texto dice «${delTexto}» y el QR «${delQr}». Se usa el del QR.` });
  };
  if (qr.rnc_emisor && qr.rnc_emisor !== RNC_ADECOMEX) { difiere("rnc_emisor", lectura.proveedor_rnc, qr.rnc_emisor); out.proveedor_rnc = qr.rnc_emisor; }
  if (qr.rnc_comprador) { difiere("rnc_comprador", lectura.comprador_rnc, qr.rnc_comprador); out.comprador_rnc = qr.rnc_comprador; }
  if (qr.encf) { difiere("encf", lectura.ncf_proveedor, qr.encf); out.ncf_proveedor = qr.encf; }
  if (qr.fecha_emision) {
    if (lectura.fecha_factura && lectura.fecha_factura !== qr.fecha_emision) difiere("fecha_emision", lectura.fecha_factura_impresa ?? lectura.fecha_factura, qr.fecha_emision_impresa ?? qr.fecha_emision);
    out.fecha_factura = qr.fecha_emision;
    if (!out.fecha_factura_impresa) out.fecha_factura_impresa = qr.fecha_emision_impresa;
  }
  if (qr.monto_total !== null) {
    const enPesos = lectura.moneda === "DOP" || lectura.moneda === null;
    if (lectura.monto_total !== null && !iguales(lectura.monto_total, qr.monto_total)) {
      if (enPesos) difiere("total", dinero(lectura.monto_total), dinero(qr.monto_total));
      else avisos.push({ nivel: "aviso", codigo: "qr_total_moneda", texto: `El QR declara un total de ${dinero(qr.monto_total)} y la factura dice ${lectura.moneda} ${dinero(lectura.monto_total)}. Se conserva el total impreso; revisa la moneda.` });
    }
    if (enPesos) out.monto_total = qr.monto_total;
  }
  if (qr.codigo_seguridad) { difiere("codigo_seguridad", lectura.codigo_seguridad, qr.codigo_seguridad); out.codigo_seguridad = qr.codigo_seguridad; }
  if (qr.fecha_firma_impresa) {
    const a = firmaComparable(lectura.fecha_firma_impresa), b = firmaComparable(qr.fecha_firma_impresa);
    if (a && b && a !== b) difiere("fecha_firma", lectura.fecha_firma_impresa, qr.fecha_firma_impresa);
    out.fecha_firma_impresa = qr.fecha_firma_impresa;
  }
  if (!avisos.length) avisos.push({ nivel: "nota", codigo: "qr_coincide", texto: "El código QR coincide con el texto de la factura." });
  return { lectura: out, avisos };
}
const ETIQUETA: Record<string, string> = {
  rnc_emisor: "RNC del proveedor", rnc_comprador: "RNC del comprador", encf: "Comprobante (e-NCF)", fecha_emision: "Fecha de emisión",
  total: "Total", codigo_seguridad: "Código de seguridad", fecha_firma: "Fecha de firma",
};

/** Datos guardados de una cuenta por pagar que el QR de la DGII puede confirmar. */
export type CuentaParaContraste = {
  proveedor_rnc: string | null; ncf_proveedor: string | null; fecha_factura: string | null; monto_total: number | string | null; moneda: string | null;
};

/**
 * Contrasta el QR de un archivo adjuntado después (sin escanear ni usar IA) con los datos ya guardados
 * de la cuenta. Solo avisa: nunca cambia la cuenta ni impide adjuntar.
 */
export function contrastarQrConCuenta(cuenta: CuentaParaContraste, qr: QrFactura | null): AvisoFactura[] {
  if (!qr) return [{ nivel: "nota", codigo: "sin_qr", texto: "No se pudo leer el código QR del archivo: no se contrastó con los datos guardados." }];
  const avisos: AvisoFactura[] = [];
  const comparar = (campo: string, guardado: string | null, delQr: string | null, iguales = guardado === delQr) => {
    if (!delQr) return;
    if (!guardado) avisos.push({ nivel: "aviso", codigo: `cuenta_sin_${campo}`, texto: `${ETIQUETA[campo] ?? campo}: la cuenta no lo tiene y el QR dice «${delQr}».` });
    else if (!iguales) avisos.push({ nivel: "alerta", codigo: `cuenta_${campo}`, texto: `${ETIQUETA[campo] ?? campo}: la cuenta dice «${guardado}» y el QR «${delQr}».` });
  };
  const fechaLatina = (iso: string | null) => (iso ? iso.split("-").reverse().join("/") : null);
  if (qr.rnc_emisor !== RNC_ADECOMEX) comparar("rnc_emisor", digitos(cuenta.proveedor_rnc), qr.rnc_emisor);
  comparar("encf", limpiarNcf(cuenta.ncf_proveedor), qr.encf);
  comparar("fecha_emision", fechaLatina(cuenta.fecha_factura), fechaLatina(qr.fecha_emision));
  const total = cuenta.monto_total === null || cuenta.monto_total === "" ? null : Number(cuenta.monto_total);
  if (qr.monto_total !== null && total !== null && Number.isFinite(total) && !iguales(total, qr.monto_total)) {
    if ((cuenta.moneda ?? "DOP") === "DOP") avisos.push({ nivel: "alerta", codigo: "cuenta_total", texto: `Total: la cuenta dice «${dinero(total)}» y el QR «${dinero(qr.monto_total)}».` });
    else avisos.push({ nivel: "aviso", codigo: "cuenta_total_moneda", texto: `El QR declara un total de ${dinero(qr.monto_total)} en pesos y la cuenta está en ${cuenta.moneda} ${dinero(total)}; revisa la moneda.` });
  }
  if (qr.rnc_comprador && qr.rnc_comprador !== RNC_ADECOMEX) avisos.push({ nivel: "alerta", codigo: "comprador_distinto", texto: `La factura está emitida a otro comprador (RNC ${qr.rnc_comprador}). ADECOMEX es ${RNC_ADECOMEX}.` });
  if (!avisos.length) avisos.push({ nivel: "nota", codigo: "qr_coincide", texto: "El código QR coincide con los datos guardados de la cuenta." });
  return avisos;
}

/** Roles que pueden subir archivos al almacén de documentos (los mismos que exige el almacén). */
export const ROLES_ADJUNTAR_FACTURA = ["admin", "operaciones", "documentacion", "agente_aduanal"] as const;
export const puedeAdjuntarFactura = (roles: readonly string[] | null | undefined): boolean =>
  (roles ?? []).some((r) => (ROLES_ADJUNTAR_FACTURA as readonly string[]).includes(r));

/** Ruta del archivo de la factura dentro del almacén. Con `reemplazo` no pisa el archivo anterior. */
export function rutaFacturaCxp(cuentaId: string, nombreSeguro: string, reemplazo?: number | null): string {
  const limpio = nombreSeguro.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^\w.\-]+/g, "_").slice(-120);
  return `cuentas-por-pagar/${cuentaId}/${reemplazo ? `${reemplazo}-` : ""}${limpio}`;
}

const sumarDias = (iso: string, dias: number): string => {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + dias);
  return d.toISOString().slice(0, 10);
};

/** Avisos propios de la lectura (comprador, formato del comprobante, cuadre, moneda y vencimiento). */
export function avisosLectura(l: LecturaFactura): AvisoFactura[] {
  const a: AvisoFactura[] = [];
  if (l.emisor_era_adecomex) a.push({ nivel: "alerta", codigo: "emisor_adecomex", texto: "El RNC leído como proveedor es el de ADECOMEX; se dejó vacío. Revisa quién emite la factura." });
  if (l.comprador_rnc && l.comprador_rnc !== RNC_ADECOMEX) a.push({ nivel: "alerta", codigo: "comprador_distinto", texto: `La factura está emitida a otro comprador: ${l.comprador_nombre ?? "sin nombre"} (RNC ${l.comprador_rnc}). ADECOMEX es ${RNC_ADECOMEX}.` });
  else if (!l.comprador_rnc) a.push({ nivel: "aviso", codigo: "comprador_sin_leer", texto: "No se pudo leer el RNC del comprador: confirma que la factura está a nombre de ADECOMEX." });
  if (!l.ncf_proveedor) a.push({ nivel: "aviso", codigo: "ncf_sin_leer", texto: "No se leyó el comprobante fiscal (NCF o e-NCF)." });
  else if (!ncfValido(l.ncf_proveedor)) a.push({ nivel: "alerta", codigo: "ncf_formato", texto: `El comprobante «${l.ncf_proveedor}» no tiene un formato válido (E + 12 dígitos o B + 10 dígitos).` });
  if (l.monto_total === null) a.push({ nivel: "aviso", codigo: "total_sin_leer", texto: "No se leyó el total de la factura." });
  if (l.moneda === null) a.push({ nivel: "aviso", codigo: "moneda_sin_leer", texto: "No se pudo determinar la moneda del total; se deja la que tenga el formulario." });
  if (l.subtotal !== null && l.monto_total !== null) {
    const esperado = l.subtotal - (l.descuento ?? 0) + (l.itbis ?? 0);
    if (Math.abs(esperado - l.monto_total) > 0.05) a.push({ nivel: "aviso", codigo: "no_cuadra", texto: `Los importes no cuadran: subtotal ${dinero(l.subtotal)} − descuento ${dinero(l.descuento ?? 0)} + ITBIS ${dinero(l.itbis ?? 0)} = ${dinero(esperado)}, y el total dice ${dinero(l.monto_total)}.` });
  }
  if (l.equivalencias) a.push({ nivel: "nota", codigo: "equivalencias", texto: `La factura trae equivalencias informativas en otra moneda (${l.equivalencias}); no se usan.` });
  if (l.fecha_factura_impresa && !l.fecha_factura) a.push({ nivel: "aviso", codigo: "fecha_ilegible", texto: `La fecha de emisión impresa «${l.fecha_factura_impresa}» no se pudo interpretar como día/mes/año.` });
  if (l.fecha_vencimiento_impresa && !l.fecha_vencimiento) a.push({ nivel: "aviso", codigo: "vencimiento_ilegible", texto: `El vencimiento impreso «${l.fecha_vencimiento_impresa}» no se pudo interpretar como día/mes/año.` });
  if (!l.fecha_vencimiento_impresa) a.push({ nivel: "nota", codigo: "sin_vencimiento", texto: "La factura no trae fecha de vencimiento de pago." });
  if (l.fecha_vencimiento) {
    if (l.fecha_factura && l.fecha_vencimiento < l.fecha_factura) a.push({ nivel: "aviso", codigo: "vencimiento_anterior", texto: "El vencimiento de pago es anterior a la fecha de emisión." });
    if (l.vigencia_ncf && l.vigencia_ncf === l.fecha_vencimiento && !(l.fecha_factura && l.dias_credito !== null && sumarDias(l.fecha_factura, l.dias_credito) === l.fecha_vencimiento))
      a.push({ nivel: "aviso", codigo: "vencimiento_es_vigencia", texto: "El vencimiento de pago coincide con la vigencia del e-NCF: verifica que no sea la vigencia del comprobante." });
    else if (l.fecha_factura && l.dias_credito !== null && sumarDias(l.fecha_factura, l.dias_credito) !== l.fecha_vencimiento)
      a.push({ nivel: "aviso", codigo: "vencimiento_condiciones", texto: `El vencimiento impreso no coincide con las condiciones (${l.dias_credito} días desde la emisión).` });
  }
  return a;
}

export type CuentaExistente = {
  id: string; proveedor_nombre: string; proveedor_rnc: string | null; ncf_proveedor: string | null; numero_factura: string | null;
  fecha_factura: string | null; monto_total: number; moneda: string; estado: string; factura_archivo_sha256?: string | null;
};

/**
 * Cuentas ya registradas con el mismo comprobante y proveedor (o con el mismo archivo). Solo sirve para avisar:
 * nunca bloquea el guardado. Si una de las dos no tiene RNC, basta el comprobante.
 */
export function duplicadosFactura(
  d: { ncf: string | null | undefined; rnc: string | null | undefined; sha256?: string | null | undefined },
  existentes: CuentaExistente[], excluirId?: string | null,
): { porComprobante: CuentaExistente[]; porArchivo: CuentaExistente[] } {
  const ncf = limpiarNcf(d.ncf), rnc = digitos(d.rnc);
  const otros = existentes.filter((e) => e.id !== excluirId);
  const porComprobante = ncf ? otros.filter((e) => {
    if (limpiarNcf(e.ncf_proveedor) !== ncf) return false;
    const r = digitos(e.proveedor_rnc);
    return !rnc || !r || r === rnc;
  }) : [];
  const ids = new Set(porComprobante.map((e) => e.id));
  const porArchivo = d.sha256 ? otros.filter((e) => e.factura_archivo_sha256 === d.sha256 && !ids.has(e.id)) : [];
  return { porComprobante, porArchivo };
}

/** Nombre del proveedor más usado en cuentas anteriores con el mismo RNC (empate: el más reciente). */
export function nombresProveedorPorRnc(anteriores: { proveedor_nombre: string | null; created_at?: string | null }[], impreso: string | null): { sugerido: string | null; opciones: string[] } {
  const cuenta = new Map<string, { nombre: string; n: number; ultimo: string }>();
  for (const a of anteriores) {
    const nombre = texto(a.proveedor_nombre);
    if (!nombre) continue;
    const clave = nombre.toUpperCase();
    const previo = cuenta.get(clave);
    const fecha = a.created_at ?? "";
    if (previo) { previo.n += 1; if (fecha > previo.ultimo) { previo.ultimo = fecha; previo.nombre = nombre; } }
    else cuenta.set(clave, { nombre, n: 1, ultimo: fecha });
  }
  const orden = [...cuenta.values()].sort((x, y) => y.n - x.n || y.ultimo.localeCompare(x.ultimo));
  const opciones = orden.map((o) => o.nombre);
  if (impreso && !cuenta.has(impreso.toUpperCase())) opciones.push(impreso);
  return { sugerido: orden[0]?.nombre ?? impreso, opciones };
}

/** Texto para «Notas» de la cuenta: concepto y referencias impresas. */
export function notasDesdeLectura(l: LecturaFactura): string {
  const partes: string[] = [];
  if (l.concepto) partes.push(l.concepto);
  if (l.bls.length) partes.push(`BL: ${l.bls.join(", ")}`);
  if (l.contenedores.length) partes.push(`Contenedores (${l.contenedores.length}): ${l.contenedores.join(", ")}`);
  return partes.join(" · ");
}

export const INSTRUCCIONES_LECTURA_FACTURA =
  "Eres un asistente contable dominicano. Lee la factura de proveedor adjunta (ADECOMEX, RNC 130481301, es normalmente el comprador) y devuelve ÚNICAMENTE un objeto JSON con estas claves. " +
  "Usa null cuando el dato no aparezca impreso con claridad; nunca lo deduzcas ni lo calcules.\n" +
  "- emisor_nombre: empresa que EMITE la factura (encabezado o logo), nunca el comprador.\n" +
  "- emisor_rnc: RNC del emisor, solo dígitos.\n" +
  "- comprador_nombre y comprador_rnc (solo dígitos): cliente al que está emitida la factura.\n" +
  "- encf: comprobante fiscal (NCF o e-NCF). Tiene 13 posiciones si empieza con E y 11 si empieza con B. Si viene con ceros de relleno delante de la letra, devuelve desde la letra.\n" +
  "- numero_interno: número de factura propio del proveedor (p. ej. «Factura: 1474» o «Numero: SA_123»), distinto del comprobante fiscal. Nunca repitas aquí el comprobante.\n" +
  "- fecha_emision_literal: fecha de emisión EXACTAMENTE como está impresa, sin convertirla.\n" +
  "- fecha_vencimiento_pago_literal: fecha en que vence el PAGO, tal como está impresa (suele estar junto a condiciones, crédito o «Vence»).\n" +
  "- fecha_vigencia_encf_literal: vencimiento o vigencia de la secuencia del comprobante fiscal, tal como está impresa (suele estar justo debajo del e-NCF). No es el vencimiento del pago.\n" +
  "- condiciones_pago: texto de la forma o condiciones de pago; dias_credito: número de días de crédito si está impreso.\n" +
  "- moneda_factura: DOP, USD o EUR, la moneda en la que está expresado el TOTAL de la factura. Ignora por completo las equivalencias o conversiones informativas a otras monedas.\n" +
  "- subtotal, descuento, itbis, total: números sin símbolo, en la moneda de la factura. Si no hay línea de ITBIS impresa, itbis es null. El total nunca es una equivalencia en otra moneda.\n" +
  "- equivalencias_informativas: texto con la tasa y los montos equivalentes en otras monedas, si aparecen.\n" +
  "- concepto: descripción breve del servicio o producto facturado.\n" +
  "- lineas: lista de {descripcion, cantidad, precio_unitario, total}.\n" +
  "- contenedores: lista de números de contenedor impresos (4 letras + 7 dígitos).\n" +
  "- bls: lista de números de BL o conocimiento de embarque tal como están impresos.\n" +
  "- codigo_seguridad y fecha_firma_literal: código de seguridad y fecha de firma digital tal como están impresos.\n" +
  "No leas ni devuelvas el estado de la factura, sellos ni firmas manuscritas.";
