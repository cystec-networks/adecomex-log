import { describe, expect, it } from "vitest";
import { contarEcfSinVinculo } from "./facturacion-sin-vinculo";

describe("e-CF sin ningún vínculo", () => {
  it("cuenta facturas, no expedientes ni renglones sin destino", () => {
    expect(contarEcfSinVinculo([{ id: "a" }, { id: "b", facturas_ecf_lineas: [{}] }], new Map())).toBe(2);
  });
  it("excluye cada fuente de vínculo, incluso un renglón de transporte sin FK legado", () => {
    const facturas = [
      { id: "exp", expedientes: [{}] },
      { id: "tr", transportes: [{}] },
      { id: "puente" },
      { id: "linea-exp", facturas_ecf_lineas: [{ expediente_id: "e" }] },
      { id: "linea-tr", facturas_ecf_lineas: [{ transporte_id: "t" }] },
      { id: "reparto", facturas_ecf_asignaciones: [{ transporte_id: "t" }] },
      { id: "libre" },
    ];
    expect(contarEcfSinVinculo(facturas, new Map([["puente", [{}]]]))).toBe(1);
  });
  it("no duplica una factura con varios destinos", () => {
    expect(contarEcfSinVinculo([{ id: "a", expedientes: [{}, {}], transportes: [{}] }, { id: "b" }], new Map())).toBe(1);
  });
});