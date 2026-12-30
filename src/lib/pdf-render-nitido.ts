/** 64 MiB RGBA como máximo por página; evita escalar un respaldo reducido. */
export const LIMITES_LIENZO_PDF = { maxCanvasPixels: 16 * 1024 * 1024, maxCanvasDim: 8192 } as const;

/** Tamaño visible × densidad, acotado por área y dimensión. Sin acceso al navegador. */
export function dimensionesLienzoPdf(ancho: number, alto: number, densidadPantalla: number) {
  const densidad = Math.min(
    Math.max(1, densidadPantalla || 1),
    Math.sqrt(LIMITES_LIENZO_PDF.maxCanvasPixels / (ancho * alto)),
    LIMITES_LIENZO_PDF.maxCanvasDim / Math.max(ancho, alto),
  );
  return { ancho: Math.floor(ancho * densidad), alto: Math.floor(alto * densidad), densidad };
}
