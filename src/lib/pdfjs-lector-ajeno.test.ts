import { expect, it } from "vitest";
import { PDFDocument } from "pdf-lib";
import { retirarLectorAjeno } from "./pdfjs-version";

// Archivo aparte a propósito: PDF.js recuerda el primer lector que usa durante toda la vida de la página.
it("con el lector de otra versión presente, retirarlo antes de abrir deja que el visor use el suyo", async () => {
  const doc = await PDFDocument.create();
  doc.addPage([200, 200]);
  const bytes = await doc.save();
  await import("unpdf/pdfjs");
  expect((globalThis as Record<string, unknown>)["pdfjsWorker"]).toBeDefined();
  expect(retirarLectorAjeno()).toBe(true); // lo que hace `prepararPdfjs()` antes de cada apertura
  const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
  const abierto = await pdfjs.getDocument({ data: bytes.slice() }).promise;
  expect(abierto.numPages).toBe(1);
  await abierto.destroy();
});
