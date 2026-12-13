/**
 * ÚNICA entrada a PDF.js en el navegador (visor, visor simplificado, lectura de QR y comprobación de
 * texto al optimizar). API y worker salen del mismo paquete `pdfjs-dist`, servidos por la propia
 * aplicación. No importar `pdfjs-dist` ni `unpdf` desde otro módulo del navegador: `unpdf` trae su
 * propia copia de PDF.js de otra versión y la deja como lector global (ver `pdfjs-version.test.ts`).
 * Solo navegador: cargar con `import()` desde módulos que también corren en el servidor.
 */
import * as pdfjs from "pdfjs-dist/legacy/build/pdf.mjs";
import workerUrl from "pdfjs-dist/legacy/build/pdf.worker.min.mjs?url";
import { retirarLectorAjeno } from "./pdfjs-version";

export { pdfjs, workerUrl };
export const VERSION_PDFJS: string = pdfjs.version;

/** Llamar justo antes de cada `getDocument`: worker propio y ningún lector ajeno. */
export function prepararPdfjs(): typeof pdfjs {
  if (retirarLectorAjeno()) console.warn("[pdfjs] se retiró un lector de PDF ajeno antes de abrir el documento");
  pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;
  return pdfjs;
}

/** Recursos auxiliares (wasm, fuentes, mapas) servidos por la propia aplicación. */
export function recursosPdfjs() {
  const base = `${window.location.origin}/pdfjs`;
  return {
    isEvalSupported: false,
    wasmUrl: `${base}/wasm/`,
    standardFontDataUrl: `${base}/standard_fonts/`,
    cMapUrl: `${base}/cmaps/`,
    cMapPacked: true,
    iccUrl: `${base}/iccs/`,
  };
}

export type ModuloVisorPdfjs = typeof import("pdfjs-dist/legacy/web/pdf_viewer.mjs");
export function cargarVisorPdfjs(): Promise<ModuloVisorPdfjs> {
  prepararPdfjs();
  (globalThis as unknown as { pdfjsLib: typeof pdfjs }).pdfjsLib = pdfjs;
  return import("pdfjs-dist/legacy/web/pdf_viewer.mjs");
}

/** Texto de cada página, para comparar un PDF con su versión optimizada. */
export async function textoPorPaginaPdf(bytes: Uint8Array): Promise<string[]> {
  prepararPdfjs();
  const tarea = pdfjs.getDocument({ ...recursosPdfjs(), data: bytes });
  try {
    const pdf = await tarea.promise;
    const paginas: string[] = [];
    for (let n = 1; n <= pdf.numPages; n++) {
      const pagina = await pdf.getPage(n);
      const contenido = await pagina.getTextContent();
      paginas.push(contenido.items.map((item) => ("str" in item ? item.str + (item.hasEOL ? "\n" : "") : "")).join(""));
      pagina.cleanup();
    }
    return paginas;
  } finally { await tarea.destroy(); }
}
