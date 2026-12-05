/** Presentation-only policies shared by saved and in-memory document previews. */
export const ESPERA_VISTA_PREVIA_MS = 10_000;
export const VIGENCIA_VISTA_PREVIA_S = 3600;
export type TipoVistaPrevia = "pdf" | "image" | "other";
export function accionesVistaPrevia(tipo: TipoVistaPrevia, restringido: boolean) {
  return { abrir: !restringido && tipo !== "other", descargar: !restringido };
}
export function motorInicialVistaPrevia(generado: boolean, bytesDirectos = false) { return generado && !bytesDirectos ? "nativo" : "pdfjs"; }
export function estrategiaReintentoVistaPrevia(generado: boolean) { return generado ? "paginas" as const : "archivo-completo" as const; }
export function mensajeErrorPdf(error: unknown): string {
  const detalle = error instanceof Error ? error.message : String(error);
  if (/password/i.test(detalle)) return "El PDF está protegido con contraseña.";
  if (/Invalid PDF|invalid pdf/i.test(detalle)) return "El archivo no tiene una estructura PDF válida.";
  if (/AbortError|aborted/i.test(detalle)) return "La lectura del PDF fue cancelada antes de terminar.";
  if (/Failed to fetch|NetworkError|network/i.test(detalle)) return `No se pudo leer el PDF por un problema de conexión. ${detalle}`;
  return `PDF.js no pudo abrir el documento: ${detalle || "error desconocido"}`;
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
/** Both whole-file and Range reads renew expired signed URLs once. */
export async function pedirArchivoVistaPrevia(obtenerUrl: (renovar: boolean) => Promise<string>, opciones: RequestInit = {}, pedir: typeof fetch = fetch): Promise<Response> {
  for (const renovar of [false, true]) {
    const respuesta = await pedir(await obtenerUrl(renovar), opciones);
    if (respuesta.ok) return respuesta;
    if (![400, 401, 403].includes(respuesta.status)) throw new Error(`No se pudo leer el archivo (HTTP ${respuesta.status}).`);
  }
  throw new Error("No se pudo renovar el enlace del documento.");
}
