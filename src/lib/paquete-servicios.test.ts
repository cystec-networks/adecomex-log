import { describe, expect, it } from "vitest";
import { fuentesFacturaCliente, serviciosFacturaCliente, combinarFacturaCliente } from "./paquete-factura-cliente";
import { PDFDocument } from "pdf-lib";

describe("documentos de servicios aplicables en paquete cliente", () => {
  it("sin gasto ni servicio de contenedor lo clasifica No aplica, no faltante", async () => {
    const fuentes = fuentesFacturaCliente([], "factura.pdf", serviciosFacturaCliente([], {}));
    const pdf = await PDFDocument.create(); pdf.addPage();
    const resultado = await combinarFacturaCliente(fuentes, async () => (await pdf.save()).buffer as ArrayBuffer);
    expect(fuentes.find((f) => f.etiqueta === "Recibo Pago de Contenedor")?.noAplica).toBe(true);
    expect(resultado.faltantes).not.toContain("Recibo Pago de Contenedor");
    expect(resultado.faltantes).not.toContain("Factura Pago de Almacenaje");
  });
  it("contenedor con gasto registrado exige el recibo como faltante informativo", () => {
    const aplica = serviciosFacturaCliente([{ concepto: "Depósito de Contenedor — DPW" }], {});
    expect(aplica.contenedor).toBe(true);
    expect(fuentesFacturaCliente([], "factura.pdf", aplica).find((f) => f.etiqueta === "Recibo Pago de Contenedor")?.noAplica).toBe(false);
  });
  it("almacenaje con servicio registrado exige la factura como faltante informativo", () => {
    const aplica = serviciosFacturaCliente([], { pin_almacenaje: "PIN-123" });
    expect(aplica.almacenaje).toBe(true);
    expect(fuentesFacturaCliente([], "factura.pdf", aplica).find((f) => f.etiqueta === "Factura Pago de Almacenaje")?.noAplica).toBe(false);
  });
  it("un documento existente se incluye aunque no haya gasto", () => {
    const fuente = fuentesFacturaCliente([{ tipo: "Recibo Pago de Contenedor", storage_path: "recibo.pdf" }], "factura.pdf", serviciosFacturaCliente([], {})).find((f) => f.etiqueta === "Recibo Pago de Contenedor");
    expect(fuente?.ruta).toBe("recibo.pdf");
  });
});