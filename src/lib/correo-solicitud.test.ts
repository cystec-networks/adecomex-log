import { describe, it } from "node:test";
import assert from "node:assert/strict";
function expect(actual: unknown) {
  return {
    toBe: (v: unknown) => assert.equal(actual, v),
    toBeNull: () => assert.equal(actual, null),
    toEqual: (v: unknown) => assert.deepEqual(actual, v),
    not: { toContain: (v: string) => assert.ok(!String(actual).includes(v)) },
  };
}
import { aislarMensajeReciente, combinarDatos, extraerPorEtiquetas, camposFaltantes } from "./correo-solicitud";

const CORREO = `Favor proceder con el trámite de VUCE para la siguiente carga:
- BL: HLCULI2260908636
- ETA: 26/01/2026
- Producto: LECHE DESCREMADA LACTOGAL - VHUMANA
- Cantidad: 50MT

Saludos

---------- Forwarded message ---------
De: Otro <otro@x.com>
- BL: MSCU9999999
- Producto: QUESO
El lun, 5 ene 2026 a las 10:00, Juan escribió:
> - Cantidad: 99MT`;

describe("correo de solicitud", () => {
  it("procesa solo el mensaje nuevo con sus 4 datos", () => {
    const m = aislarMensajeReciente(CORREO);
    expect(m).not.toContain("MSCU9999999");
    expect(m).not.toContain("99MT");
    expect(extraerPorEtiquetas(m)).toEqual({
      bl_awb: "HLCULI2260908636", eta: "2026-01-26",
      producto: "LECHE DESCREMADA LACTOGAL - VHUMANA", cantidad: "50MT", cliente_nombre: null,
    });
  });
  it("corta en De:/Enviado: y From:/Sent:", () => {
    expect(aislarMensajeReciente("Hola\nDe: A\nEnviado: hoy\nviejo")).toBe("Hola");
    expect(aislarMensajeReciente("Hi\nFrom: A\nSent: today\nold")).toBe("Hi");
  });
  it("rechaza valores de IA que no están en el texto", () => {
    const d = combinarDatos(extraerPorEtiquetas("Necesito despacho de arroz"), { bl_awb: "INVENTADO123", producto: "arroz" }, "Necesito despacho de arroz");
    expect(d.bl_awb).toBeNull();
    expect(d.producto).toBe("arroz");
  });
  it("indica campos faltantes", () => {
    expect(camposFaltantes({ bl_awb: "X", eta: null, producto: "p", cantidad: null, cliente_nombre: null })).toEqual(["ETA", "Cantidad", "Cliente"]);
  });
});

import { extraerDeAsunto, fusionarAsunto } from "./correo-solicitud";
describe("asunto del correo", () => {
  it("lee BL y ETA del patrón HACER VUCE", () => {
    expect(extraerDeAsunto("HACER VUCE: BL MEDUAFV97440--ETA 26/10/2026---- DRAFT DOCS")).toEqual({ bl_awb: "MEDUAFV97440", eta: "2026-10-26" });
    expect(extraerDeAsunto("REGISTRO #202608I312 : HACER VUCE: BL MEDURT657984-- ETA 29/09/2026 -- x")).toEqual({ bl_awb: "MEDURT657984", eta: "2026-09-29" });
    expect(extraerDeAsunto("REGISTRO #202608I312 : HACER VUCE - BL: MEDURT657984 ---29/09/2026---FDP")).toEqual({ bl_awb: "MEDURT657984", eta: "2026-09-29" });
  });
  it("sin patrón no inventa", () => {
    expect(extraerDeAsunto("HACER VUCE Fwd: PROFORMA 2 CEBOLLA ROJA")).toEqual({ bl_awb: null, eta: null });
  });
  it("el asunto gana con aviso si difiere del cuerpo", () => {
    const base = { bl_awb: "AAA111222", eta: "2026-10-01", producto: null, cantidad: null, cliente_nombre: null };
    const r = fusionarAsunto(base, "HACER VUCE: BL MEDUAFV97440--ETA 26/10/2026--");
    expect(r.datos.bl_awb).toBe("MEDUAFV97440");
    expect(r.datos.eta).toBe("2026-10-26");
    expect(r.advertencias.length).toBe(2);
    const v = fusionarAsunto({ ...base, bl_awb: null, eta: null }, "HACER VUCE: BL MEDUAFV97440--ETA 26/10/2026--");
    expect(v.datos.bl_awb).toBe("MEDUAFV97440");
    expect(v.advertencias.length).toBe(0);
  });
});

