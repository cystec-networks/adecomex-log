import { describe, expect, it } from "vitest";
import { etiquetaTransporteVia, notasTransporteCompartido, puedeVerRentabilidad, transportesCompartidos, transportesVia } from "./rentabilidad-transporte";

describe("Rentabilidad con Transportes", () => {
  it("solo permite ver Rentabilidad a Administrador y Finanzas", () => {
    expect(puedeVerRentabilidad(["admin"])).toBe(true);
    expect(puedeVerRentabilidad(["finanzas"])).toBe(true);
    for (const roles of [[], ["operaciones"], ["contabilidad"], ["agente_aduanal"], ["cliente"]]) {
      expect(puedeVerRentabilidad(roles)).toBe(false);
    }
  });
  it("nombra la línea con el Transporte que aporta el ingreso", () => {
    const via = transportesVia([{ transporte: "TR-000047", ingreso: 128301.92, ya_en_cobros: 64150.96, neto: 64150.96 }]);
    expect(etiquetaTransporteVia(via)).toBe("Transporte (vía TR-000047)");
    expect(via[0]?.neto).toBe(64150.96);
  });

  it("no muestra la línea cuando todo el ingreso del Transporte ya figura como cobro del Expediente", () => {
    expect(transportesVia([{ transporte: "TR-000019", ingreso: 14000, ya_en_cobros: 14000, neto: 0 }])).toEqual([]);
  });

  it("avisa del Transporte compartido con el texto acordado", () => {
    const notas = notasTransporteCompartido(transportesCompartidos([{ transporte: "TR-000047", expediente: "EXP-11419", monto: 48113.22 }]));
    expect(notas).toEqual(["Transporte compartido con EXP-11419 (TR-000047): el costo y el ingreso se muestran en EXP-11419"]);
  });

  it("no avisa cuando no hay Transporte compartido", () => {
    expect(notasTransporteCompartido(transportesCompartidos(null))).toEqual([]);
  });
});
