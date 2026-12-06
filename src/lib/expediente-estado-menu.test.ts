import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { razonEstadoOrdinario, razonCompletarMenu, razonReabrirMenu, mostrarListoCierre, AVISO_GUARDADO_MS } from "./expediente-estado-menu";
describe("Menú de Estado de la vista previa", () => {
  it("el aviso de guardado dura cuatro segundos", () => {
    assert.equal(AVISO_GUARDADO_MS, 4 * 1000);
  });
  it("fuera de edición deshabilita estados ordinarios, incluso avanzar desde Entregado", () => {
    assert.ok(razonEstadoOrdinario(false, true, "entregado", 7, 6));
    assert.equal(razonEstadoOrdinario(true, true, "entregado", 7, 6), null);
  });
  it("Completado… solo se habilita desde Facturado", () => {
    assert.ok(razonCompletarMenu("entregado"));
    assert.equal(razonCompletarMenu("facturar"), null);
    assert.ok(razonCompletarMenu("completado"));
  });
  it("Reabrir solo se habilita en Completado y los estados ordinarios permanecen bloqueados", () => {
    assert.equal(razonReabrirMenu("completado"), null);
    assert.ok(razonReabrirMenu("facturar"));
    assert.ok(razonEstadoOrdinario(true, true, "completado", 7, 8));
  });
  it("Listo para completar requiere Facturado y evaluación cumplida", () => {
    assert.equal(mostrarListoCierre("entregado", true), false);
    assert.equal(mostrarListoCierre("completado", true), false);
    assert.equal(mostrarListoCierre("facturar", false), false);
    assert.equal(mostrarListoCierre("facturar", true), true);
  });
});