import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { fusionarAdjuntos } from "./correo-solicitud";
import { PROMPT_DOCUMENTO_IMPORTACION } from "./ocr-documento-prompt";
import { avisosClienteCorreo, consignatarioALaOrden, identificarClienteCorreo, lecturasDeAdjuntos, normalizarPartes, rncComparable, soloRazonSocial, type LecturaClienteDocumento } from "./correo-cliente-partes";

const INTERNACIONAL = { id: "int", nombre: "BIOQUIMICA INTERNACIONAL SRL", rnc: "130177554" };
const PANAMERICANA = { id: "pan", nombre: "BIOQUIMICA PANAMERICANA DE VP SRL", rnc: "130217459" };
const CLIENTES = [PANAMERICANA, INTERNACIONAL, { id: "agro", nombre: "AGRODETALLES SRL", rnc: "101000001" }];

const bl = (consignatario: unknown, notify: unknown = null): LecturaClienteDocumento => ({ nombre: "BL 261206940238.pdf", tipo: "Bill of Lading", partes: normalizarPartes({ consignatario, notify }) });
const factura = (comprador: unknown, receptor: unknown = null): LecturaClienteDocumento => ({ nombre: "Factura 10549.pdf", tipo: "Factura comercial", partes: normalizarPartes({ comprador, receptor }) });

