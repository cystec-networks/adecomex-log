import { describe, expect, it } from "vitest";
import {
  avisosLectura, blComparable, contrastarConQr, contrastarQrConCuenta, puedeAdjuntarFactura, rutaFacturaCxp, duplicadosFactura, firmaComparable, leerQrFactura, limpiarNcf, ncfValido,
  nombresProveedorPorRnc, normalizarLecturaFactura, notasDesdeLectura, numeroFactura, type CuentaExistente,
} from "./factura-proveedor";

// Respuestas reales del lector (13/12/2026) y contenido real de los QR de las dos facturas.
const SITRAPUS = {
  emisor_nombre: "SITRAPUS", emisor_rnc: "401502097", comprador_nombre: "ADECOMEX.", comprador_rnc: "130481301",
  encf: "E310000000247", numero_interno: "239830", fecha_emision_literal: "20/11/2026", fecha_vencimiento_pago_literal: "20/11/2026",
  fecha_vigencia_encf_literal: "31-12-2027", condiciones_pago: "COMPRA A CREDITO", dias_credito: 0, moneda_factura: "DOP",
  subtotal: 7000.0, descuento: 0.0, itbis: null, total: 7000.0, equivalencias_informativas: null,
  concepto: "SERVICIO DE TRANSPORTE 4 - PALETAS DESDE MARITIMA HASTA BIOAGRO Y AGRO DETALLE A RAZON DE....",
  lineas: [{ descripcion: "SERVICIO DE TRANSPORTE", cantidad: 1.0, precio_unitario: 7000.0, total: 7000.0 }],
  contenedores: [], bls: ["B/L-INCO-78091126", "B/L-INCO-78061126"], codigo_seguridad: "PDVaXI", fecha_firma_literal: "20-11-2026 14:24:38",
};
const QR_SITRAPUS = "https://ecf.dgii.gov.do/ecf/consultatimbre?rncemisor=401502097&rnccomprador=130481301&encf=E310000000247&fechaemision=20-11-2026&montototal=7000.00&fechafirma=20-11-2026%2014:24:38&codigoseguridad=PDVaXl";
const ASOCAPU = {
  emisor_nombre: "ASOCAPU", emisor_rnc: "430327001", comprador_nombre: "ADECOMEX S R L", comprador_rnc: "130481301",
  encf: "E310000000042", numero_interno: "SA_1113524", fecha_emision_literal: "27-11-26", fecha_vencimiento_pago_literal: "27-12-26",
  fecha_vigencia_encf_literal: null, condiciones_pago: null, dias_credito: null, moneda_factura: "DOP",
  subtotal: 161920.0, descuento: 0.0, itbis: 0.0, total: 161920.0,
  equivalencias_informativas: "Tasa: RD$59.97 / $1 USD | ≈ USD: $2,700.18 | ≈ EUR: €2,460.21", estado_impreso: "Pendiente",
  concepto: "E TRANSPORTE DE CONTENEDORES (EBC6G2UCK8C)",
  lineas: [{ descripcion: "E TRANSPORTE DE CONTENEDORES (EBC6G2UCK8C)", cantidad: 11, precio_unitario: 14720.0, total: 161920.0 }],
  contenedores: ["FTAU1595304", "HLBU1046232", "HLXU1185425", "UACU3461981", "UETU2291930", "GAOU2456109", "MSCU6588916", "MSMU3625889", "SEGU2924790", "TCLU7397454", "MSKU5950887"],
  bls: [], codigo_seguridad: "U7EdIG", fecha_firma_literal: "27/11/2026 17:42:04",
};
const QR_ASOCAPU = "https://ecf.dgii.gov.do/ecf/ConsultaTimbre?rncemisor=430327001&rnccomprador=130481301&encf=E310000000042&fechaemision=27-11-2026&montototal=161920.00&fechafirma=27-11-2026+17%3A42%3A04&codigoseguridad=U7EdIG";

const leer = (cruda: unknown, qr: string | null) => {
  const r = contrastarConQr(normalizarLecturaFactura(cruda), leerQrFactura(qr));
  return { lectura: r.lectura, avisos: [...r.avisos, ...avisosLectura(r.lectura)] };
};
const codigos = (a: { codigo: string }[]) => a.map((x) => x.codigo);

