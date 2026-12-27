import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { GuardadoExpediente, hayCambiosValoresCif } from "./expediente-guardado";

describe("Guardado global del expediente", () => {
  it("no anuncia guardado al abrir ni al guardar sin cambios; cuenta solo guardados correctos", async () => {
    const r = new GuardadoExpediente();
    assert.equal(r.guardados, 0);
    await r.guardar(); assert.equal(r.guardados, 0); assert.equal(r.estado, null);
    r.registrar("ficha", { hayCambios: true, pendiente: false, guardar: async () => {} });
    await r.guardar(); assert.equal(r.guardados, 1);
    r.registrar("ficha", { hayCambios: true, pendiente: false, guardar: async () => { throw Error("Fallo"); } });
    await assert.rejects(r.guardar()); assert.equal(r.guardados, 1);
  });
  for (const ficha of ["Generales", "Documentos", "Permisos", "Finanzas", "Transportes", "Costos", "Liquidación", "Recepción", "Incidencias", "Seguimientos"]) {
    it(`${ficha} activa el indicador y se guarda sin depender de la ficha visible`, async () => {
      const registro = new GuardadoExpediente(); let guardados = 0;
      registro.registrar(ficha, { hayCambios: true, pendiente: false, guardar: async () => { guardados++; registro.registrar(ficha, { hayCambios: false, pendiente: false, guardar: async () => {} }); } });
      assert.equal(registro.hayCambios, true);
      await registro.guardar(); assert.equal(guardados, 1); assert.equal(registro.hayCambios, false);
    });
  }
  it("guarda solo borradores y evita doble clic", async () => {
    const r = new GuardadoExpediente(); let n = 0;
    r.registrar("costos", { hayCambios: true, pendiente: false, guardar: async () => { n++; } });
    r.registrar("generales", { hayCambios: false, pendiente: false, guardar: async () => { throw Error("No debe guardar"); } });
    await Promise.all([r.guardar(), r.guardar()]); assert.equal(n, 1);
  });
  it("conserva pendientes y error cuando falla la validación", async () => {
    const r = new GuardadoExpediente();
    r.registrar("costos", { hayCambios: true, pendiente: false, guardar: async () => { throw Error("Inválido"); } });
    await assert.rejects(r.guardar()); assert.equal(r.hayCambios, true); assert.equal(r.estado, "error"); assert.equal(r.pendiente, false);
  });
  it("descartar abandona solo los formularios de ventana y vuelve a permitir Editar", () => {
    const r = new GuardadoExpediente(); let descartados = 0;
    r.registrar("documento", { hayCambios: true, pendiente: false, guardar: async () => { throw Error("No debe subir el archivo abandonado"); },
      descartar: () => { descartados++; r.registrar("documento", { hayCambios: false, pendiente: false, guardar: async () => {} }); } });
    assert.equal(r.hayDescartables, true);
    r.descartar();
    assert.equal(descartados, 1); assert.equal(r.hayCambios, false); assert.equal(r.hayDescartables, false);
  });
  it("descartar no toca las fichas editadas directamente", () => {
    const r = new GuardadoExpediente();
    r.registrar("generales", { hayCambios: true, pendiente: false, guardar: async () => {} });
    assert.equal(r.hayDescartables, false);
    r.descartar(); assert.equal(r.hayCambios, true);
  });
  it("cancelar edición restaura fichas y ventanas sin guardar ni tocar datos confirmados", () => {
    const r = new GuardadoExpediente(); let generales = "nuevo"; let ventana = "borrador"; let guardados = 0;
    r.registrar("generales", { hayCambios: true, pendiente: false, guardar: async () => { guardados++; }, cancelar: () => { generales = "último guardado"; } });
    r.registrar("ventana", { hayCambios: true, pendiente: false, guardar: async () => { guardados++; }, descartar: () => { ventana = ""; } });
    r.registrar("confirmado", { hayCambios: false, pendiente: false, guardar: async () => {}, cancelar: () => { throw Error("No debe tocar datos confirmados"); } });
    assert.equal(r.cancelarEdicion(), true); assert.equal(generales, "último guardado"); assert.equal(ventana, ""); assert.equal(guardados, 0);
  });
  it("distingue cambios de documentos de otras ediciones", () => {
    const r = new GuardadoExpediente();
    r.registrar("cliente", { hayCambios: true, pendiente: false, guardar: async () => {} });
    assert.equal(r.hayCambiosDocumentos, false);
    r.registrar("cif", { hayCambios: true, pendiente: false, afectaDocumentos: true, guardar: async () => {} });
    assert.equal(r.hayCambiosDocumentos, true);
    r.registrar("cif", { hayCambios: false, pendiente: false, afectaDocumentos: true, guardar: async () => {} });
    assert.equal(r.hayCambiosDocumentos, false);
  });

  it("detecta solo cambios de Valores CIF", () => {
    const anterior = { cliente_id: "a", total_fob: 100, seguro: 2, seguro_modo: "fijo", seguro_tasa: null, flete: 10, otros: 0, total_cif: 112 };
    assert.equal(hayCambiosValoresCif(anterior, { ...anterior, cliente_id: "b" }), false);
    for (const [campo, valor] of [["total_fob", 200], ["seguro", 3], ["seguro_modo", "porcentaje"], ["seguro_tasa", 2], ["flete", 20], ["otros", 1], ["total_cif", 220]] as const) {
      assert.equal(hayCambiosValoresCif(anterior, { ...anterior, [campo]: valor }), true, campo);
    }
  });

  it("no cancela parcialmente si falta una salida o hay un guardado pendiente", () => {
    const r = new GuardadoExpediente(); let cancelados = 0;
    r.registrar("uno", { hayCambios: true, pendiente: false, guardar: async () => {}, cancelar: () => { cancelados++; } });
    r.registrar("otro", { hayCambios: true, pendiente: false, guardar: async () => {} });
    assert.equal(r.cancelarEdicion(), false); assert.equal(cancelados, 0);
    r.registrar("otro", { hayCambios: true, pendiente: true, guardar: async () => {}, cancelar: () => { cancelados++; } });
    assert.equal(r.cancelarEdicion(), false); assert.equal(cancelados, 0);
  });
});
