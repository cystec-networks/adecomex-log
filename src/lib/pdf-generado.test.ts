import { describe, expect, it } from "vitest";
import { copiarBytesPdf, documentoPdfGenerado, mensajeErrorGeneracion } from "./pdf-generado";

describe("PDF generado para vista previa", () => {
  it("conserva exactamente los bytes y el nombre del archivo generado", () => {
    const original = new Uint8Array([37, 80, 68, 70, 45, 49, 46, 55]);
    const doc = {
      output: (tipo: "arraybuffer") =>
        tipo === "arraybuffer" ? original.buffer.slice(0) : new ArrayBuffer(0),
    };
    const archivo = documentoPdfGenerado(
      doc,
      "Portada Expediente 202611I409.pdf",
      "Portada · 202611I409",
    );
    expect(archivo.nombre).toBe("Portada Expediente 202611I409.pdf");
    expect(Array.from(archivo.bytes)).toEqual(Array.from(original));
  });

  it("muestra el detalle de errores de base de datos, no «error desconocido»", () => {
    expect(mensajeErrorGeneracion({ message: "columna inexistente" })).toBe("columna inexistente");
  });

  it("entrega copias sin alterar el original que se descarga", () => {
    const archivo = new Uint8Array([1, 2, 3, 4]);
    const copia = copiarBytesPdf(archivo);
    copia[0] = 99;
    expect(Array.from(archivo)).toEqual([1, 2, 3, 4]);
  });
});