import { fusionarAdjuntos, tipoAdjuntoCorreo, TIPOS_ADJUNTO_CORREO, TIPOS_SOLO_EXPEDIENTE_CORREO } from "./correo-solicitud";
describe("adjuntos del correo", () => {
  const correo = { bl_awb: "MEDUAFV97440", eta: "2026-10-26", producto: "LECHE", cantidad: null, cliente_nombre: null };
  it("el documento adjunto gana sobre asunto/cuerpo y deja aviso verificar", () => {
    const r = fusionarAdjuntos(correo, [], [{ tipo: "Bill of Lading", bl_awb: "hlcuLI2260908636", cliente_nombre: "IMANFA SRL", peso_bruto_kg: 25000 }]);
    expect(r.datos.bl_awb).toBe("HLCULI2260908636");
    expect(r.datos.eta).toBe("2026-10-26");
    expect(r.datos.cliente_nombre).toBe("IMANFA SRL");
    expect(r.datos.peso_bruto_kg).toBe(25000);
    expect(r.advertencias.length).toBe(1);
    expect(r.advertencias[0].includes("verificar: el asunto/cuerpo sugiere un valor distinto")).toBe(true);
  });
  it("un adjunto no reconocido no aporta datos", () => {
    const r = fusionarAdjuntos(correo, ["x"], [{ tipo: "Otro", bl_awb: "ZZZ999999" }]);
    expect(r.datos.bl_awb).toBe("MEDUAFV97440");
    expect(r.advertencias.length).toBe(1);
  });
  it("normaliza el tipo de documento", () => {
    expect(tipoAdjuntoCorreo("Bill of Lading")).toBe("Bill of Lading");
    expect(tipoAdjuntoCorreo("Packing List")).toBe("Lista de empaque");
    expect(tipoAdjuntoCorreo("Commercial Invoice")).toBe("Factura comercial");
    expect(tipoAdjuntoCorreo("foto de perfil")).toBe("Otro");
  });
  it("pagos de impuestos: recibo bancario/DGA y PIN de la DGA tienen su propio tipo; pagos VUCE no", () => {
    expect(tipoAdjuntoCorreo("Recibo Pago de Impuestos")).toBe("Recibo Pago de Impuestos");
    expect(tipoAdjuntoCorreo("PIN de Pago de Impuestos")).toBe("PIN de Pago de Impuestos");
    expect(tipoAdjuntoCorreo("Comprobante pago impuestos DGA")).toBe("Recibo Pago de Impuestos");
    expect(tipoAdjuntoCorreo("PIN de pago DGA")).toBe("PIN de Pago de Impuestos");
    expect(tipoAdjuntoCorreo("PIN de Pago Permiso VUCE")).toBe("Otro");
    expect(tipoAdjuntoCorreo("Recibo Pago Permiso VUCE")).toBe("Otro");
  });
  it("la constancia SIGA de origen es «Certificado de Origen DGA», nunca el certificado comercial", () => {
    expect(tipoAdjuntoCorreo("Certificado de Origen DGA")).toBe("Certificado de Origen DGA");
    expect(tipoAdjuntoCorreo("Recepción de Prueba de Origen")).toBe("Certificado de Origen DGA");
    expect(tipoAdjuntoCorreo("Certificate of Origin")).toBe("Certificado de origen");
    expect(tipoAdjuntoCorreo("Certificado de origen")).toBe("Certificado de origen");
  });
  it("el Certificado de Origen DGA solo va a un Expediente existente y nunca crea solicitud", () => {
    expect(TIPOS_SOLO_EXPEDIENTE_CORREO.includes("Certificado de Origen DGA")).toBe(true);
    // Póliza de seguro: tipo propio que va a su casilla y por sí sola nunca crea solicitud.
    expect(tipoAdjuntoCorreo("Póliza de seguro")).toBe("Póliza de seguro");
    expect(tipoAdjuntoCorreo("Certificate of Insurance")).toBe("Póliza de seguro");
    expect(tipoAdjuntoCorreo("Certificado de seguro")).toBe("Póliza de seguro");
    expect(TIPOS_SOLO_EXPEDIENTE_CORREO.includes("Póliza de seguro")).toBe(true);
    expect((TIPOS_ADJUNTO_CORREO as readonly string[]).includes("Póliza de seguro")).toBe(false);
    expect((TIPOS_ADJUNTO_CORREO as readonly string[]).includes("Certificado de Origen DGA")).toBe(false);
  });
});

describe("fecha de llegada con ceros de más", () => {
  it("«11/011/2026» se lee como 11/11/2026 y avisa del ajuste", async () => {
    const m = await import("./correo-solicitud");
    expect(m.fechaCorreo("11/011/2026")).toBe("2026-11-11");
    expect(m.extraerPorEtiquetas("Fecha de llegada 11/011/2026").eta).toBe("2026-11-11");
    expect(m.avisoFechaLlegada("Fecha de llegada 11/011/2026")?.includes("11/11/2026")).toBe(true);
  });
  it("una fecha imposible no se inventa y pide revisar", async () => {
    const m = await import("./correo-solicitud");
    expect(m.fechaCorreo("31/02/2026")).toBe(null);
    expect(m.avisoFechaLlegada("Fecha de llegada 31/02/2026")?.startsWith("ETA: no se pudo interpretar")).toBe(true);
  });
  it("una fecha normal no genera aviso", async () => {
    const m = await import("./correo-solicitud");
    expect(m.avisoFechaLlegada("Fecha estimada de llegada 25/11/2026")).toBe(null);
  });
});

describe("BL en listas de pendientes", () => {
  it("«BL original» no se toma como número de BL", async () => {
    const m = await import("./correo-solicitud");
    expect(m.extraerPorEtiquetas("Pendientes:\n-          BL original").bl_awb).toBe(null);
    expect(m.extraerPorEtiquetas("BL: MEDURT884588").bl_awb).toBe("MEDURT884588");
  });
});

describe("BL propuesto por la IA", () => {
  it("sin dígitos no se acepta aunque aparezca en el texto", async () => {
    const m = await import("./correo-solicitud");
    const vacio = { bl_awb: null, eta: null, producto: null, cantidad: null, cliente_nombre: null };
    expect(m.combinarDatos(vacio, { bl_awb: "original" }, "-  BL original").bl_awb).toBe(null);
    expect(m.combinarDatos(vacio, { bl_awb: "MEDURT884588" }, "BL MEDURT884588").bl_awb).toBe("MEDURT884588");
  });
});
