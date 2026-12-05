import { describe, expect, it } from "vitest";
import { descargarDocumentoPaquete, mapearDescargasLimitadas } from "./paquete-descarga";

describe("descargas de paquetes", () => {
  it("renueva el enlace y reintenta exactamente una vez por documento", async () => {
    let firmas = 0;
    const urls: string[] = [];
    const bytes = await descargarDocumentoPaquete("BL original.pdf", async () => `https://example.test/${++firmas}`, async (input) => {
      urls.push(String(input));
      return firmas === 1 ? new Response(null, { status: 403 }) : new Response(new Uint8Array([1, 2]));
    });
    expect(urls).toEqual(["https://example.test/1", "https://example.test/2"]);
    expect(Array.from(bytes)).toEqual([1, 2]);
  });
  it.each([[404, "archivo no encontrado"], [403, "enlace vencido"]])("identifica documento y causa HTTP %s", async (status, causa) => {
    await expect(descargarDocumentoPaquete("Factura original.pdf", async () => "https://example.test/a", async () => new Response(null, { status }))).rejects.toThrow(`Factura original.pdf: ${causa}`);
  });
  it("identifica red y no reintenta más de una vez", async () => {
    let intentos = 0;
    await expect(descargarDocumentoPaquete("DUA.pdf", async () => "https://example.test/a", async () => { intentos++; throw new TypeError("Failed to fetch"); })).rejects.toThrow("DUA.pdf: problema de conexión a la red");
    expect(intentos).toBe(2);
  });
  it("limita la espera incluso si la firma no responde", async () => {
    await expect(descargarDocumentoPaquete("Oficio.pdf", () => new Promise(() => {}), fetch, 5)).rejects.toThrow("Oficio.pdf: se agotó el tiempo de espera");
  });
  it("descarga con un máximo de dos tareas y conserva el orden", async () => {
    let activas = 0; let maximo = 0;
    const resultado = await mapearDescargasLimitadas([1, 2, 3, 4], async (n) => {
      activas++; maximo = Math.max(maximo, activas);
      await new Promise((resolve) => setTimeout(resolve, 5));
      activas--; return n * 2;
    });
    expect(maximo).toBe(2);
    expect(resultado).toEqual([2, 4, 6, 8]);
  });
});