describe("cliente del correo por papel en cada documento", () => {
  it("BL a nombre de International con factura a Panamericana: gana el BL y queda «Confirmar cliente»", () => {
    // Caso real 202612I474; la factura llega primero para probar que el orden de llegada no decide.
    const d = identificarClienteCorreo([
      factura({ nombre: "BIOQUIMICA PANAMERICANA DE VP SA", rnc: "130217459" }, { nombre: "BIOQUIMICA INTERNACIONAL SA", rnc: null }),
      bl({ nombre: "BIOQUIMICA INTERNATIONAL SA", rnc: "130177554" }),
    ], CLIENTES);
    expect(d.regla).toBe("bl");
    expect(d.elegido?.cliente?.id).toBe("int");
    expect(d.elegido?.origen).toBe("Consignatario del BL (BL 261206940238.pdf)");
    expect(d.confirmar).toBe(true);
    expect(d.opciones.map((o) => o.cliente?.id)).toEqual(["int", "pan"]);
    expect(d.opciones[1]?.origen).toBe("Facturado a, según factura (Factura 10549.pdf)");
    expect(d.facturadoA?.cliente?.id).toBe("pan");
    expect(avisosClienteCorreo(d)[0]).toMatch(/^Confirmar cliente: se propone «BIOQUIMICA INTERNATIONAL SA»/);
  });

  it("el RNC impreso gana al nombre", () => {
    const d = identificarClienteCorreo([bl({ nombre: "BIOQUIMICA PANAMERICANA", rnc: "RNC 1-30-17755-4" })], CLIENTES);
    expect(d.elegido?.cliente?.id).toBe("int");
    expect(d.elegido?.por).toBe("rnc");
    expect(d.confirmar).toBe(false);
  });

  it("nombre de un cliente y RNC de otro en el mismo BL: el RNC gana, pero si la factura confirma el nombre se propone ese; siempre «Confirmar cliente» con ambos", () => {
    // Caso real 202612I473: BL a nombre de AGRODETALLES con una nota que trae el RNC de Bioquímica; la factura es de Agrodetalles.
    const blMixto = bl({ nombre: "AGRODETALLES S.A.", rnc: "1-30-177554" });
    const solo = identificarClienteCorreo([blMixto], CLIENTES);
    expect(solo.elegido?.cliente?.id).toBe("int");
    expect(solo.confirmar).toBe(true);
    expect(solo.opciones.map((o) => o.cliente?.id)).toEqual(["int", "agro"]);
    const conFactura = identificarClienteCorreo([blMixto, factura({ nombre: "AGRODETALLES S. A.", rnc: "101000001" }, { nombre: "AGRODETALLES S. A.", rnc: "101000001" })], CLIENTES);
    expect(conFactura.elegido?.cliente?.id).toBe("agro");
    expect(conFactura.confirmar).toBe(true);
    expect(conFactura.opciones.map((o) => o.cliente?.id)).toEqual(["agro", "int"]);
    expect(conFactura.motivo).toContain("corresponden a clientes distintos");
  });

  it("un nombre que coincide pero con otro RNC impreso pide confirmación", () => {
    const d = identificarClienteCorreo([bl({ nombre: "AGRODETALLES SRL", rnc: "999888777" })], CLIENTES);
    expect(d.elegido?.cliente?.id).toBe("agro");
    expect(d.elegido?.rncDistinto).toBe(true);
    expect(d.confirmar).toBe(true);
  });

  it("variantes SA/SRL e INTERNATIONAL/INTERNACIONAL identifican al mismo cliente sin pedir confirmación", () => {
    for (const nombre of ["BIOQUIMICA INTERNATIONAL SA", "Bioquímica Internacional, S.R.L.", "BIOQUIMICA INTERNACIONAL S.A.", "BIOQUIMICA INTERNATIONAL, SRL"]) {
      const d = identificarClienteCorreo([bl({ nombre, rnc: null }), factura({ nombre: "BIOQUIMICA INTERNACIONAL SRL", rnc: "130177554" })], CLIENTES);
      expect(d.elegido?.cliente?.id, nombre).toBe("int");
      expect(d.confirmar, nombre).toBe(false);
      expect(d.opciones).toHaveLength(1);
    }
  });

  it("BL «a la orden» o a un banco: el cliente es el receptor de la factura", () => {
    for (const orden of ["TO ORDER", "TO THE ORDER OF BANCO POPULAR DOMINICANO", "A LA ORDEN", "BANCO BHD S.A.", "TO ORDER OF SHIPPER"]) {
      const d = identificarClienteCorreo([
        bl({ nombre: orden, rnc: null }, { nombre: "AGENCIA ADUANAL XYZ", rnc: null }),
        factura({ nombre: "BIOQUIMICA PANAMERICANA DE VP SA", rnc: "130217459" }, { nombre: "BIOQUIMICA INTERNACIONAL SA", rnc: "130177554" }),
      ], CLIENTES);
      expect(d.aLaOrden, orden).toBe(true);
      expect(d.regla, orden).toBe("a_la_orden");
      expect(d.elegido?.cliente?.id, orden).toBe("int");
      expect(d.elegido?.papel, orden).toBe("receptor");
      // El comprador es otra empresa: se muestra y se pide confirmar, sin bloquear.
      expect(d.confirmar, orden).toBe(true);
      expect(d.facturadoA?.cliente?.id, orden).toBe("pan");
    }
  });

  it("BL a la orden sin receptor en la factura: a quien se factura; sin factura, el notify con confirmación", () => {
    const conFactura = identificarClienteCorreo([bl({ nombre: "TO ORDER", rnc: null }), factura({ nombre: "AGRODETALLES SRL", rnc: null })], CLIENTES);
    expect(conFactura.elegido?.cliente?.id).toBe("agro");
    expect(conFactura.confirmar).toBe(false);
    const soloBl = identificarClienteCorreo([bl({ nombre: "TO ORDER", rnc: null }, { nombre: "AGRODETALLES SRL", rnc: null })], CLIENTES);
    expect(soloBl.elegido?.papel).toBe("notify");
    expect(soloBl.confirmar).toBe(true);
  });

  it("«to the order of EMPRESA» nombra a la empresa", () => {
    expect(consignatarioALaOrden("TO THE ORDER OF BIOQUIMICA INTERNATIONAL SA")).toEqual({ aLaOrden: false, nombre: "BIOQUIMICA INTERNATIONAL SA" });
    expect(consignatarioALaOrden("TO ORDER").aLaOrden).toBe(true);
  });

  it("el notify distinto (la agencia) no abre una duda cuando el BL nombra al consignatario", () => {
    const d = identificarClienteCorreo([bl({ nombre: "AGRODETALLES SRL", rnc: null }, { nombre: "ADECOMEX SRL", rnc: null })], CLIENTES);
    expect(d.elegido?.cliente?.id).toBe("agro");
    expect(d.confirmar).toBe(false);
  });

  it("sin BL se conserva el comportamiento anterior: a quien se factura, y avisa si el receptor es otro", () => {
    const igual = identificarClienteCorreo([factura({ nombre: "AGRODETALLES SRL", rnc: null })], CLIENTES);
    expect(igual.regla).toBe("factura");
    expect(igual.elegido?.cliente?.id).toBe("agro");
    expect(igual.confirmar).toBe(false);
    const distinto = identificarClienteCorreo([factura({ nombre: "BIOQUIMICA PANAMERICANA DE VP SA", rnc: null }, { nombre: "BIOQUIMICA INTERNACIONAL SA", rnc: null })], CLIENTES);
    expect(distinto.elegido?.cliente?.id).toBe("pan");
    expect(distinto.confirmar).toBe(true);
  });

  it("lecturas guardadas antes de esta regla (un solo nombre por documento) siguen eligiendo el BL primero", () => {
    const d = identificarClienteCorreo(lecturasDeAdjuntos([
      { nombre: "factura.pdf", tipo: "Factura comercial", cliente: "BIOQUIMICA PANAMERICANA DE VP SA" },
      { nombre: "bl.pdf", tipo: "Bill of Lading", cliente: "BIOQUIMICA INTERNATIONAL SA" },
      { nombre: "otro.pdf", tipo: "Otro", cliente: "CUALQUIERA" },
    ]), CLIENTES);
    expect(d.elegido?.cliente?.id).toBe("int");
    expect(d.confirmar).toBe(true);
  });

  it("cliente sin registrar: se propone el nombre leído sin inventar un cliente", () => {
    const d = identificarClienteCorreo([bl({ nombre: "EMPRESA NUEVA SRL", rnc: "123456789" })], CLIENTES);
    expect(d.elegido?.cliente).toBeNull();
    expect(d.elegido?.nombre).toBe("EMPRESA NUEVA SRL");
    expect(d.confirmar).toBe(false);
  });

  it("si la lectura copia el bloque con la dirección, se queda con la razón social", () => {
    const p = normalizarPartes({ consignatario: { nombre: "BIOQUIMICA INTERNATIONAL SA AV. MARTIN LUTHER KING JR 10 ZONA FRANCA HAINAMOSA 11807 SANTO DOMINGO ESTE REP DOMINICANA**", rnc: null } });
    expect(p?.consignatario?.nombre).toBe("BIOQUIMICA INTERNATIONAL SA");
    expect(soloRazonSocial("INDUSTRIAS SAN MIGUEL DEL CARIBE S.A.")).toBe("INDUSTRIAS SAN MIGUEL DEL CARIBE S.A.");
    expect(soloRazonSocial("SA TRADING COMPANY")).toBe("SA TRADING COMPANY");
  });

  it("sin documentos con nombre no decide nada", () => {
    expect(identificarClienteCorreo([], CLIENTES).elegido).toBeNull();
    expect(normalizarPartes({ consignatario: { nombre: "null", rnc: null } })).toBeNull();
    expect(rncComparable("RUC: 130-21745-9")).toBe("130217459");
    expect(rncComparable("12")).toBeNull();
  });

  it("el cliente decidido por tipo de documento reemplaza al «primero que llegó» sin tocar los demás datos", () => {
    const vacio = { bl_awb: null, eta: null, producto: null, cantidad: null, cliente_nombre: null };
    const adjuntos = [
      { tipo: "Factura comercial", cliente_nombre: "BIOQUIMICA PANAMERICANA DE VP SA", producto: "SERENADE", factura_comercial: "10549" },
      { tipo: "Bill of Lading", cliente_nombre: "BIOQUIMICA INTERNATIONAL SA", bl_awb: "261206940238" },
    ];
    const antes = fusionarAdjuntos(vacio, [], adjuntos).datos;
    const despues = fusionarAdjuntos(vacio, [], adjuntos, "BIOQUIMICA INTERNATIONAL SA").datos;
    expect(antes.cliente_nombre).toBe("BIOQUIMICA PANAMERICANA DE VP SA");
    expect(despues).toEqual({ ...antes, cliente_nombre: "BIOQUIMICA INTERNATIONAL SA" });
  });

  it("la lectura de empresas va aparte: el prompt compartido con Escanear BL/Factura no cambia", () => {
    expect(PROMPT_DOCUMENTO_IMPORTACION).not.toContain("'partes'");
    expect(readFileSync("src/lib/ai-ocr.server.ts", "utf8")).not.toMatch(/PROMPT_PARTES|correo-cliente-partes/);
    const lectura = readFileSync("src/lib/correo-adjunto-lectura.server.ts", "utf8");
    expect(lectura).toContain("content: tipo ? PROMPT_DOCUMENTO_IMPORTACION + INSTRUCCION_CANTIDAD : PROMPT_COMBINADO()");
    // La recepción no asigna el cliente por una elección recordada del remitente.
    expect(readFileSync("src/lib/correo-procesar.server.ts", "utf8")).not.toMatch(/clienteId\s*=\s*sugerido|por === "recordado"/);
  });
});
