import { describe, expect, it } from "vitest";
import { admiteVariosDocumentos, datosFacturaDesdeLectura, documentosFacturaXml, etiquetaSuplidor, facturasComerciales, textoPedidosSuplidores } from "./facturas-comerciales";
import { ubicarDocumentosExpediente } from "./correo-expediente";
import { construirObservaciones, normalizarRemarkSiga } from "./observaciones-expediente";
import { buildImportDUAXml } from "./siga-xml";

const F = (referencia: string, emitido_por: string, orden_numero: string | null = null, created_at = "2026-12-01") =>
  ({ tipo: "Factura comercial", storage_path: `x/${referencia}.pdf`, referencia, emitido_por, orden_numero, created_at });
const tres = [F("A-100", "Suplidor Uno LLC", "202612I401", "2026-12-01"), F("B-200", "Suplidor Dos SA", null, "2026-12-02"), F("C-300", "Suplidor Tres BV", "202612I403", "2026-12-03")];
const broker: any = { brokerName: "ADECOMEX", brokerTel: "809", brokerEmail: "a@b.do" };

describe("facturas comerciales de un Expediente consolidado", () => {
  it("lista solo facturas comerciales, de la más antigua a la más reciente", () => {
    const docs = [tres[2]!, { tipo: "Bill of Lading", storage_path: "bl.pdf" }, tres[0]!, { tipo: "Factura comercial", storage_path: null }];
    expect(facturasComerciales(docs).map((d) => (d as any).referencia)).toEqual(["A-100", "C-300"]);
  });
  it("Suplidor muestra «Varios (N)» con más de un suplidor y el guardado en los demás casos", () => {
    expect(etiquetaSuplidor("Suplidor Uno LLC", tres)).toEqual({ texto: "Varios (3)", varios: ["Suplidor Uno LLC", "Suplidor Dos SA", "Suplidor Tres BV"] });
    expect(etiquetaSuplidor("CL TRADING LLC", [F("250", "CL Trading LLC"), F("251", "CL TRADING LLC")]).texto).toBe("CL TRADING LLC");
    expect(etiquetaSuplidor("VHUMANA S A", [{ tipo: "Factura comercial", storage_path: "a.pdf" }, { tipo: "Factura comercial", storage_path: "b.pdf" }]).texto).toBe("VHUMANA S A");
  });
  it("Observaciones: pedidos (Orden o, si falta, factura) y suplidores", () => {
    expect(textoPedidosSuplidores(tres)).toBe("PED. 202612I401-B-200-202612I403, Suplidor Uno LLC, Suplidor Dos SA, Suplidor Tres BV");
    expect(textoPedidosSuplidores(tres, "factura")).toBe("PED. A-100-B-200-C-300, Suplidor Uno LLC, Suplidor Dos SA, Suplidor Tres BV");
    expect(textoPedidosSuplidores([])).toBe("");
  });
  it("PED.: primero el PO del cliente de la Orden, luego el número de la Orden y por último la factura", () => {
    const f = [
      { ...F("A-100", "Uno"), orden_numero: null, ordenes: { numero: "202612I401", pedido_cliente: "PO-7781" } },
      { ...F("B-200", "Dos"), orden_numero: null, ordenes: { numero: "202612I402", pedido_cliente: " " } },
      F("C-300", "Tres"),
    ];
    expect(textoPedidosSuplidores(f)).toBe("PED. PO-7781-202612I402-C-300, Uno, Dos, Tres");
  });
  it("elimina pedidos repetidos aunque cambien las barras o los guiones", () => {
    const f = [
      { ...F("10564", "Bayer S.A."), ordenes: { numero: "O1", pedido_cliente: "2883/2026" } },
      { ...F("10565", "Bayer S.A."), ordenes: { numero: "O2", pedido_cliente: "2883-2026" } },
      { ...F("10566", "Bayer S.A."), ordenes: { numero: "O3", pedido_cliente: " 2883 / 2026 " } },
    ];
    expect(textoPedidosSuplidores(f)).toBe("PED. 2883/2026, Bayer S.A.");
  });
  it("el texto de pedidos reemplaza a EMB. y FACTURA; sin él, el texto de siempre", () => {
    const e = { tipo_carga: "FCL", contenedores: "1X40", descripcion: "500 cajas", embarcador: "Suplidor Uno LLC" };
    expect(normalizarRemarkSiga(construirObservaciones({ ...e, pedidos_suplidores: "PED. a-b-c, Suplidor 1, Suplidor 2" }, "A-100", "E1")))
      .toBe("FCL 1X40 STC: 500 CAJAS, PED. A-B-C, SUPLIDOR 1, SUPLIDOR 2, EXP.: E1.");
    expect(construirObservaciones(e, "A-100", "E1")).toBe("FCL 1X40 STC: 500 cajas, EMB.: Suplidor Uno LLC, FACTURA A-100, EXP.: E1.");
  });
  it("lectura automática: N.º de factura y suplidor sin inventar", () => {
    expect(datosFacturaDesdeLectura({ numero_documento: " FA26-1 ", suplidor: "ACME  Corp" })).toEqual({ referencia: "FA26-1", emitido_por: "ACME Corp" });
    expect(datosFacturaDesdeLectura({})).toEqual({ referencia: null, emitido_por: null });
  });
});

