import { describe, expect, it } from "vitest";
import { avisoSinLeer, datosFacturaDesdeLectura, datosFacturaDesdeTexto, datosFacturaParaCompletar, datosFacturaSinLeer, mismoNumeroFactura, numeroFacturaDifiere, ordenPorOrdenCompra } from "./factura-datos";

// Texto real (por renglones y celdas) de la factura Bayer Panamá 10564.
const BAYER = `FACTURA
CUFE:
FE10200000000126-347-3293-50000320261223000 | DGI
Bayer S.A. | Urb. Santa Maria Business District, Boulevard Oeste
Ave. Randolph, MIT Logistics Park | PH ARIFA, piso 6, Oficina 6E, Corregimiento de Juan Diaz
Edif. No. 2, Zona Libre de Colón | Panama, Republica de Panama
Teléfono: (507) 271-6100 | No: | 0000010564
R.U.C. 126-347-3293 D.V. 50
Hoja: 1(1)
Receptor: BIOAGRO INTERNATIONAL, S.A. | Factura A: BIOAGRO INTERNATIONAL, S.A.
CALLE ISABEL AGUIAR No.150 | CALLE ISABEL AGUIAR No.150
Cliente: | 3457840 | Orden de Compra: 2883/2026 | No. Pedido: | 4730064572
RUC/NIT: | 101653469 | Fecha de Emisión: 23.12.2026 | Moneda: | DOLARES
Cond. De Pago: | Vencimiento 210 días f.f. | Fecha de Venc.: | 21.07.2027 | Fecha de Envio: | 23.12.2026
Bodega: | MI05 | No. Envio: | 4780064374 | Incoterm: | CFR
VALOR FOB US$ 24,262.46 | -------------------------
BAYER S.A. Panama
Documento validado por Hypernova Labs, S.A con RUC 155646463-2-2017, quien es Proveedor Autorizado.`;

describe("datos de la factura comercial por reglas fijas", () => {
  it("lee la factura de Bayer Panamá con la etiqueta «No:» separada del número", () => {
    expect(datosFacturaDesdeTexto(BAYER)).toEqual({
      referencia: "0000010564", emitido_por: "Bayer S.A.", id_fiscal_emisor: "126-347-3293",
      fecha_emision: "2026-12-23", orden_compra: "2883/2026", moneda: "USD",
    });
  });
  it("guarda el N.º como viene impreso y lo compara ignorando ceros a la izquierda", () => {
    expect(mismoNumeroFactura("0000010564", "10564")).toBe(true);
    expect(mismoNumeroFactura("0000010564", "10565")).toBe(false);
    expect(numeroFacturaDifiere("10564", "0000010564")).toBe(false);
    expect(numeroFacturaDifiere("10999", "0000010564")).toBe(true);
    expect(numeroFacturaDifiere("", "0000010564")).toBe(false);
  });
  it("prefiere «Invoice No.» explícito y no confunde «No. Pedido» ni direcciones", () => {
    const t = "ACME TRADING LLC\nInvoice No.: INV-2044 | Invoice Date: 03/11/2026\nBill To: CLIENTE SRL\nCALLE 5 No.150\nPurchase Order: PO-778 | Currency: EUR";
    expect(datosFacturaDesdeTexto(t)).toEqual({ referencia: "INV-2044", emitido_por: "ACME TRADING LLC", fecha_emision: "2026-11-03", orden_compra: "PO-778", moneda: "EUR" });
  });
  it("no elige cuando la etiqueta trae números distintos", () => {
    expect(datosFacturaDesdeTexto("No: | 100200\nNo: | 100300").referencia).toBeUndefined();
  });
  it("usa la IA solo como respaldo de lo que las reglas no lograron", () => {
    expect(datosFacturaDesdeLectura({ factura_comercial: "X-1", suplidor: "Otro" }, BAYER).conIa).toEqual([]);
    const r = datosFacturaDesdeLectura({ factura_comercial: "F-900", suplidor: "Proveedor Uno" }, "texto sin etiquetas");
    expect(r.datos.referencia).toBe("F-900");
    expect(r.datos.emitido_por).toBe("Proveedor Uno");
    expect(r.conIa).toEqual(["referencia", "emitido_por"]);
  });
  it("completa solo lo vacío", () => {
    const leido = datosFacturaDesdeLectura(null, BAYER).datos;
    expect(datosFacturaParaCompletar({ referencia: "A MANO", emitido_por: "" }, leido)).toEqual({ emitido_por: "Bayer S.A.", fecha_emision: "2026-12-23", orden_compra: "2883/2026", moneda: "USD" });
  });
  it("nombra cada dato que no se pudo leer", () => {
    const faltan = datosFacturaSinLeer({ fecha_emision: "2026-12-23", moneda: "USD", valor_fob: 1, valor_total: 1 });
    expect(avisoSinLeer(faltan)).toBe("No se pudo leer: N.º de factura, Emitido por");
    expect(avisoSinLeer([])).toBe("");
  });
  it("sugiere la Orden solo con una coincidencia única", () => {
    const ordenes = [{ id: "a", numero: "202612I461", pedido_cliente: "2883-2026" }, { id: "b", numero: "202612I470", pedido_cliente: null }];
    expect(ordenPorOrdenCompra("2883/2026", ordenes)?.id).toBe("a");
    expect(ordenPorOrdenCompra("202612i470", ordenes)?.id).toBe("b");
    expect(ordenPorOrdenCompra("9999", ordenes)).toBeNull();
    expect(ordenPorOrdenCompra("2883/2026", [...ordenes, { id: "c", numero: "X", pedido_cliente: "2883/2026" }])).toBeNull();
  });
});
