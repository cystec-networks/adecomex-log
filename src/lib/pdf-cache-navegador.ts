/** Cache of unchanged, fully downloaded PDFs. Never stores signed URLs. */
export const UMBRAL_CACHE_PDF_MS = 5_000;
const NOMBRE_CACHE = "adecomex-pdf-versiones-v1";
export const MAX_BYTES_CACHE = 150 * 1024 * 1024;
const MAX_ARCHIVOS_CACHE = 20;
let generacion = 0;
const generaciones = new WeakMap<object, number>();
let colaEscrituras = Promise.resolve();
let limpiezaPendiente = Promise.resolve();
export function puedeUsarCachePdf(usuario: string | null, restringido: boolean): boolean {
  return Boolean(usuario) && !restringido;
}
export async function limpiarCachePdf(): Promise<void> {
  generacion++;
  limpiezaPendiente = limpiezaPendiente.then(async () => {
    await colaEscrituras.catch(() => undefined);
    try { if (typeof window !== "undefined" && "caches" in window) await window.caches.delete(NOMBRE_CACHE); }
    catch { /* Browser restrictions must not interrupt sign-out. */ }
  });
  await limpiezaPendiente;
}
type AlmacenCache = Pick<Cache, "match" | "put" | "keys" | "delete">;
type VersionPdf = { version: string; bytes: number };

export function versionArchivoPdf(respuesta: Response): VersionPdf | null {
  const bytes = Number(respuesta.headers.get("content-length"));
  const etag = respuesta.headers.get("etag");
  const modificado = respuesta.headers.get("last-modified");
  // Size alone cannot distinguish an in-place replacement. No validator, no cache.
  if (!respuesta.ok || respuesta.status !== 200 || !Number.isSafeInteger(bytes) || bytes <= 0 || (!etag && !modificado)) return null;
  return { version: JSON.stringify([etag, modificado, bytes]), bytes };
}
export async function abrirCachePdf(): Promise<AlmacenCache | null> {
  try {
    if (typeof window === "undefined" || !("caches" in window)) return null;
    await limpiezaPendiente;
    const inicio = generacion;
    const almacen = await window.caches.open(NOMBRE_CACHE);
    if (inicio !== generacion) return null;
    generaciones.set(almacen, inicio);
    return almacen;
  }
  catch { return null; }
}
export async function claveCachePdf(usuario: string, url: string): Promise<string> {
  const archivo = new URL(url);
  const identidad = JSON.stringify([usuario, archivo.origin, archivo.pathname]);
  const hash = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(identidad));
  return `https://pdf-cache.invalid/${Array.from(new Uint8Array(hash), (b) => b.toString(16).padStart(2, "0")).join("")}`;
}
/** Call only AFTER a fresh, authorized HEAD succeeds for this file and user. */
export async function leerPdfCache(almacen: AlmacenCache | null, clave: string, actual: VersionPdf): Promise<Uint8Array | null> {
  if (!almacen || (generaciones.has(almacen) && generaciones.get(almacen) !== generacion)) return null;
  try {
    const guardado = await almacen.match(clave);
    if (!guardado) return null;
    if (guardado.headers.get("x-pdf-version") !== actual.version) {
      await almacen.delete(clave);
      return null;
    }
    const bytes = new Uint8Array(await guardado.arrayBuffer());
    if (generaciones.has(almacen) && generaciones.get(almacen) !== generacion) return null;
    if (bytes.byteLength === actual.bytes) return bytes;
    await almacen.delete(clave);
  } catch { /* Fall back to the original download. */ }
  return null;
}
export async function guardarPdfCache(
  almacen: AlmacenCache | null, clave: string, actual: VersionPdf,
  respuesta: Response, bytes: Uint8Array, duracionMs: number,
): Promise<void> {
  const inicio = generacion;
  const trabajo = colaEscrituras.then(() => {
    if (inicio !== generacion || (almacen && generaciones.has(almacen) && generaciones.get(almacen) !== generacion)) return;
    return guardarPdfCacheInterno(almacen, clave, actual, respuesta, bytes, duracionMs);
  });
  colaEscrituras = trabajo.catch(() => undefined);
  await colaEscrituras;
}
async function guardarPdfCacheInterno(
  almacen: AlmacenCache | null, clave: string, actual: VersionPdf,
  respuesta: Response, bytes: Uint8Array, duracionMs: number,
): Promise<void> {
  if (!almacen || duracionMs <= UMBRAL_CACHE_PDF_MS || bytes.byteLength > MAX_BYTES_CACHE || bytes.byteLength !== actual.bytes) return;
  if (versionArchivoPdf(respuesta)?.version !== actual.version) return;
  try {
    let total = bytes.byteLength;
    let cantidad = 1;
    const anteriores: Request[] = [];
    for (const entrada of await almacen.keys()) {
      if (entrada.url === clave) continue;
      const contenido = await almacen.match(entrada);
      total += Number(contenido?.headers.get("content-length")) || 0;
      cantidad++;
      anteriores.push(entrada);
    }
    for (const entrada of anteriores) {
      if (total <= MAX_BYTES_CACHE && cantidad <= MAX_ARCHIVOS_CACHE) break;
      const contenido = await almacen.match(entrada);
      total -= Number(contenido?.headers.get("content-length")) || 0;
      cantidad--;
      await almacen.delete(entrada);
    }
    // Copy: PDF.js transfers its input buffer to the worker.
    const copia = new Uint8Array(bytes.byteLength);
    copia.set(bytes);
    await almacen.delete(clave); // Reinsert to keep FIFO chronological even on replacement.
    await almacen.put(clave, new Response(copia.buffer, { headers: {
      "content-type": "application/pdf", "content-length": String(bytes.byteLength), "x-pdf-version": actual.version,
    } }));
  } catch { /* Cache is optional; original preview must remain usable. */ }
}
