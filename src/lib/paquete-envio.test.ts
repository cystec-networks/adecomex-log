import { describe, expect, it } from "vitest";
import { ACCION_CORREO_CLIENTE, ACCION_CORREO_DGA, accionCorreoPaquete, archivosConCorreo, estadoEnvioPaquete, planGuardadoPaquete } from "./paquete-envio";

const correos = archivosConCorreo([{ cambios: { archivo: "2_Paquete_Rectificacion_Tecnica_B.pdf" } }]);

describe("paquetes enviados", () => {
  it("usa la Auditoría del correo correspondiente a cada paquete", () => {
    expect(accionCorreoPaquete("Paquete Rectificación Técnica")).toBe(ACCION_CORREO_DGA);
    expect(accionCorreoPaquete("Paquete de Envío Factura Cliente")).toBe(ACCION_CORREO_CLIENTE);
  });
  it("marca manual = enviado; correo DGA del mismo archivo = posiblemente enviado", () => {
    expect(estadoEnvioPaquete({ id: "a", storage_path: "e/1_x.pdf", enviado_en: "2026-12-01T10:00:00Z" }, correos).estado).toBe("enviado");
    expect(estadoEnvioPaquete({ id: "b", storage_path: "e/2_Paquete_Rectificacion_Tecnica_B.pdf" }, correos).estado).toBe("posible");
    expect(estadoEnvioPaquete({ id: "c", storage_path: "e/3_otro.pdf" }, correos).estado).toBe("nuevo");
  });

  it("no reemplaza un paquete enviado: inserta el nuevo y lo conserva", () => {
    const plan = planGuardadoPaquete([{ id: "a", storage_path: "e/1.pdf", enviado_en: "2026-12-01" }], correos, "e/9.pdf");
    expect(plan.actualizarId).toBeNull();
    expect(plan.rutasPapelera).toEqual([]);
    expect(plan.protegidas.map((p) => p.id)).toEqual(["a"]);
  });

  it("el anterior sin enviar se reemplaza y su archivo va a la Papelera", () => {
    const plan = planGuardadoPaquete([
      { id: "n", storage_path: "e/5.pdf" },
      { id: "p", storage_path: "e/2_Paquete_Rectificacion_Tecnica_B.pdf" },
      { id: "d", storage_path: "e/4.pdf" },
    ], correos, "e/9.pdf");
    expect(plan.actualizarId).toBe("n");
    expect(plan.eliminarIds).toEqual(["d"]);
    expect(plan.rutasPapelera).toEqual(["e/5.pdf", "e/4.pdf"]);
    expect(plan.protegidas.map((p) => p.id)).toEqual(["p"]);
  });
});