describe("caso fijo SITRAPUS (foto)", () => {
  const { lectura: l, avisos } = leer(SITRAPUS, QR_SITRAPUS);
  it("separa comprobante, número interno, vencimiento de pago y vigencia del e-NCF", () => {
    expect(l.proveedor_nombre).toBe("SITRAPUS");
    expect(l.proveedor_rnc).toBe("401502097");
    expect(l.comprador_rnc).toBe("130481301");
    expect(l.ncf_proveedor).toBe("E310000000247");
    expect(l.numero_factura).toBe("239830");
    expect(l.fecha_factura).toBe("2026-11-20");
    expect(l.fecha_vencimiento).toBe("2026-11-20");
    expect(l.vigencia_ncf).toBe("2027-12-31");
    expect(l.fecha_factura_impresa).toBe("20/11/2026");
    expect(l.dias_credito).toBe(0);
  });
  it("lee importes en pesos, sin ITBIS, y los BL sin el prefijo impreso", () => {
    expect(l.moneda).toBe("DOP");
    expect([l.subtotal, l.descuento, l.itbis, l.monto_total]).toEqual([7000, 0, null, 7000]);
    expect(l.bls).toEqual(["INCO-78091126", "INCO-78061126"]);
    expect(l.bls.map(blComparable)).toEqual(["INCO78091126", "INCO78061126"]);
    expect(l.contenedores).toEqual([]);
  });
  it("el QR corrige el código de seguridad y lo avisa; nada más difiere", () => {
    expect(l.codigo_seguridad).toBe("PDVaXl");
    expect(l.fecha_firma_impresa).toBe("20-11-2026 14:24:38");
    expect(codigos(avisos.filter((a) => a.nivel !== "nota"))).toEqual(["qr_codigo_seguridad"]);
  });
  it("no confunde el vencimiento de pago con la vigencia aunque el lector los cruce", () => {
    const cruzado = leer({ ...SITRAPUS, fecha_vencimiento_pago_literal: "31-12-2027" }, QR_SITRAPUS);
    expect(codigos(cruzado.avisos)).toContain("vencimiento_es_vigencia");
  });
});

describe("caso fijo ASOCAPU (PDF con texto)", () => {
  const { lectura: l, avisos } = leer(ASOCAPU, QR_ASOCAPU);
  it("convierte fechas con año de dos dígitos como día/mes/año y conserva lo impreso", () => {
    expect(l.fecha_factura).toBe("2026-11-27");
    expect(l.fecha_vencimiento).toBe("2026-12-27");
    expect(l.fecha_factura_impresa).toBe("27-11-26");
    expect(l.fecha_vencimiento_impresa).toBe("27-12-26");
  });
  it("toma el total en pesos y nunca el equivalente en USD o EUR", () => {
    expect(l.moneda).toBe("DOP");
    expect(l.monto_total).toBe(161920);
    expect(l.itbis).toBe(0);
    expect(codigos(avisos)).toContain("equivalencias");
  });
  it("lee los 11 contenedores, el número interno y no guarda el estado del proveedor", () => {
    expect(l.contenedores).toHaveLength(11);
    expect(l.contenedores).toContain("MSKU5950887");
    expect(l.numero_factura).toBe("SA_1113524");
    expect(l.ncf_proveedor).toBe("E310000000042");
    expect(JSON.stringify(l)).not.toMatch(/Pendiente/i);
  });
  it("el QR coincide con el texto: sin alertas ni avisos", () => {
    expect(l.codigo_seguridad).toBe("U7EdIG");
    expect(avisos.filter((a) => a.nivel !== "nota")).toEqual([]);
    expect(codigos(avisos)).toContain("qr_coincide");
  });
  it("arma las notas con concepto y contenedores", () => {
    expect(notasDesdeLectura(l)).toMatch(/^E TRANSPORTE DE CONTENEDORES .* · Contenedores \(11\): FTAU1595304, /);
  });
});

