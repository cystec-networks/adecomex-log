import { describe, expect, it } from "vitest";
import { clavesNcf, coincidenciasPagoTransporte } from "./costo-transporte-duplicado";

const g = (id: string, monto: number, ncf: string | null) => ({ id, monto, ncf });
const t = (numero: string, costo: number, ncf: string | null) => ({ id: numero, numero, costo, ncf });

describe("Pago de transporte ya contado en Costos directos · Transporte", () => {
  it("no suma el gasto cuando NCF e importe coinciden con un Transporte (directo)", () => {
    const r = coincidenciasPagoTransporte([g("a", 117760, "B0100010161")], [t("TR-000047", 117760, "B0100010161")]);
    expect(r.coincidencias.get("a")).toEqual(["TR-000047"]);
    expect(r.sinCoincidencia).toEqual([]);
  });
  it("no suma el gasto cuando coincide agrupando los viajes del mismo NCF", () => {
    const r = coincidenciasPagoTransporte([g("a", 69920, "B0100010106")], [t("TR-000045", 25760, "B0100010106"), t("TR-000046", 44160, "B0100010106")]);
    expect(r.coincidencias.get("a")).toEqual(["TR-000045", "TR-000046"]);
  });
  it("coincide directo con un solo viaje aunque el comprobante tenga otro", () => {
    const r = coincidenciasPagoTransporte([g("a", 29440, "E310000000227")], [t("TR-000092", 23920, "E310000000227"), t("TR-000093", 29440, "E310000000227")]);
    expect(r.coincidencias.get("a")).toEqual(["TR-000093"]);
  });
  it("mantiene como gasto el pago sin NCF, sin Transporte o con importe distinto", () => {
    const r = coincidenciasPagoTransporte(
      [g("sin", 609040, null), g("otro", 7000, "B0100151887"), g("dif", 14720, "E310000000278")],
      [t("TR-000096", 29440, "E310000000278")],
    );
    expect(r.coincidencias.size).toBe(0);
    expect(r.sinCoincidencia.map((s) => [s.gastoId, s.motivo])).toEqual([["sin", "sin_ncf"], ["otro", "ncf_sin_transporte"], ["dif", "importe_distinto"]]);
    expect(r.sinCoincidencia[2]?.costoTransportes).toBe(29440);
  });
  it("un mismo viaje no respalda dos pagos", () => {
    const r = coincidenciasPagoTransporte([g("a", 41400, "B0100009976"), g("b", 41400, "B0100009976")], [t("TR-1", 41400, "B0100009976")]);
    expect(r.coincidencias.size).toBe(1);
    expect(r.sinCoincidencia).toHaveLength(1);
  });
  it("reconoce el mismo NCF sin ceros de relleno y dos NCF en un Transporte", () => {
    expect(clavesNcf("B01009563")).toEqual(clavesNcf("B0100009563"));
    expect(clavesNcf("B0100010293/296")).toEqual(["B01:10293", "B01:10296"]);
    const r = coincidenciasPagoTransporte(
      [g("a", 129720, "B0100010293"), g("b", 55200, "B0100010296")],
      [t("TR-000060", 96600, "B0100010293/296"), t("TR-000061", 88320, "B0100010293")],
    );
    expect(r.coincidencias.size).toBe(2);
  });
  it("no trata como iguales dos NCF con dígitos distintos", () => {
    const r = coincidenciasPagoTransporte([g("a", 27600, "B0100010081")], [t("TR-000041", 27600, "B0100001081")]);
    expect(r.coincidencias.size).toBe(0);
  });
});
