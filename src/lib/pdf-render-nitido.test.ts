import { describe, expect, it } from "vitest";
import { dimensionesLienzoPdf, LIMITES_LIENZO_PDF } from "./pdf-render-nitido";

describe("Dibujo PDF al tamaño mostrado", () => {
  it.each([1, 1.25, 2])("multiplica por la densidad %s", (dpr) => {
    const dibujo = dimensionesLienzoPdf(800, 1000, dpr);
    expect(dibujo.ancho).toBe(800 * dpr);
    expect(dibujo.alto).toBe(1000 * dpr);
  });
  it("duplica el dibujo al pasar de 100 % a 200 %, no solo el tamaño CSS", () => {
    expect(dimensionesLienzoPdf(1600, 2000, 1.25).ancho).toBe(2 * dimensionesLienzoPdf(800, 1000, 1.25).ancho);
  });
  it("acota los dibujos grandes sin superar el área ni la dimensión", () => {
    const d = dimensionesLienzoPdf(12000, 20000, 3);
    expect(d.ancho * d.alto).toBeLessThanOrEqual(LIMITES_LIENZO_PDF.maxCanvasPixels);
    expect(Math.max(d.ancho, d.alto)).toBeLessThanOrEqual(LIMITES_LIENZO_PDF.maxCanvasDim);
    expect(d.densidad).toBeLessThan(3);
  });
});