describe("variantes simuladas", () => {
  it("comprador distinto de ADECOMEX: alerta", () => {
    const { avisos } = leer({ ...ASOCAPU, comprador_nombre: "OTRA EMPRESA SRL", comprador_rnc: "101-00000-1" }, null);
    expect(avisos.find((a) => a.codigo === "comprador_distinto")?.nivel).toBe("alerta");
    expect(codigos(avisos)).toContain("sin_qr");
  });
  it("comprador sin leer: aviso para confirmar", () => {
    expect(codigos(leer({ ...ASOCAPU, comprador_rnc: null }, null).avisos)).toContain("comprador_sin_leer");
  });
  it("el RNC de ADECOMEX nunca queda como proveedor", () => {
    const { lectura, avisos } = leer({ ...ASOCAPU, emisor_rnc: "130481301" }, null);
    expect(lectura.proveedor_rnc).toBeNull();
    expect(codigos(avisos)).toContain("emisor_adecomex");
  });
  it("e-NCF mal formado: alerta de formato (el caso real de TR-000078, con dos ceros menos)", () => {
    expect(ncfValido("E3100000042")).toBe(false);
    expect(ncfValido("E310000000042")).toBe(true);
    expect(ncfValido("B0100010558")).toBe(true);
    expect(codigos(leer({ ...ASOCAPU, encf: "E3100000042" }, null).avisos)).toContain("ncf_formato");
  });
  it("quita los ceros de relleno del comprobante y no repite el comprobante como número interno", () => {
    expect(limpiarNcf("00000000B0100009352")).toBe("B0100009352");
    expect(normalizarLecturaFactura({ ...ASOCAPU, numero_interno: "E310000000042" }).numero_factura).toBeNull();
  });
  it("total en dólares reales: la moneda es USD y el QR en pesos no lo reemplaza", () => {
    const { lectura, avisos } = leer({ ...ASOCAPU, moneda_factura: "USD", subtotal: 2700.18, total: 2700.18, equivalencias_informativas: null }, QR_ASOCAPU);
    expect(lectura.moneda).toBe("USD");
    expect(lectura.monto_total).toBe(2700.18);
    expect(codigos(avisos)).toContain("qr_total_moneda");
  });
  it("QR distinto del texto: manda el QR y se avisa cada diferencia", () => {
    const { lectura, avisos } = leer({ ...ASOCAPU, encf: "E310000000043", total: 161290, subtotal: 161290, emisor_rnc: "430327007", fecha_emision_literal: "28-11-26" }, QR_ASOCAPU);
    expect(lectura.ncf_proveedor).toBe("E310000000042");
    expect(lectura.monto_total).toBe(161920);
    expect(lectura.proveedor_rnc).toBe("430327001");
    expect(lectura.fecha_factura).toBe("2026-11-27");
    expect(codigos(avisos)).toEqual(expect.arrayContaining(["qr_encf", "qr_total", "qr_rnc_emisor", "qr_fecha_emision"]));
  });
  it("un QR que no es de la DGII no cuenta", () => {
    expect(leerQrFactura("https://ejemplo.com/?encf=E310000000042&rncemisor=1")).toBeNull();
    expect(leerQrFactura("texto suelto")).toBeNull();
    expect(leerQrFactura(QR_ASOCAPU)?.fecha_firma_impresa).toBe("27-11-2026 17:42:04");
  });
  it("la firma se compara sin importar el separador", () => {
    expect(firmaComparable("27/11/2026 17:42:04")).toBe(firmaComparable("27-11-2026 17:42:04"));
  });
  it("importes que no cuadran y fechas imposibles: aviso, nunca invención", () => {
    const { lectura, avisos } = leer({ ...ASOCAPU, itbis: 29145.6, fecha_emision_literal: "31/02/2026", fecha_vencimiento_pago_literal: "13/27/26" }, null);
    expect(lectura.fecha_factura).toBeNull();
    expect(lectura.fecha_vencimiento).toBeNull();
    expect(codigos(avisos)).toEqual(expect.arrayContaining(["no_cuadra", "fecha_ilegible", "vencimiento_ilegible"]));
  });
  it("día y mes ambiguos se leen siempre como día/mes", () => {
    expect(normalizarLecturaFactura({ fecha_emision_literal: "03/11/26" }).fecha_factura).toBe("2026-11-03");
  });
  it("lee importes escritos como texto", () => {
    expect(numeroFactura("RD$ 161,920.00")).toBe(161920);
    expect(numeroFactura("7000,5")).toBe(7000.5); expect(numeroFactura("7,000.50")).toBe(7000.5);
    expect(numeroFactura("")).toBeNull();
  });
});

describe("duplicados y proveedor por RNC", () => {
  const fila = (id: string, o: Partial<CuentaExistente>): CuentaExistente => ({
    id, proveedor_nombre: "ASOCAPU", proveedor_rnc: "430327001", ncf_proveedor: "E310000000042", numero_factura: "SA_1113524",
    fecha_factura: "2026-11-27", monto_total: 161920, moneda: "DOP", estado: "pagado", ...o,
  });
  it("avisa por mismo e-NCF y mismo RNC, no por otro proveedor ni por otra factura", () => {
    const existentes = [fila("a", {}), fila("b", { proveedor_rnc: "401502097" }), fila("c", { ncf_proveedor: "E310000000043" }), fila("d", { proveedor_rnc: null })];
    const r = duplicadosFactura({ ncf: "e310000000042", rnc: "430-32700-1" }, existentes);
    expect(r.porComprobante.map((e) => e.id)).toEqual(["a", "d"]);
  });
  it("al editar no se avisa contra la propia cuenta", () => {
    expect(duplicadosFactura({ ncf: "E310000000042", rnc: "430327001" }, [fila("a", {})], "a").porComprobante).toEqual([]);
  });
  it("avisa de archivo idéntico aunque el comprobante sea otro", () => {
    const r = duplicadosFactura({ ncf: "E310000000099", rnc: "430327001", sha256: "abc" }, [fila("a", { factura_archivo_sha256: "abc" })]);
    expect(r.porComprobante).toEqual([]);
    expect(r.porArchivo.map((e) => e.id)).toEqual(["a"]);
  });
  it("sugiere el nombre más usado antes para ese RNC y ofrece el impreso", () => {
    const largo = "ASOCIACION DE CAMIONEROS Y FURGONEROS PUERTO CAUCEDO";
    const r = nombresProveedorPorRnc([
      { proveedor_nombre: largo, created_at: "2026-11-01" }, { proveedor_nombre: largo, created_at: "2026-11-02" },
      { proveedor_nombre: "ASOCAPU", created_at: "2026-12-13" },
    ], "Asocapu");
    expect(r.sugerido).toBe(largo);
    expect(r.opciones).toEqual([largo, "ASOCAPU"]);
    expect(nombresProveedorPorRnc([], "SITRAPUS")).toEqual({ sugerido: "SITRAPUS", opciones: ["SITRAPUS"] });
  });
});

