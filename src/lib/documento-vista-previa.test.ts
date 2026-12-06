import { describe, expect, it, vi } from "vitest";
import { accionesVistaPrevia, crearEnlaceVistaPrevia, ESPERA_VISTA_PREVIA_MS, estrategiaReintentoVistaPrevia, leerCuerpoCompleto, mensajeErrorPdf, motorInicialVistaPrevia, pedirArchivoVistaPrevia, respuestaRangoValida, siguienteEstrategiaGuardado, tipoVistaPrevia, UMBRAL_DESCARGA_COMPLETA_PDF, VIGENCIA_VISTA_PREVIA_S } from "./documento-vista-previa";

describe("preview policies", () => {
  it("saved PDFs and byte-backed generated PDFs start directly in PDF.js", () => {
    expect(motorInicialVistaPrevia(false)).toBe("pdfjs");
    expect(motorInicialVistaPrevia(true, true)).toBe("pdfjs");
    expect(motorInicialVistaPrevia(true)).toBe("nativo");
  });
  it("retry changes strategy instead of repeating the same renderer", () => {
    expect(estrategiaReintentoVistaPrevia(false)).toBe("archivo-completo");
    expect(estrategiaReintentoVistaPrevia(true)).toBe("paginas");
  });
  it("keeps concrete PDF failure causes visible", () => {
    expect(mensajeErrorPdf(new Error("Invalid PDF structure"))).toContain("estructura PDF");
    expect(mensajeErrorPdf(new Error("HTTP 403"))).toContain("HTTP 403");
    expect(mensajeErrorPdf(new Error("PasswordException"))).toContain("contraseña");
  });
  it("read-only portals never expose open or download actions", () => {
    expect(accionesVistaPrevia("pdf", true)).toEqual({ abrir: false, descargar: false });
    expect(accionesVistaPrevia("image", true)).toEqual({ abrir: false, descargar: false });
  });
  it("Word/Excel only offer download", () => {
    expect(accionesVistaPrevia("other", false)).toEqual({ abrir: false, descargar: true });
  });
  it("a stalled signing request times out and can be retried", async () => {
    vi.useFakeTimers();
    try {
      let llamadas = 0;
      const obtener = crearEnlaceVistaPrevia(() => ++llamadas === 1 ? new Promise<string>(() => {}) : Promise.resolve("nuevo"));
      const rechazo = expect(obtener(false)).rejects.toThrow("10 segundos");
      await vi.advanceTimersByTimeAsync(10_000); await rechazo;
      expect(await obtener(true)).toBe("nuevo");
    } finally { vi.useRealTimers(); }
  });
  it("caps the post-download read/paint wait at 10 seconds and downloads up to 25 MB whole", () => {
    expect(ESPERA_VISTA_PREVIA_MS).toBe(10_000);
    expect(UMBRAL_DESCARGA_COMPLETA_PDF).toBe(25 * 1024 * 1024);
  });
  it("retry alternates whole-file and Range strategies", () => {
    expect(siguienteEstrategiaGuardado("partes")).toBe("completo");
    expect(siguienteEstrategiaGuardado("completo")).toBe("partes");
  });
  it("accepts only exact HTTP 206 ranges", () => {
    const rango = new Response(new Uint8Array(4), { status: 206, headers: { "Content-Range": "bytes 0-3/100", "Content-Length": "4" } });
    expect(respuestaRangoValida(rango, 0, 4, 4)).toBe(true);
    expect(respuestaRangoValida(rango, 1, 4, 3)).toBe(false);
    const sinContentRange = new Response(new Uint8Array(4), { status: 206, headers: { "Content-Length": "4" } });
    expect(respuestaRangoValida(sinContentRange, 0, 4, 4)).toBe(true);
    expect(respuestaRangoValida(sinContentRange, 0, 4, 3)).toBe(false);
    expect(respuestaRangoValida(new Response(new Uint8Array(100), { status: 200 }), 0, 4)).toBe(false);
  });
  it("reads every byte and reports concrete download progress", async () => {
    const originales = new Uint8Array([1, 2, 3, 4, 5]);
    const respuesta = new Response(originales, { headers: { "Content-Length": "5" } });
    const progreso: [number, number][] = [];
    const leidos = await leerCuerpoCompleto(respuesta, (actual, total) => progreso.push([actual, total]));
    expect([...leidos]).toEqual([...originales]);
    expect(progreso.at(-1)).toEqual([5, 5]);
  });
  it("uses one-hour links, signs lazily, renews before expiry and shares simultaneous requests", async () => {
    let reloj = 0; let llamadas = 0;
    const obtener = crearEnlaceVistaPrevia(async () => `url-${++llamadas}`, () => reloj);
    expect(llamadas).toBe(0);
    expect(await Promise.all([obtener(false), obtener(false)])).toEqual(["url-1", "url-1"]);
    expect(VIGENCIA_VISTA_PREVIA_S).toBe(3600);
    reloj = 59 * 60_000;
    expect(await obtener(false)).toBe("url-2");
    expect(await obtener(true)).toBe("url-3");
  });
  it("renews an expired link during a Range read without changing the requested bytes", async () => {
    const renovaciones: boolean[] = []; const rangos: string[] = [];
    const pedir = (async (_url, opciones) => {
      rangos.push(new Headers(opciones?.headers).get("Range") ?? "");
      return new Response("pdf", { status: rangos.length === 1 ? 403 : 206 });
    }) as typeof fetch;
    const respuesta = await pedirArchivoVistaPrevia(async (r) => { renovaciones.push(r); return "signed"; }, { headers: { Range: "bytes=256-511" } }, pedir);
    expect(respuesta.status).toBe(206);
    expect(renovaciones).toEqual([false, true]); expect(rangos).toEqual(["bytes=256-511", "bytes=256-511"]);
  });
  it("renews whole-file reads too and never retries missing files as expired links", async () => {
    let llamadas = 0;
    const pedir = (async () => new Response(null, { status: ++llamadas === 1 ? 401 : 200 })) as typeof fetch;
    expect((await pedirArchivoVistaPrevia(async () => "signed", {}, pedir)).status).toBe(200);
    await expect(pedirArchivoVistaPrevia(async () => "missing", {}, (async () => new Response(null, { status: 404 })) as typeof fetch)).rejects.toThrow("404");
  });
  it("renders JPG/PNG directly and never sends Word or Excel to a PDF renderer", () => {
    expect(tipoVistaPrevia("foto.JPG")).toBe("image"); expect(tipoVistaPrevia("foto.png")).toBe("image");
    for (const ext of ["doc", "docx", "xls", "xlsx"]) expect(tipoVistaPrevia(`archivo.${ext}`)).toBe("other");
    expect(tipoVistaPrevia("archivo.PDF?token=abc")).toBe("pdf");
  });
});
