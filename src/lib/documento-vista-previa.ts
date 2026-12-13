/** Presentation-only policies shared by saved and in-memory document previews. */
import { esDiscrepanciaVersionPdf, mensajeDiscrepanciaPdf } from "./pdfjs-version";
export const ESPERA_VISTA_PREVIA_MS = 10_000;
export const VIGENCIA_VISTA_PREVIA_S = 3600;
export const UMBRAL_DESCARGA_COMPLETA_PDF = 25 * 1024 * 1024;
export type TipoVistaPrevia = "pdf" | "image" | "other";
export type FaseVisorPdf = "enlace" | "descarga" | "lectura" | "pintado";
export type EstrategiaPdf = "completo" | "partes";

export function accionesVistaPrevia(tipo: TipoVistaPrevia, restringido: boolean) {
  return { abrir: !restringido && tipo !== "other", descargar: !restringido };
}
export function motorInicialVistaPrevia(generado: boolean, bytesDirectos = false) { return generado && !bytesDirectos ? "nativo" : "pdfjs"; }
export function estrategiaReintentoVistaPrevia(generado: boolean) { return generado ? "paginas" as const : "archivo-completo" as const; }
export function siguienteEstrategiaGuardado(actual: EstrategiaPdf | null): EstrategiaPdf {
  return actual === "partes" ? "completo" : actual === "completo" ? "partes" : "completo";
}

export function mensajeErrorPdf(error: unknown, fase?: FaseVisorPdf): string {
  const detalle = error instanceof Error ? error.message : String(error);
  let base: string;
  if (/^Enlace firmado:|^Descarga:|^Lectura del PDF:|^Pintado del PDF:/i.test(detalle)) base = detalle;
  else if (esDiscrepanciaVersionPdf(detalle)) base = mensajeDiscrepanciaPdf(detalle);
  else if (/password/i.test(detalle)) base = "El PDF está protegido con contraseña.";
  else if (/Invalid PDF|invalid pdf/i.test(detalle)) base = "El archivo no tiene una estructura PDF válida.";
  else if (/AbortError|aborted/i.test(detalle)) base = "La lectura del PDF fue cancelada antes de terminar.";
  else if (/Failed to fetch|NetworkError|network/i.test(detalle)) base = `No se pudo leer el PDF por un problema de conexión. ${detalle}`;
  else base = `PDF.js no pudo abrir el documento: ${detalle || "error desconocido"}`;
  if (!fase || /^Enlace firmado:|^Descarga:|^Lectura del PDF:|^Pintado del PDF:/i.test(base)) return base;
  const prefijo = fase === "enlace" ? "Enlace firmado" : fase === "descarga" ? "Descarga" : fase === "lectura" ? "Lectura del PDF" : "Pintado del PDF";
  return `${prefijo}: ${base}`;
}

