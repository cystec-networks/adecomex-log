import { describe, expect, it } from "vitest";
import { cuadreExpediente, cuadreFactura, cuadreSeguro, importeDesdeTexto, importesFacturaDesdeLectura, importesFacturaDesdeTexto, importesParaCompletar, importesSinLeer, normalizarIncoterm } from "./factura-cuadre";

// Cuatro facturas CFR con el formato de texto bajo el renglón; suman los totales de Bayer
// indicados por el dueño: FOB 303,557.09 · Flete 595.15 · CFR 304,152.24.
const TEXTOS = [
  "PRODUCTO A 10,000 KG\nVALOR FOB US$249,199.73\nFLETE US$ 400.00\nVALOR CFR US$249,599.73",
  "PRODUCTO B\nVALOR FOB US$ 30,000.00\nFLETE US$100.15\nVALOR CFR US$ 30,100.15",
  "PRODUCTO C\nVALOR FOB: USD 20,357.36\nFLETE: USD 50.00\nVALOR CFR: USD 20,407.36",
  "PRODUCTO D\nVALOR FOB US$4,000.00\nFLETE US$45.00\nVALOR CFR US$4,045.00",
];

describe("lectura de importes de la factura comercial", () => {
  it("convierte importes impresos con formatos variables", () => {
    expect(importeDesdeTexto("US$249,199.73")).toBe(249199.73);
    expect(importeDesdeTexto("US$ 595.15")).toBe(595.15);
    expect(importeDesdeTexto("USD 304,152.24")).toBe(304152.24);
    expect(importeDesdeTexto("249.199,73")).toBe(249199.73);
    expect(importeDesdeTexto("1,200")).toBe(1200);
    expect(importeDesdeTexto("595,15")).toBe(595.15);
    expect(importeDesdeTexto(303557.09)).toBe(303557.09);
    expect(importeDesdeTexto("N/A")).toBeNull();
    expect(importeDesdeTexto("")).toBeNull();
  });

  it("lee FOB, Flete, Total e Incoterm del texto bajo el renglón", () => {
    expect(importesFacturaDesdeTexto(TEXTOS[0])).toEqual({ valor_fob: 249199.73, valor_flete: 400, valor_total: 249599.73, incoterm: "CFR" });
    expect(importesFacturaDesdeTexto(TEXTOS[2])).toEqual({ valor_fob: 20357.36, valor_flete: 50, valor_total: 20407.36, incoterm: "CFR" });
    expect(normalizarIncoterm("C&F Caucedo")).toBe("CFR");
  });

  it("lee los renglones reales de una factura de Bayer (10422) sin confundir «Valor Venta» ni «GRAN TOTAL»", () => {
    const real = "Bodega: | MI05 | No. Envio: | 4780064266 | Incoterm: | CFR\nArticulo Descripción Cantidad Lote Venc. % Desc. Precio Unit. Valor Total\nPAIS DE ORIGEN: GUATEMALA,ALEMANIA,COLOMBIA Valor Venta: 70,555.40\nVALOR FOB US$ 69,510.29 | -------------------------\nFLETE US$ 1,045.11 GRAN TOTAL: 70,555.40\nVALOR CFR US$ 70,555.40 | ===============";
    const f = importesFacturaDesdeLectura({}, real);
    expect(f).toEqual({ incoterm: "CFR", valor_fob: 69510.29, valor_flete: 1045.11, valor_seguro: null, valor_total: 70555.4 });
    expect(cuadreFactura(f).estado).toBe("cuadra");
  });

  it("no elige un importe cuando la etiqueta aparece con valores distintos", () => {
    expect(importesFacturaDesdeTexto("VALOR FOB US$ 100.00\nVALOR FOB US$ 250.00").valor_fob).toBeUndefined();
    expect(importesFacturaDesdeTexto("VALOR FOB US$ 100.00\nVALOR FOB US$100.00").valor_fob).toBe(100);
  });

  it("usa la lectura guardada solo para lo que el texto no trae y avisa lo que falta", () => {
    const f = importesFacturaDesdeLectura({ incoterm: "CIF", fob_total: 900, flete: 50, seguro: 10, total_factura: 960 }, "VALOR FOB US$ 1,000.00");
    expect(f).toEqual({ incoterm: "CIF", valor_fob: 1000, valor_flete: 50, valor_seguro: 10, valor_total: 960 });
    expect(importesSinLeer(importesFacturaDesdeLectura({}, "sin cifras"))).toEqual(["FOB", "Total"]);
  });

  it("completa solo campos vacíos: lo escrito a mano no se pisa", () => {
    const leido = importesFacturaDesdeLectura({}, TEXTOS[0]);
    expect(importesParaCompletar({ valor_fob: 1, incoterm: "" }, leido)).toEqual({ incoterm: "CFR", valor_flete: 400, valor_total: 249599.73 });
  });
});

