import { describe, expect, it } from "vitest";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { PDFDocument } from "pdf-lib";
import { esDiscrepanciaVersionPdf, mensajeDiscrepanciaPdf, retirarLectorAjeno, versionesDiscrepantesPdf } from "./pdfjs-version";
import { mensajeErrorPdf } from "./documento-vista-previa";

const RAIZ = process.cwd();
const leer = (ruta: string) => readFileSync(join(RAIZ, ruta), "utf8");
const INSTALADA = (JSON.parse(leer("node_modules/pdfjs-dist/package.json")) as { version: string }).version;
const ENTRADA_UNICA = "src/lib/pdfjs-navegador.ts";

function archivos(dir: string, filtro: RegExp, salida: string[] = []): string[] {
  for (const nombre of readdirSync(join(RAIZ, dir))) {
    const ruta = `${dir}/${nombre}`;
    if (statSync(join(RAIZ, ruta)).isDirectory()) archivos(ruta, filtro, salida);
    else if (filtro.test(nombre)) salida.push(ruta);
  }
  return salida;
}

describe("PDF.js: una sola versión, con su worker de la misma versión", () => {
  it("el visor (API) y el worker instalados son de la misma versión, fijada sin rango", () => {
    const pkg = JSON.parse(leer("package.json")) as { dependencies: Record<string, string> };
    expect(pkg.dependencies["pdfjs-dist"]).toBe(INSTALADA);
    expect(/const version = "([^"]+)"/.exec(leer("node_modules/pdfjs-dist/legacy/build/pdf.mjs"))?.[1]).toBe(INSTALADA);
    expect(/workerVersion = "([^"]+)"/.exec(leer("node_modules/pdfjs-dist/legacy/build/pdf.worker.mjs"))?.[1]).toBe(INSTALADA);
    const min = leer("node_modules/pdfjs-dist/legacy/build/pdf.worker.min.mjs");
    expect(min).toContain("does not match the Worker version");
    expect(min).toContain(`"${INSTALADA}"`);
  });

  it("solo hay un pdfjs-dist instalado", () => {
    const versiones = new Set([...leer("bun.lock").matchAll(/"pdfjs-dist@([^"]+)"/g)].map((m) => m[1]));
    expect([...versiones]).toEqual([INSTALADA]);
    expect(existsSync(join(RAIZ, "node_modules/unpdf/node_modules/pdfjs-dist"))).toBe(false);
  });

  it("solo `pdfjs-navegador` importa PDF.js, y `unpdf` (que trae otra copia) nunca llega al navegador", () => {
    const fuentes = archivos("src", /\.(ts|tsx)$/).filter((f) => !/\.test\.tsx?$/.test(f));
    const conPdfjs: string[] = [], conUnpdf: string[] = [], remotos: string[] = [];
    for (const f of fuentes) {
      const texto = leer(f);
      // Se permiten los tipos (`import type`, `typeof import(...)`): no añaden código.
      const sinTipos = texto.replace(/import type [^;]+;/g, "").replace(/(typeof )?import\("pdfjs-dist[^"]*"\)(\.\w+)?/g, (todo: string, tipo?: string, miembro?: string) => (tipo || miembro ? "" : todo));
      if (/["']pdfjs-dist(\/[^"']*)?["']/.test(sinTipos)) conPdfjs.push(f);
      if (/["']unpdf(\/[^"']*)?["']/.test(sinTipos)) conUnpdf.push(f);
      if (/https?:\/\/[^"'`\s]*(pdfjs|pdf\.js|pdf\.worker)/i.test(texto)) remotos.push(f);
    }
    expect(conPdfjs).toEqual([ENTRADA_UNICA]);
    expect(remotos).toEqual([]); // nada de PDF.js desde internet
    const fuera = conUnpdf.filter((f) => !/\.(server|functions)\.ts$/.test(f));
    expect(fuera).toEqual(["src/lib/documento-optimizacion.ts"]);
    // En ese módulo compartido, `unpdf` queda tras una constante de compilación que lo saca del navegador.
    expect(leer("src/lib/documento-optimizacion.ts")).toMatch(/if \(import\.meta\.env\.SSR !== false\) \{\s*const \{ extractText, getDocumentProxy \} = await import\("unpdf"\);/);
    expect((leer("src/lib/documento-optimizacion.ts").match(/import\("unpdf"\)/g) ?? []).length).toBe(1);
  });

  it("el paquete publicado del navegador (si está construido) lleva un solo PDF.js y un solo worker", () => {
    const dir = [".output/public/assets", "dist/client/assets"].find((d) => existsSync(join(RAIZ, d)));
    if (!dir) return; // sin construcción local no hay nada que revisar
    const nombres = readdirSync(join(RAIZ, dir));
    const workers = nombres.filter((n) => n.includes("pdf.worker"));
    expect(workers.length).toBe(1);
    expect(workers[0]).toContain(`pdf.worker-${INSTALADA}-`);
    const ajena = ((JSON.parse(leer("node_modules/unpdf/package.json")) as { devDependencies?: Record<string, string> }).devDependencies?.["pdfjs-dist"] ?? "").replace(/^[^0-9]*/, "");
    // El lector (worker) de PDF.js es el único código que lleva a la vez la comprobación de versión y su
    // manejador de mensajes; una segunda copia (propia o incrustada por otra librería) aparecería aquí.
    const lectores: string[] = [];
    for (const n of nombres.filter((x) => /\.m?js$/.test(x))) {
      const texto = readFileSync(join(RAIZ, dir, n), "utf8");
      if (ajena && ajena !== INSTALADA) expect(texto.includes(ajena), `${n} contiene PDF.js ${ajena}`).toBe(false);
      if (texto.includes("does not match the Worker version") && texto.includes("WorkerMessageHandler")) lectores.push(n);
    }
    expect(lectores).toEqual(workers);
    expect(readFileSync(join(RAIZ, dir, workers[0] ?? ""), "utf8")).toContain(`"${INSTALADA}"`);
  });
});

describe("discrepancia de versiones de PDF.js", () => {
  const ORIGINAL = 'The API version "5.7.284" does not match the Worker version "6.4.299".';

  it("se reconoce en el mensaje original y en el traducido, y no en otros errores", () => {
    expect(versionesDiscrepantesPdf(new Error(ORIGINAL))).toEqual({ visor: "5.7.284", lector: "6.4.299" });
    expect(esDiscrepanciaVersionPdf(ORIGINAL)).toBe(true);
    const traducido = mensajeErrorPdf(new Error(ORIGINAL), "lectura");
    expect(traducido).toContain("Recarga la aplicación");
    expect(traducido).not.toContain("does not match");
    expect(esDiscrepanciaVersionPdf(traducido)).toBe(true);
    expect(esDiscrepanciaVersionPdf(mensajeDiscrepanciaPdf("otro"))).toBe(true);
    expect(mensajeDiscrepanciaPdf(traducido)).toContain("(5.7.284 y 6.4.299)"); // traducir dos veces no pierde las versiones
    expect(esDiscrepanciaVersionPdf(new Error("Invalid PDF structure"))).toBe(false);
  });

  it("retira el lector ajeno y avisa si lo había", () => {
    const ambito: Record<string, unknown> = { pdfjsWorker: { WorkerMessageHandler: {} } };
    expect(retirarLectorAjeno(ambito)).toBe(true);
    expect("pdfjsWorker" in ambito).toBe(false);
    expect(retirarLectorAjeno(ambito)).toBe(false);
  });

  it("reproduce la causa: con el lector de `unpdf` cargado el visor falla con el error exacto", async () => {
    const doc = await PDFDocument.create();
    doc.addPage([200, 200]);
    const bytes = await doc.save();
    await import("unpdf/pdfjs"); // deja globalThis.pdfjsWorker con su propia versión de PDF.js
    expect((globalThis as Record<string, unknown>)["pdfjsWorker"]).toBeDefined();
    const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
    const fallo = await pdfjs.getDocument({ data: bytes.slice() }).promise.then(() => null, (e: unknown) => e);
    expect(esDiscrepanciaVersionPdf(fallo)).toBe(true);
    expect(versionesDiscrepantesPdf(fallo)?.visor).toBe(INSTALADA);
    // PDF.js recuerda el lector que tomó la primera vez: por eso el error persistía hasta recargar la página.
    // La apertura correcta tras retirarlo se prueba en `pdfjs-lector-ajeno.test.ts` (proceso aparte).
  });
});
