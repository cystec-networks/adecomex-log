// Importes de la factura comercial al cargarla: reglas fijas sobre el texto del PDF (sin IA) y,
// para lo que falte, las cifras de la lectura ya guardada. Solo completa campos vacíos.
import { importesFacturaDesdeLectura, importesParaCompletar, type ImportesFactura } from "./factura-cuadre";
import { datosFacturaDesdeLectura, datosFacturaParaCompletar, datosFacturaSinLeer, numeroFacturaDifiere, ETIQUETA_DATO_FACTURA, type CampoDatoFactura, type DatosFactura } from "./factura-datos";
import { ETIQUETA_IMPORTE } from "./factura-cuadre";

/** Texto por renglones del PDF; null si es escaneado o no es PDF (no es un error). */
async function textoFactura(bytes: Uint8Array | null | undefined): Promise<string | null> {
  if (!bytes?.length || !(bytes[0] === 0x25 && bytes[1] === 0x50 && bytes[2] === 0x44 && bytes[3] === 0x46)) return null;
  try {
    const { textoPdfRenglones } = await import("./pdf-texto.server");
    return await textoPdfRenglones(bytes);
  } catch { return null; }
}

export async function leerImportesFactura(datos: Record<string, unknown> | null | undefined, bytes?: Uint8Array | null): Promise<ImportesFactura> {
  return importesFacturaDesdeLectura(datos, await textoFactura(bytes));
}

/**
 * Importes y datos propios (N.º, emisor, fecha, orden de compra, moneda) leídos para una fila nueva
 * de «Factura comercial», sin claves vacías. Reglas sobre el texto primero; la lectura solo respalda.
 */
export async function importesFacturaNueva(datos: Record<string, unknown> | null | undefined, bytes?: Uint8Array | null): Promise<Partial<ImportesFactura & DatosFactura>> {
  const texto = await textoFactura(bytes);
  return { ...datosFacturaParaCompletar({}, datosFacturaDesdeLectura(datos, texto).datos), ...importesParaCompletar({}, importesFacturaDesdeLectura(datos, texto)) };
}

export type ResultadoLecturaFactura = {
  /** Nombres de los datos que se completaron en el documento. */
  completados: string[];
  /** Nombres de los datos que siguen vacíos tras la lectura. */
  sinLeer: string[];
  /** Nombres de los datos que salieron del respaldo con IA (las reglas no los lograron). */
  conIa: string[];
  /** Aviso cuando el N.º guardado a mano no coincide con el impreso (ignorando ceros a la izquierda). */
  numeroDistinto: string | null;
};
const SIN_RESULTADO: ResultadoLecturaFactura = { completados: [], sinLeer: [], conIa: [], numeroDistinto: null };

/**
 * «Leer ahora» de una factura comercial: completa en el documento solo los datos e importes vacíos
 * (nunca el Expediente). Nunca falla la lectura principal.
 */
export async function completarDatosFactura(
  db: any,
  doc: { id: string } & Partial<Record<CampoDatoFactura | keyof ImportesFactura, unknown>>,
  datos: Record<string, unknown> | null | undefined,
  bytes?: Uint8Array | null,
): Promise<ResultadoLecturaFactura> {
  try {
    const texto = await textoFactura(bytes);
    const leido = datosFacturaDesdeLectura(datos, texto);
    const propios = datosFacturaParaCompletar(doc, leido.datos);
    const importes = importesParaCompletar(doc, importesFacturaDesdeLectura(datos, texto));
    const cambios = { ...propios, ...importes };
    if (Object.keys(cambios).length) {
      const { error } = await db.from("documentos").update(cambios).eq("id", doc.id);
      if (error) return { ...SIN_RESULTADO, sinLeer: datosFacturaSinLeer(doc) };
    }
    const etiqueta = (c: string) => ETIQUETA_DATO_FACTURA[c as CampoDatoFactura] ?? ETIQUETA_IMPORTE[c as keyof typeof ETIQUETA_IMPORTE] ?? c;
    return {
      completados: Object.keys(cambios).map(etiqueta),
      sinLeer: datosFacturaSinLeer({ ...doc, ...cambios }),
      conIa: leido.conIa.filter((c) => c in propios).map(etiqueta),
      numeroDistinto: numeroFacturaDifiere(doc.referencia, leido.datos.referencia)
        ? `N.º de factura: el documento tiene «${String(doc.referencia)}» y el PDF dice «${leido.datos.referencia}».` : null,
    };
  } catch { return SIN_RESULTADO; }
}
