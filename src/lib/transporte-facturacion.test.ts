import { describe, expect, it } from "vitest";
import { facturacionTransporte, saldoCoincide, sinItbis, textoFacturacion } from "./transporte-facturacion";
import {
  candidatosSugeridos, cargosSinConfirmar, cargosVinculacion, ordenarCandidatos, requiereConfirmarOtras, type Candidato,
} from "./factura-ecf-asignacion";
import { desgloseSolicitudPago } from "./transporte-ganancia";

const fmt = (n: number) => n.toFixed(2);
const SIN_PISTAS = { expedientes: [], bl: [], contenedores: [], transportes: [] };
const T = (p: Partial<Candidato>): Candidato => ({
  clave: "tr:x", tipo: "transporte", numero: "TR-000001", clienteCoincide: true, facturasOtras: [], fecha: "2026-12-09", ...p,
});
/** TR-000083: 9 viajes × RD$ 16,000 con la E310000000489 ya vinculada. */
const TR83 = T({ clave: "tr:83", numero: "TR-000083", esperado: 144000, facturasOtras: ["E310000000489"], facturadoOtras: 64150.96 });
const R = (importe: number, base = importe) => [{ importe, base, tipo: "transporte" as const }];

describe("estado de facturación del Transporte", () => {
  it("64,150.96 de 144,000 es parcial con saldo 79,849.04", () => {
    const f = facturacionTransporte({ totalBase: 144000, facturado: 64150.96 });
    expect(f.estado).toBe("parcial");
    expect(f.saldo).toBe(79849.04);
    expect(textoFacturacion(f, fmt)).toBe("Facturado 64150.96 de 144000.00 · Saldo 79849.04");
  });
  it("suma exacta o dentro de RD$ 1.00 es completo y no avisa", () => {
    for (const facturado of [144000, 143999, 144001, 143999.5]) {
      const f = facturacionTransporte({ totalBase: 144000, facturado });
      expect(f.estado).toBe("completo");
      expect(f.exceso).toBe(0);
      expect(f.saldo).toBe(0);
    }
    expect(facturacionTransporte({ totalBase: 144000, facturado: 143998.99 }).estado).toBe("parcial");
    expect(facturacionTransporte({ totalBase: 144000, facturado: 144001.01 }).exceso).toBe(1.01);
  });
  it("sin facturas es «sin facturar» y sin viajes × precio es «sin total»", () => {
    expect(facturacionTransporte({ totalBase: 144000, facturado: 0 }).estado).toBe("sin_facturar");
    const f = facturacionTransporte({ totalBase: null, facturado: 5000 });
    expect(f.estado).toBe("sin_total");
    expect(f.saldo).toBe(null);
    expect(textoFacturacion(f, fmt)).toBe("Facturado 5000.00 · Sin total del pedido");
  });
  it("el cargo adicional amplía el total: completo y sin exceso", () => {
    expect(facturacionTransporte({ totalBase: 144000, facturado: 144339.66 }).exceso).toBe(339.66);
    const f = facturacionTransporte({ totalBase: 144000, cargos: 339.66, facturado: 144339.66 });
    expect(f.estado).toBe("completo");
    expect(f.total).toBe(144339.66);
    expect(f.exceso).toBe(0);
  });
});

describe("cargo adicional al vincular", () => {
  const filas = [{ linea: 0, destino: "tr:83", monto: 80188.7 }];
  it("la 490 sobre el TR-000083 supera el total por 339.66 y exige confirmación con motivo", () => {
    const [c] = cargosVinculacion(R(80188.7), filas, ["tr:83"], new Map([["tr:83", TR83]]));
    expect(c?.exceso).toBe(339.66);
    expect(cargosSinConfirmar([c!]).length).toBe(1);
    const sinMotivo = cargosVinculacion(R(80188.7), filas, ["tr:83"], new Map([["tr:83", TR83]]), { "tr:83": { confirmado: true, motivo: "", nota: "" } });
    expect(cargosSinConfirmar(sinMotivo).length).toBe(1);
    const ok = cargosVinculacion(R(80188.7), filas, ["tr:83"], new Map([["tr:83", TR83]]), { "tr:83": { confirmado: true, motivo: "cargo_adicional", nota: "" } });
    expect(cargosSinConfirmar(ok).length).toBe(0);
  });
  it("con el cargo ya registrado por esta factura el aviso no vuelve a pedirse", () => {
    const registrado = { ...TR83, cargoEsta: { monto: 339.66, motivo: "cargo_adicional", nota: null } };
    const [c] = cargosVinculacion(R(80188.7), filas, ["tr:83"], new Map([["tr:83", registrado]]));
    expect(c?.registrado).toBe(true);
    expect(cargosSinConfirmar([c!]).length).toBe(0);
  });
  it("el cargo registrado por otra factura cuenta en el total: sin exceso y sin aviso", () => {
    // Al abrir la 489 cuando la 490 ya registró su cargo.
    const desde489 = T({ clave: "tr:83", esperado: 144000, facturasOtras: ["E310000000490"], facturadoOtras: 80188.7, cargosOtras: 339.66 });
    const [c] = cargosVinculacion(R(64150.96), [{ linea: 0, destino: "tr:83", monto: 64150.96 }], ["tr:83"], new Map([["tr:83", desde489]]));
    expect(c?.exceso).toBe(0);
    expect(c?.facturacion.estado).toBe("completo");
  });
  it("con ITBIS se compara el monto sin ITBIS", () => {
    expect(sinItbis(118000, 100000, 118000)).toBe(100000);
    const tr = T({ clave: "tr:i", esperado: 100000 });
    const [c] = cargosVinculacion(R(118000, 100000), [{ linea: 0, destino: "tr:i", monto: 118000 }], ["tr:i"], new Map([["tr:i", tr]]));
    expect(c?.exceso).toBe(0);
    expect(c?.facturacion.estado).toBe("completo");
    expect(c?.facturacion.facturado).toBe(100000);
  });
  it("un Transporte sin total no genera cargo adicional", () => {
    const tr = T({ clave: "tr:s", esperado: null });
    const [c] = cargosVinculacion(R(5000), [{ linea: 0, destino: "tr:s", monto: 5000 }], ["tr:s"], new Map([["tr:s", tr]]));
    expect(c?.exceso).toBe(0);
    expect(c?.facturacion.estado).toBe("sin_total");
  });
});

