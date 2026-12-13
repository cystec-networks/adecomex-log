import { test } from "node:test";
import assert from "node:assert/strict";
import { recordatoriosAlertasExpedientes, type ExpedientePanel } from "./alertas-expediente-panel";
import { hoyRDISO } from "./dates";

const exp: ExpedientePanel = { id: "exp-1", numero: "202610I001", updated_at: "2026-10-30", estado: "digitar", fecha_compromiso: null, fecha_llegada_real: null, clientes: { nombre: "Cliente" } };
test("documentos pendientes: una fila por expediente, desaparece al cargar los dos documentos requeridos", () => {
  assert.equal(recordatoriosAlertasExpedientes([exp], [], { [exp.id]: { documentos: [] } }).filter(r => r.kind === "expediente_documentos").length, 1);
  const documentos = ["Factura comercial", "Bill of Lading"].map(tipo => ({ tipo, estado: "recibido", storage_path: `docs/${tipo}.pdf`, fecha_recepcion: null, created_at: "2026-10-30" }));
  assert.equal(recordatoriosAlertasExpedientes([exp], [], { [exp.id]: { documentos } }).filter(r => r.kind === "expediente_documentos").length, 0);
});
test("permisos sin aprobar aparecen y aprobados no; avisos del mismo expediente no duplican filas", () => {
  const pendientes = recordatoriosAlertasExpedientes([exp], [], { [exp.id]: { permisos: [{ estado: "solicitado", fecha_vencimiento: hoyRDISO() }] } });
  assert.equal(pendientes.filter(r => r.kind === "expediente_permisos").length, 1);
  assert.equal(recordatoriosAlertasExpedientes([exp], [], { [exp.id]: { permisos: [{ estado: "aprobado", fecha_vencimiento: hoyRDISO() }] } }).length, 0);
});
test("etapa estancada respeta el cálculo del listado y no el updated_at", () => {
  const datos = { [exp.id]: {} };
  assert.equal(recordatoriosAlertasExpedientes([{ ...exp, fecha_compromiso: hoyRDISO() }], [], datos).filter(r => r.kind === "expediente_etapa").length, 1);
  assert.equal(recordatoriosAlertasExpedientes([{ ...exp, estado: "en_transito", fecha_compromiso: hoyRDISO() }], [], datos).filter(r => r.kind === "expediente_etapa").length, 0);
});
test("sin evidencias no se inventan alertas; mora y recepción conservan sus categorías", () => {
  assert.equal(recordatoriosAlertasExpedientes([exp], [], {}).length, 0);
  const rows = recordatoriosAlertasExpedientes([exp], [], { [exp.id]: { facturas: [{ monto_total: 100, fecha_vencimiento_pago: "2020-01-01", cxc_pagos: [] }], tieneRecepcion: true, incidencias: [{ tipo: "Diferencia de peso/cantidad", estado: "abierta", severidad: "critica" }] } });
  assert.deepEqual(rows.map(r => r.kind), ["expediente_mora", "expediente_recepcion"]);
});test("un Expediente Completado con factura en mora sigue en «Facturas en mora» del Panel", () => {
  const exp = { id: "c1", numero: "202608I312", updated_at: "2026-11-17T00:00:00Z", clientes: { nombre: "Cliente" }, estado: "completado", fecha_llegada_real: null, fecha_compromiso: null, fecha_presentacion_real: "2026-09-25" };
  const rows = recordatoriosAlertasExpedientes([exp], [], { c1: { facturas: [{ monto_total: 7000, fecha_vencimiento_pago: "2020-01-01", cxc_pagos: [] }] } });
  assert.deepEqual(rows.map(r => r.kind), ["expediente_mora"]);
});

test("los estados cerrados conservan mora pero no avisos de documentos ni de presentación", () => {
  for (const estado of ["despachado", "entregado", "facturar", "completado"]) {
    const e = { ...exp, estado, fecha_llegada_real: "2026-10-01", regimen_aduanero: "Consumo" };
    const r = recordatoriosAlertasExpedientes([e], [{ codigo: "1", nombre: "Consumo", dias: 5 }], { [exp.id]: { documentos: [], facturas: [{ monto_total: 100, fecha_vencimiento_pago: "2020-01-01", cxc_pagos: [] }] } });
    assert.deepEqual(r.map(x => x.kind), ["expediente_mora"]);
  }
});
test("el PIN del Panel tiene los mismos umbrales que la campana", () => {
  const ahora = new Date("2026-12-13T05:00:00Z").getTime();
  const e = { ...exp, liq_siga_termino_at: "2026-12-16T05:00:00Z" };
  assert.equal(recordatoriosAlertasExpedientes([e], [], { [exp.id]: {} }, ahora).find(x => x.kind === "expediente_pin")?.severity, "critica");
});
