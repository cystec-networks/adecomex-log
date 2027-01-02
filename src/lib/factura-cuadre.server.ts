// Importes de la factura comercial al cargarla: reglas fijas sobre el texto del PDF (sin IA) y,
// para lo que falte, las cifras de la lectura ya guardada. Solo completa campos vacíos.
import { importesFacturaDesdeLectura, importesParaCompletar, type ImportesFactura } from "./factura-cuadre";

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

/** Importes leídos para una fila nueva de «Factura comercial» (sin claves vacías). */
export async function importesFacturaNueva(datos: Record<string, unknown> | null | undefined, bytes?: Uint8Array | null): Promise<Partial<ImportesFactura>> {
  return importesParaCompletar({}, await leerImportesFactura(datos, bytes));
}

/** Completa en el documento solo los importes vacíos. Nunca falla la lectura principal. */
export async function completarImportesFactura(
  db: any,
  doc: { id: string } & Partial<Record<keyof ImportesFactura, unknown>>,
  datos: Record<string, unknown> | null | undefined,
  bytes?: Uint8Array | null,
): Promise<Partial<ImportesFactura>> {
  try {
    const cambios = importesParaCompletar(doc, await leerImportesFactura(datos, bytes));
    if (!Object.keys(cambios).length) return {};
    const { error } = await db.from("documentos").update(cambios).eq("id", doc.id);
    return error ? {} : cambios;
  } catch { return {}; }
}
