/**
 * Reglas puras sobre la versión de PDF.js. El navegador usa UNA sola copia (`pdfjs-navegador`),
 * con su worker de la misma versión; esto detecta y evita que se mezcle con otra copia.
 */
const PATRON_ORIGINAL = /API version "([^"]+)" does not match the Worker version "([^"]+)"/i;
const MARCA_TRADUCIDA = "visor de PDF y su lector son de versiones distintas";

/** Versiones (visor, lector) cuando el error es la discrepancia de versiones de PDF.js. */
export function versionesDiscrepantesPdf(error: unknown): { visor: string; lector: string } | null {
  const texto = error instanceof Error ? error.message : String(error ?? "");
  const m = PATRON_ORIGINAL.exec(texto);
  return m?.[1] && m[2] ? { visor: m[1], lector: m[2] } : null;
}

/** Reconoce tanto el mensaje original de PDF.js como el ya traducido por `mensajeDiscrepanciaPdf`. */
export function esDiscrepanciaVersionPdf(error: unknown): boolean {
  const texto = error instanceof Error ? error.message : String(error ?? "");
  return PATRON_ORIGINAL.test(texto) || texto.includes(MARCA_TRADUCIDA);
}

/** Texto para el usuario cuando la recarga automática ya se intentó y no bastó. */
export function mensajeDiscrepanciaPdf(error: unknown): string {
  const texto = error instanceof Error ? error.message : String(error ?? "");
  const yaTraducido = texto.indexOf(`El ${MARCA_TRADUCIDA}`);
  if (yaTraducido >= 0) return texto.slice(yaTraducido); // conserva las versiones ya indicadas
  const v = versionesDiscrepantesPdf(error);
  return `El ${MARCA_TRADUCIDA}${v ? ` (${v.visor} y ${v.lector})` : ""}. Recarga la aplicación (F5) y vuelve a abrir el documento.`;
}

/**
 * Otra librería puede dejar en `globalThis.pdfjsWorker` un lector de PDF de otra versión; PDF.js lo
 * usaría en lugar de su propio worker. Se retira antes de abrir cada documento. Devuelve si había uno.
 */
export function retirarLectorAjeno(ambito: Record<string, unknown> = globalThis as unknown as Record<string, unknown>): boolean {
  if (ambito["pdfjsWorker"] === undefined) return false;
  try { delete ambito["pdfjsWorker"]; } catch { ambito["pdfjsWorker"] = undefined; }
  return true;
}