export function tipoVistaPrevia(nombre: string): TipoVistaPrevia {
  const ext = nombre.split(/[?#]/)[0]?.split(".").pop()?.toLowerCase();
  if (ext === "pdf") return "pdf";
  return ["jpg", "jpeg", "png", "webp", "gif", "bmp", "avif"].includes(ext ?? "") ? "image" : "other";
}
export function nombreOriginalVistaPrevia(ruta: string): string {
  let nombre = ruta.split("/").pop()?.split("?")[0] ?? "Documento";
  try { nombre = decodeURIComponent(nombre); } catch { /* retain readable input */ }
  return nombre.replace(/^\d{10,}[-_]/, "").replace(/^[0-9a-f]{8}-[0-9a-f-]{27,}[-_]/i, "");
}
export function crearEnlaceVistaPrevia(firmar: () => Promise<string>, ahora = Date.now) {
  let cache: { url: string; vence: number } | null = null;
  let pendiente: Promise<string> | null = null;
  return async (renovar = false): Promise<string> => {
    if (!renovar && cache && cache.vence - 60_000 > ahora()) return cache.url;
    if (pendiente) return pendiente;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const limite = new Promise<never>((_, rechazar) => { timer = setTimeout(() => rechazar(new Error("No se pudo obtener el enlace en 10 segundos.")), ESPERA_VISTA_PREVIA_MS); });
    pendiente = Promise.race([firmar(), limite]).then((url) => {
      cache = { url, vence: ahora() + VIGENCIA_VISTA_PREVIA_S * 1000 };
      return url;
    }).finally(() => { if (timer !== undefined) clearTimeout(timer); pendiente = null; });
    return pendiente;
  };
}

export type EventosPedidoArchivo = { alCambiarFase?: (fase: "enlace" | "descarga") => void };

/** Both whole-file and Range reads renew expired signed URLs once and identify the failed phase. */
export async function pedirArchivoVistaPrevia(
  obtenerUrl: (renovar: boolean) => Promise<string>,
  opciones: RequestInit = {},
  pedir: typeof fetch = fetch,
  eventos: EventosPedidoArchivo = {},
): Promise<Response> {
  for (const renovar of [false, true]) {
    eventos.alCambiarFase?.("enlace");
    let url: string;
    try { url = await obtenerUrl(renovar); }
    catch (error) { throw new Error(`Enlace firmado: ${error instanceof Error ? error.message : "no se pudo obtener"}`); }
    eventos.alCambiarFase?.("descarga");
    let respuesta: Response;
    try { respuesta = await pedir(url, opciones); }
    catch (error) { throw new Error(`Descarga: ${error instanceof Error ? error.message : "problema de conexión"}`); }
    if (respuesta.ok) return respuesta;
    if (respuesta.status === 404) throw new Error("Descarga: archivo no encontrado (HTTP 404).");
    if (![400, 401, 403].includes(respuesta.status)) throw new Error(`Descarga: el archivo respondió HTTP ${respuesta.status}.`);
  }
  throw new Error("Descarga: el enlace fue rechazado después de renovarlo (HTTP 400/401/403).");
}

/** Lee el archivo completo conservando cada byte y publica progreso real de descarga. */
export async function leerCuerpoCompleto(
  respuesta: Response,
  alProgresar?: (descargados: number, total: number) => void,
): Promise<Uint8Array> {
  const total = Number(respuesta.headers.get("content-length")) || 0;
  if (!respuesta.body) {
    const data = new Uint8Array(await respuesta.arrayBuffer());
    alProgresar?.(data.byteLength, total || data.byteLength);
    return data;
  }
  alProgresar?.(0, total);
  const reader = respuesta.body.getReader();
  const partes: Uint8Array[] = [];
  let recibidos = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    if (!value?.byteLength) continue;
    partes.push(value);
    recibidos += value.byteLength;
    alProgresar?.(recibidos, total);
  }
  const data = new Uint8Array(recibidos);
  let offset = 0;
  for (const parte of partes) { data.set(parte, offset); offset += parte.byteLength; }
  alProgresar?.(recibidos, total || recibidos);
  return data;
}

/** Los rangos exigen 206 y la longitud exacta; Content-Range se valida cuando CORS lo expone. */
export function respuestaRangoValida(respuesta: Response, desde: number, hastaExclusivo: number, bytesLeidos?: number): boolean {
  if (respuesta.status !== 206) return false;
  const esperado = hastaExclusivo - desde;
  const largo = Number(respuesta.headers.get("content-length")) || 0;
  if (largo !== esperado || (bytesLeidos !== undefined && bytesLeidos !== esperado)) return false;
  const cabecera = respuesta.headers.get("content-range") ?? "";
  if (!cabecera) return true; // Storage responde 206 correcto, pero CORS no expone este encabezado.
  const m = /^bytes\s+(\d+)-(\d+)\/(\d+|\*)$/i.exec(cabecera.trim());
  if (!m) return false;
  const inicio = Number(m[1]);
  const fin = Number(m[2]);
  return inicio === desde && fin === hastaExclusivo - 1;
}
