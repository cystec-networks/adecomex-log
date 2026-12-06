import { describe, expect, it } from "vitest";
import { claveCachePdf, guardarPdfCache, leerPdfCache, UMBRAL_CACHE_PDF_MS, versionArchivoPdf } from "./pdf-cache-navegador";

function almacenMemoria() {
  const filas = new Map<string, Response>();
  const url = (r: RequestInfo | URL) => typeof r === "string" ? r : r instanceof URL ? r.href : r.url;
  return {
    match: async (r: RequestInfo | URL) => filas.get(url(r))?.clone(),
    put: async (r: RequestInfo | URL, respuesta: Response) => { filas.set(url(r), respuesta.clone()); },
    keys: async () => [...filas.keys()].map((u) => new Request(u)),
    delete: async (r: RequestInfo | URL) => filas.delete(url(r)),
  };
}
const pdf = new Uint8Array([37, 80, 68, 70, 45]);
function respuesta(etag = '"v1"', bytes = 5) {
  return new Response(pdf, { headers: { "content-length": String(bytes), etag } });
}
function version(r = respuesta()) {
  const v = versionArchivoPdf(r);
  if (!v) throw new Error("Missing fixture version");
  return v;
}
describe("slow saved PDF browser cache", () => {
  it("caches only downloads longer than the requested five seconds", async () => {
    expect(UMBRAL_CACHE_PDF_MS).toBe(5_000);
    const cache = almacenMemoria();
    await guardarPdfCache(cache, "https://cache.test/pdf", version(), respuesta(), pdf, 5_000);
    expect(await leerPdfCache(cache, "https://cache.test/pdf", version())).toBeNull();
    await guardarPdfCache(cache, "https://cache.test/pdf", version(), respuesta(), pdf, 5_001);
    expect(await leerPdfCache(cache, "https://cache.test/pdf", version())).toEqual(pdf);
  });
  it("reuses unchanged bytes independently of renewed signed tokens", async () => {
    const a = await claveCachePdf("user-a", "https://storage.test/file.pdf?token=old");
    const b = await claveCachePdf("user-a", "https://storage.test/file.pdf?token=new");
    expect(a).toBe(b);
    const cache = almacenMemoria();
    await guardarPdfCache(cache, a, version(), respuesta(), pdf, 6_000);
    expect(await leerPdfCache(cache, b, version())).toEqual(pdf);
  });
  it("invalidates an in-place replacement even with identical size", async () => {
    const cache = almacenMemoria();
    const key = "https://cache.test/pdf";
    await guardarPdfCache(cache, key, version(), respuesta(), pdf, 6_000);
    expect(await leerPdfCache(cache, key, version(respuesta('"v2"')))).toBeNull();
    expect(await cache.keys()).toHaveLength(0);
  });
  it("separates replacement paths and users", async () => {
    const old = await claveCachePdf("a", "https://storage.test/old.pdf");
    expect(await claveCachePdf("a", "https://storage.test/new.pdf")).not.toBe(old);
    expect(await claveCachePdf("b", "https://storage.test/old.pdf")).not.toBe(old);
  });
  it("does not rely on size alone or failed metadata", () => {
    expect(versionArchivoPdf(new Response(null, { headers: { "content-length": "5" } }))).toBeNull();
    expect(versionArchivoPdf(new Response(null, { status: 403, headers: { etag: '"v1"', "content-length": "5" } }))).toBeNull();
  });
  it("never caches partial bytes or a version changed mid-download", async () => {
    const cache = almacenMemoria();
    const key = "https://cache.test/pdf";
    await guardarPdfCache(cache, key, version(), respuesta(), pdf.slice(0, 3), 6_000);
    await guardarPdfCache(cache, key, version(), respuesta('"v2"'), pdf, 6_000);
    expect(await cache.keys()).toHaveLength(0);
  });
  it("retains bytes independently of the worker's transferred input buffer", async () => {
    const cache = almacenMemoria();
    const input = pdf.slice();
    const key = "https://cache.test/pdf";
    await guardarPdfCache(cache, key, version(), respuesta(), input, 6_000);
    input.fill(0);
    expect(await leerPdfCache(cache, key, version())).toEqual(pdf);
  });
  it("cache quota failures do not prevent the original preview", async () => {
    const cache = almacenMemoria();
    cache.put = async () => { throw new Error("quota"); };
    await expect(guardarPdfCache(cache, "https://cache.test/pdf", version(), respuesta(), pdf, 6_000)).resolves.toBeUndefined();
    expect(await leerPdfCache(cache, "https://cache.test/pdf", version())).toBeNull();
  });
});