describe("cuadre de facturas comerciales", () => {
  const facturas = TEXTOS.map((t, i) => ({
    ...importesFacturaDesdeLectura({}, t),
    lectura_operativa: { datos: {
      peso_neto_kg: [4569.12, 778.80, 2545.08, 313.92][i],
      peso_bruto_kg: [5332.27, 938.03, 2927.32, 386.48][i],
      cantidad: [100, 120, 150, 214][i],
    } },
  }));

  it("(a) FOB + Flete + Seguro = Total por factura, con tolerancia de US$ 0.05", () => {
    expect(facturas.map((f) => cuadreFactura(f).estado)).toEqual(["cuadra", "cuadra", "cuadra", "cuadra"]);
    expect(cuadreFactura({ valor_fob: 100, valor_flete: 10, valor_total: 110.05 }).estado).toBe("cuadra");
    expect(cuadreFactura({ valor_fob: 100, valor_flete: 10, valor_total: 110.06 })).toMatchObject({ estado: "redondeo", texto: "Redondeo US$ 0.06" });
    expect(cuadreFactura({ valor_fob: 100, valor_flete: 10, valor_total: 110.51 })).toMatchObject({ estado: "diferencia", texto: "Diferencia US$ 0.51" });
    expect(cuadreFactura({ valor_fob: 100 })).toMatchObject({ estado: "sin_datos", texto: "Falta Total" });
  });

  it("(b) y (c): las cuatro facturas suman FOB 303,557.09, Flete 595.15 y CFR 304,152.24", () => {
    const c = cuadreExpediente(facturas, { totalFob: 303557.09, flete: 595.15, seguro: { seguro_modo: "sin_seguro", seguro: 0 }, pesoNeto: 8206.92, pesoBruto: 9584.10, bultos: 584 });
    expect([c.sumaFob, c.sumaFlete, c.sumaTotal]).toEqual([303557.09, 595.15, 304152.24]);
    expect([c.fob.estado, c.flete.estado, c.seguro.estado, c.diferencias, c.sinDatos]).toEqual(["cuadra", "cuadra", "cuadra", 0, 0]);
    expect([c.sumaPesoNeto, c.sumaPesoBruto, c.sumaBultos]).toEqual([8206.92, 9584.10, 584]);
    expect([c.pesoNeto.estado, c.pesoBruto.estado, c.bultos.estado]).toEqual(["cuadra", "cuadra", "cuadra"]);
    expect(cuadreExpediente(facturas, { totalFob: 303557.17, flete: 595.15, seguro: { seguro_modo: "sin_seguro", seguro: 0 }, pesoNeto: 8206.92, pesoBruto: 9584.10, bultos: 584 }).fob).toMatchObject({ estado: "redondeo", texto: "Redondeo US$ 0.08" });
  });

  it("(b) marca la diferencia de FOB y (c) muestra el flete adicional como informativo", () => {
    const c = cuadreExpediente(facturas, { totalFob: 303000, flete: 1595.15, seguro: null });
    expect(c.fob).toMatchObject({ estado: "diferencia", texto: "Diferencia US$ 557.09" });
    expect(c.flete).toMatchObject({ estado: "informativo", texto: "Flete adicional US$ 1,000.00" });
    expect(cuadreExpediente(facturas, { totalFob: 303557.09, flete: 500, seguro: null }).flete.estado).toBe("diferencia");
    expect(cuadreExpediente([...facturas, { valor_total: 5 }], { totalFob: 1, flete: 0, seguro: null }).fob).toMatchObject({ estado: "sin_datos", texto: "1 factura sin FOB" });
  });

  it("marca pesos incompletos y bultos incompletos sin inventar una suma", () => {
    const incompletas = facturas.map((f, i) => i === 0 ? { ...f, lectura_operativa: { datos: { peso_bruto_kg: 5332.27 } } } : f);
    const c = cuadreExpediente(incompletas, { totalFob: 303557.09, flete: 595.15, seguro: null, pesoNeto: 8206.92, pesoBruto: 9584.10, bultos: 584 });
    expect(c.sumaPesoNeto).toBeNull();
    expect(c.sumaBultos).toBeNull();
    expect(c.pesoNeto.estado).toBe("sin_datos");
    expect(c.bultos).toMatchObject({ estado: "informativo", texto: "Incompleto" });
  });

  it("(d) Seguro contra su modo, sin mirar las facturas", () => {
    expect(cuadreSeguro({ seguro_modo: "porcentaje", seguro_tasa: 2, seguro: 6071.14 }, 303557.09).estado).toBe("cuadra");
    expect(cuadreSeguro({ seguro_modo: "porcentaje", seguro_tasa: 2, seguro: 6000 }, 303557.09)).toMatchObject({ estado: "diferencia", texto: "Diferencia US$ 71.14" });
    expect(cuadreSeguro({ seguro_modo: "fijo", seguro: 816 }, 40800)).toMatchObject({ estado: "informativo", texto: "Póliza US$ 816.00" });
    expect(cuadreSeguro({ seguro_modo: "sin_seguro", seguro: 0 }, 1).estado).toBe("cuadra");
    expect(cuadreSeguro({}, 1).estado).toBe("sin_datos");
  });
});
