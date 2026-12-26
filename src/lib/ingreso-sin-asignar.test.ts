import { describe, expect, it } from "vitest";
import { facturasQueCubrenTransportes, type FacturaSinAsignar, type TransporteAMano } from "./ingreso-sin-asignar";

const f = (numero: string, clienteId: string, fecha: string, monto: number): FacturaSinAsignar => ({ id: numero, numero, clienteId, fecha, monto });
const t = (numero: string, clienteId: string, fecha: string, ingreso: number, viajes = 1, precio = ingreso): TransporteAMano =>
  ({ id: numero, numero, clienteId, fecha, ingreso, viajes, precio });

describe("facturas sin vínculo que cubren el ingreso a mano de un Transporte", () => {
  it("mismo cliente, mismo importe y fecha cercana: se cuenta solo la factura", () => {
    const r = facturasQueCubrenTransportes([f("E334", "sadoca", "2026-10-12", 25000)], [t("TR-000050", "sadoca", "2026-10-08", 25000)]);
    expect(r.cubierto.get("TR-000050")).toBe(25000);
    expect(r.propuestas).toEqual([expect.objectContaining({ transporte: "TR-000050", factura: "E334", importeFactura: 25000, diferencia: 0 })]);
  });

  it("otro cliente, importe distinto o fecha lejana no coinciden", () => {
    const tr = [t("TR-1", "a", "2026-10-17", 16000)];
    expect(facturasQueCubrenTransportes([f("E1", "b", "2026-10-17", 16000)], tr).propuestas).toHaveLength(0);
    expect(facturasQueCubrenTransportes([f("E1", "a", "2026-10-17", 20500)], tr).propuestas).toHaveLength(0);
    expect(facturasQueCubrenTransportes([f("E1", "a", "2026-09-22", 16000)], tr).propuestas).toHaveLength(0);
  });

  it("cada factura cubre un solo Transporte y nunca más que su ingreso", () => {
    const r = facturasQueCubrenTransportes(
      [f("E1", "a", "2026-10-12", 15000), f("E2", "a", "2026-10-12", 15000), f("E3", "a", "2026-10-13", 15000)],
      [t("TR-1", "a", "2026-10-12", 15000), t("TR-2", "a", "2026-10-12", 15000)],
    );
    expect(r.propuestas.map((p) => `${p.transporte}:${p.factura}`)).toEqual(["TR-1:E1", "TR-2:E2"]);
    expect([...r.cubierto.values()]).toEqual([15000, 15000]);
  });

  it("varios viajes: facturas por viaje (o por varios viajes) al precio del Transporte", () => {
    const r = facturasQueCubrenTransportes(
      [f("E1", "a", "2026-10-19", 15000), f("E2", "a", "2026-10-19", 45000), f("E3", "a", "2026-10-19", 15000), f("E4", "a", "2026-10-19", 22000)],
      [t("TR-56", "a", "2026-10-17", 105000, 7, 15000)],
    );
    expect(r.propuestas.map((p) => [p.factura, p.viajes])).toEqual([["E1", 1], ["E2", 3], ["E3", 1]]);
    expect(r.cubierto.get("TR-56")).toBe(75000);
  });
});