describe("adjuntar la factura después (sin IA)", () => {
  const cuenta = { proveedor_rnc: "430327001", ncf_proveedor: "E310000000042", fecha_factura: "2026-11-27", monto_total: 161920, moneda: "DOP" };
  const qr = leerQrFactura(QR_ASOCAPU);

  it("el QR que coincide con la cuenta guardada solo deja una nota", () => {
    expect(contrastarQrConCuenta(cuenta, qr)).toEqual([expect.objectContaining({ nivel: "nota", codigo: "qr_coincide" })]);
    expect(contrastarQrConCuenta({ ...cuenta, proveedor_rnc: "430-32700-1", monto_total: "161920.00" }, qr).map((a) => a.codigo)).toEqual(["qr_coincide"]);
  });

  it("avisa de cada diferencia entre el QR y la cuenta guardada", () => {
    // Caso real: TR-000078 tiene el comprobante con dos ceros menos.
    const a = contrastarQrConCuenta({ ...cuenta, ncf_proveedor: "E3100000042", monto_total: 27600, fecha_factura: "2026-12-05" }, qr);
    expect(a.map((x) => x.codigo)).toEqual(["cuenta_encf", "cuenta_fecha_emision", "cuenta_total"]);
    expect(a.every((x) => x.nivel === "alerta")).toBe(true);
    expect(a[0]?.texto).toContain("E3100000042");
    expect(a[0]?.texto).toContain("E310000000042");
    expect(a[1]?.texto).toContain("05/12/2026");
    expect(a[1]?.texto).toContain("27/11/2026");
  });

  it("factura de otro proveedor o de otro comprador: alerta", () => {
    expect(contrastarQrConCuenta(cuenta, leerQrFactura(QR_SITRAPUS)).map((x) => x.codigo)).toEqual(["cuenta_rnc_emisor", "cuenta_encf", "cuenta_fecha_emision", "cuenta_total"]);
    const otro = leerQrFactura(QR_ASOCAPU.replace("rnccomprador=130481301", "rnccomprador=101010101"));
    expect(contrastarQrConCuenta(cuenta, otro).map((x) => x.codigo)).toEqual(["comprador_distinto"]);
  });

  it("dato que falta en la cuenta o cuenta en otra moneda: aviso, no alerta", () => {
    const a = contrastarQrConCuenta({ ...cuenta, proveedor_rnc: null, moneda: "USD", monto_total: 2700.18 }, qr);
    expect(a.map((x) => [x.codigo, x.nivel])).toEqual([["cuenta_sin_rnc_emisor", "aviso"], ["cuenta_total_moneda", "aviso"]]);
  });

  it("sin QR legible no hay contraste y se dice", () => {
    expect(contrastarQrConCuenta(cuenta, null)).toEqual([expect.objectContaining({ nivel: "nota", codigo: "sin_qr" })]);
    expect(contrastarQrConCuenta(cuenta, leerQrFactura("https://example.com/?encf=E310000000042"))[0]?.codigo).toBe("sin_qr");
  });

  it("solo adjuntan los roles que el almacén de documentos acepta", () => {
    expect(puedeAdjuntarFactura(["admin"])).toBe(true);
    expect(puedeAdjuntarFactura(["finanzas", "operaciones"])).toBe(true);
    expect(puedeAdjuntarFactura(["finanzas"])).toBe(false);
    expect(puedeAdjuntarFactura(["contabilidad", "vendedor"])).toBe(false);
    expect(puedeAdjuntarFactura(undefined)).toBe(false);
  });

  it("la ruta queda en la carpeta de la cuenta y un reemplazo no pisa el archivo anterior", () => {
    expect(rutaFacturaCxp("abc", "05-12-2026 FACTURA ASOCAPU Nº 112.pdf")).toBe("cuentas-por-pagar/abc/05-12-2026_FACTURA_ASOCAPU_N_112.pdf");
    expect(rutaFacturaCxp("abc", "f.pdf", 1700000000000)).toBe("cuentas-por-pagar/abc/1700000000000-f.pdf");
  });
});
