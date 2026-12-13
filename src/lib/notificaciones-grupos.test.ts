import { describe, expect, it } from "vitest";
import { agruparNotificaciones } from "./notificaciones-grupos";
import { resumenGlobo } from "./globo-notificaciones";
import type { Reminder } from "./reminders-reglas";
const r = (id: string, severity: Reminder["severity"], kind: Reminder["kind"], exp: string): Reminder => ({ id, severity, kind, href: `/expedientes/${exp}`, title: id, detail: "detalle", createdAt: "2026-12-13" });
const id1 = "00000000-0000-0000-0000-000000000001", id2 = "00000000-0000-0000-0000-000000000002";
describe("agrupación sin perder detalle", () => {
 it("dos avisos del mismo Expediente cuentan una vez y conservan el +1", () => {
  const avisos = [r("pin:e1", "critica", "expediente_pin", id1), r("eta:e1", "alta", "eta_proximo", id1), r("pin:e2", "critica", "expediente_pin", id2)];
  const grupos = agruparNotificaciones(avisos);
  expect(grupos.length).toBe(1); expect(grupos[0]?.filas.length).toBe(2);
  expect(grupos[0]?.filas[0]?.adicionales.map(x => x.id)).toEqual(["eta:e1"]);
  expect(resumenGlobo(avisos).contador).toBe(2); expect(resumenGlobo(avisos).criticos).toBe(2);
 });
 it("al marcar el grupo visto se pueden recuperar todas las claves individuales", () => {
  const avisos = [r("pin:e1", "critica", "expediente_pin", id1),r("inactivo:e1", "media", "expediente_inactivo",id1)];
  expect(agruparNotificaciones(avisos).flatMap(g => g.filas.flatMap(f => [f.principal,...f.adicionales])).map(x => x.id)).toEqual(["pin:e1","inactivo:e1"]);
 });
});