describe("XML de la DGA: un documento por factura", () => {
  const base: any = { numero: "E1", bl_awb: "BL1", factura_comercial: "A-100", suplidor: "Suplidor Uno LLC", numero_vuce: "TRM-1", clientes: { nombre: "Cliente" } };
  const contar = (xml: string, codigo: string) => xml.split(`<RequiredDocumentCode>${codigo}</RequiredDocumentCode>`).length - 1;
  it("tres facturas de tres suplidores: tres documentos RDOC-001, un BL y un permiso", () => {
    const xml = buildImportDUAXml({ ...base, facturasComerciales: tres }, [], broker, { vuceDocCode: "RDOC-099" });
    expect(contar(xml, "RDOC-001")).toBe(3);
    expect(contar(xml, "RDOC-010-R1-1")).toBe(1);
    expect(contar(xml, "RDOC-099")).toBe(1);
    for (const f of tres) {
      expect(xml).toContain(`<RequiredDocumentNo>${f.referencia}</RequiredDocumentNo>`);
      expect(xml).toContain(`<BizDocIssuerName>${f.emitido_por}</BizDocIssuerName>`);
    }
    expect(xml).toContain("<CommercialInvoiceno>A-100</CommercialInvoiceno>");
  });
  it("Expediente existente sin datos por factura: el mismo documento único de siempre", () => {
    const antes = buildImportDUAXml(base, [], broker, {});
    const conDocsSinDatos = buildImportDUAXml({ ...base, facturasComerciales: [{ tipo: "Factura comercial", storage_path: "a.pdf" }, { tipo: "Factura comercial", storage_path: "b.pdf" }] }, [], broker, {});
    expect(conDocsSinDatos).toBe(antes);
    expect(contar(antes, "RDOC-001")).toBe(1);
    expect(documentosFacturaXml([])).toEqual([]);
  });
});

describe("Checklist por correo: varias facturas comerciales", () => {
  it("la Factura comercial admite varias; las demás casillas siguen siendo únicas", () => {
    expect(admiteVariosDocumentos("Factura comercial")).toBe(true);
    expect(admiteVariosDocumentos("Bill of Lading")).toBe(false);
  });
  it("otra factura para un Expediente que ya tiene una se adjunta, sin esperar decisión", () => {
    const r = ubicarDocumentosExpediente(
      [{ tipo: "Factura comercial", hash: "b" }, { tipo: "Factura comercial", hash: "c" }, { tipo: "Bill of Lading", hash: "bl2" }],
      [{ id: "d1", tipo: "Factura comercial", storage_path: "a.pdf", file_hash: "a" }, { id: "d2", tipo: "Bill of Lading", storage_path: "bl.pdf", file_hash: "bl" }]);
    expect(r.map((x) => x.accion)).toEqual(["insertar", "insertar", "conflicto"]);
  });
  it("la misma factura reenviada no se duplica", () => {
    const r = ubicarDocumentosExpediente([{ tipo: "Factura comercial", hash: "a" }], [{ id: "d1", tipo: "Factura comercial", storage_path: "a.pdf", file_hash: "a" }]);
    expect(r[0]!.accion).toBe("duplicado");
  });
});
