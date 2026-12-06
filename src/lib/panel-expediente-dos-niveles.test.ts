import { describe, expect, it } from "vitest";
import { campoParaAviso, etiquetasFilaEstado, fichaParaAviso, normalizarPreferenciaSolicitudOriginal, tonoAlertas } from "./panel-expediente-dos-niveles";

describe("destinos de los avisos del panel en dos niveles", () => {
  it.each([
    ["Falta el BL / AWB / Guía (Información General)", "info"],
    ["Falta la Fecha de Llegada Real (Información General)", "info"],
    ["Falta el País de Origen (Datos de importación)", "info"],
    ["Falta el Peso Neto (Descripción de mercancía)", "info"],
    ["Falta la Declaración DUA (sección Declaración)", "info"],
    ["Falta capturar el Número de despacho", "info"],
    ["Falta seleccionar el Régimen Aduanero", "info"],
    ["Falta definir el Tipo de Inspección (sección Declaración)", "info"],
    ["Falta capturar la fecha de presentación", "info"],
    ["Falta la Fecha de Aprobación del Número de despacho (Documentos oficiales ante DGA y VUCE)", "info"],
    ["Checklist de Recepción incompleto: Factura comercial", "recepcion"],
    ["Discrepancia de Recepción crítica: 1 pendiente(s)", "recepcion"],
    ["Falta adjuntar Factura comercial y Bill of Lading para Presentado", "docs"],
    ["Documentos pendientes: Factura comercial, Bill of Lading", "docs"],
    ["Factura comercial: pendiente", "docs"],
    ["Liquidación DGA: observado", "docs"],
    ["Permiso VUCE: pendiente", "docs"],
    ["Falta el N.º Liquidación SIGA (Resultado oficial DGA)", "liqfinal"],
    ["Falta la Fecha de pago del PIN de DGA (Resultado oficial DGA)", "liqfinal"],
    ["PIN de pago DGA: Vence en 2 horas", "liqfinal"],
    ["Permisos pendientes de aprobación: 2", "permisos"],
    ["2 permiso(s) sin aprobar (ej. PER-123 - solicitado)", "permisos"],
    ["Permiso VUCE por vencer: 1 (próximos 15 días)", "permisos"],
    ["No hay gastos operativos registrados en el expediente", "cost"],
    ["Factura en mora: 1 sin pago registrado", "cost"],
    ["No hay una factura e-CF vinculada al expediente", "cost"],
    ["Falta marcar «Factura de venta enviada al cliente» (Seguimiento Operativo)", "checklist"],
    ["Plazo de presentación vencido desde 01/12/2026 (2 días hábiles transcurridos)", "checklist"],
    ["Presentación fuera de plazo (2 días hábiles de retraso)", "checklist"],
    ["Etapa estancada: Recibido · llegada hace 8 días", "checklist"],
    ["Estado sin avance: Recibido · llegada en 2 días", "checklist"],
  ])("%s → %s", (texto, ficha) => {
    expect(fichaParaAviso(texto)).toBe(ficha);
  });
});

describe("preferencia de Datos de la Solicitud Original", () => {
  it("Información general inicia abierta sin preferencia propia", () => {
    expect(normalizarPreferenciaSolicitudOriginal(null, true)).toEqual({ abierto: true });
  });
  it("cada tarjeta conserva su elección aunque difiera de su valor inicial", () => {
    expect(normalizarPreferenciaSolicitudOriginal({ abierto: false }, true)).toEqual({ abierto: false });
    expect(normalizarPreferenciaSolicitudOriginal({ abierto: true }, false)).toEqual({ abierto: true });
  });
  it("inicia plegada cuando no hay preferencia", () => {
    expect(normalizarPreferenciaSolicitudOriginal(null)).toEqual({ abierto: false });
  });

  it("conserva una elección desplegada y su fecha", () => {
    expect(normalizarPreferenciaSolicitudOriginal({ abierto: true, actualizadoEn: "2026-12-06T20:00:00Z" })).toEqual({ abierto: true, actualizadoEn: "2026-12-06T20:00:00Z" });
  });

  it("migra el valor booleano anterior sin abrir valores inválidos", () => {
    expect(normalizarPreferenciaSolicitudOriginal(true)).toEqual({ abierto: true });
    expect(normalizarPreferenciaSolicitudOriginal({ abierto: "sí" })).toEqual({ abierto: false });
  });
});

it("fila de estado abrevia en orden fijo", () => {
  expect(etiquetasFilaEstado(0, 0, 16, 3)).toEqual({ estadoConRotulo: true, requisitos: "Requisitos 0/16", alertas: "3 alertas" });
  expect(etiquetasFilaEstado(1, 0, 16, 3).requisitos).toBe("Req. 0/16");
  expect(etiquetasFilaEstado(1, 0, 16, 3).alertas).toBe("3 alertas");
  expect(etiquetasFilaEstado(2, 0, 16, 3).alertas).toBe("3");
  expect(etiquetasFilaEstado(2, 0, 16, 3).estadoConRotulo).toBe(true);
  expect(etiquetasFilaEstado(3, 0, 16, 3).estadoConRotulo).toBe(false);
  expect(etiquetasFilaEstado(0, 0, 16, 1).alertas).toBe("1 alerta");
});
it("alertas rojas con pendientes, ámbar solo con avisos", () => {
  expect(tonoAlertas(1, 2)).toBe("rojo");
  expect(tonoAlertas(0, 2)).toBe("ambar");
  expect(tonoAlertas(0, 0)).toBeNull();
});

describe("accesos a campos sin modificar validaciones", () => {
  it.each([
    ["Falta la Fecha de Llegada Real (Información General)", "informacion-general", "Fecha de Llegada Real"],
    ["Falta el BL / AWB / Guía (Información General)", "informacion-general", "BL / AWB / Guía"],
    ["Falta el País de Origen (Datos de importación)", "datos-importacion", "País de origen"],
    ["Falta el Peso Neto (Descripción de mercancía)", "descripcion-mercancia", "Peso neto (kg)"],
    ["Falta la Fecha de Aprobación del Número de despacho", "declaracion", "Fecha de Aprobación"],
  ])("%s apunta al campo", (texto, seccion, etiqueta) => {
    expect(campoParaAviso(texto)).toEqual({ seccion, etiqueta });
  });
  it("un aviso documental abre la ficha, no un campo coincidente", () => {
    expect(campoParaAviso("Documentos pendientes: Bill of Lading")).toBeNull();
  });
  it("conserva los destinos de las pestañas ocultas", () => {
    expect(fichaParaAviso("Incidencia abierta")).toBe("inc");
    expect(fichaParaAviso("Auditoría pendiente de revisión")).toBe("aud");
    expect(fichaParaAviso("Checklist de Recepción incompleto")).toBe("recepcion");
    expect(fichaParaAviso("Liquidación pendiente")).toBe("liqfinal");
  });
});