describe("candidatos de «Vincular factura»", () => {
  const sinFactura = Array.from({ length: 9 }, (_, i) => T({ clave: `tr:s${i}`, numero: `TR-0001${i}`, esperado: 50000, fecha: "2026-12-15" }));
  it("el Transporte cuyo saldo coincide con el importe va primero", () => {
    const parcial = T({ clave: "tr:p", numero: "TR-000090", esperado: 144000, facturasOtras: ["E1"], facturadoOtras: 64150.96, fecha: "2026-10-01" });
    const o = ordenarCandidatos([...sinFactura, parcial], SIN_PISTAS, "2026-12-16", "transporte", 79849.04);
    expect(o[0]?.clave).toBe("tr:p");
    expect(o[0]?.saldoCoincide).toBe(true);
    expect(saldoCoincide(facturacionTransporte({ totalBase: 144000, facturado: 64150.96 }), 79850)).toBe(true);
    expect(saldoCoincide(facturacionTransporte({ totalBase: 144000, facturado: 64150.96 }), 80188.7)).toBe(false);
  });
  it("un parcial sigue entre los candidatos aunque haya 9 sin factura; el completo solo por buscador", () => {
    const completo = T({ clave: "tr:c", numero: "TR-000070", esperado: 80000, facturasOtras: ["E2"], facturadoOtras: 80000 });
    const o = ordenarCandidatos([...sinFactura, TR83, completo], SIN_PISTAS, "2026-12-16", "transporte", 80188.7);
    const visibles = candidatosSugeridos(o, []);
    expect(visibles.some((c) => c.clave === "tr:83")).toBe(true);
    expect(visibles.some((c) => c.clave === "tr:c")).toBe(false);
    expect(visibles.length).toBe(10);
    // Un parcial puntúa como pendiente, igual que uno sin factura.
    const p = o.find((c) => c.clave === "tr:83")!, s = o.find((c) => c.clave === "tr:s0")!;
    expect(p.puntos).toBeGreaterThanOrEqual(s.puntos - 80);
    expect(candidatosSugeridos(o, ["tr:83"]).some((c) => c.clave === "tr:83")).toBe(false);
  });
  it("el contenedor escrito en «Placa / Ctn» cuenta como referencia", () => {
    const tr = T({ ...TR83, contenedores: "TIIU4501664-EGSU9872340- DFSU1976808-SEKU1899830" });
    const pistas = { ...SIN_PISTAS, contenedores: ["DFSU1976808", "DRYI2930570"] };
    const o = ordenarCandidatos([...sinFactura, tr], pistas, "2026-12-16", "transporte", 80188.7);
    expect(o[0]?.clave).toBe("tr:83");
    expect(o[0]?.referencia).toBe("contenedor");
  });
  it("«Ya tiene factura vinculada» solo se pide en Expedientes y en Transportes completos o sin total", () => {
    expect(requiereConfirmarOtras(TR83)).toBe(false);
    expect(requiereConfirmarOtras(T({ esperado: 80000, facturasOtras: ["E2"], facturadoOtras: 80000 }))).toBe(true);
    expect(requiereConfirmarOtras(T({ esperado: null, facturasOtras: ["E2"], facturadoOtras: 500 }))).toBe(true);
    expect(requiereConfirmarOtras(T({ tipo: "expediente", clave: "exp:a", facturasOtras: ["E3"] }))).toBe(true);
    expect(requiereConfirmarOtras(T({ esperado: 80000 }))).toBe(false);
  });
});

describe("ingreso y margen del viaje", () => {
  it("salen del comprobante y son iguales con una o varias facturas", () => {
    const comprobante = { cantidad_viajes: 9, precio_viaje: 16000, porcentaje_margen: 8, descuento_cxc: 4500 };
    const d = desgloseSolicitudPago(comprobante);
    expect(d.montoFacturar).toBe(144000);
    expect(d.ganancia).toBe(11520);
    // El estado de facturación cambia con las facturas; el ingreso y el margen del comprobante no.
    for (const facturado of [0, 64150.96, 144339.66]) {
      const f = facturacionTransporte({ totalBase: d.montoFacturar, facturado });
      expect(f.totalBase).toBe(144000);
      expect(desgloseSolicitudPago(comprobante).ganancia).toBe(11520);
    }
  });
});
