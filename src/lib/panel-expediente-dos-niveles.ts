/** Presentation-only preview of the two-level Expediente detail panel (Francisco's reversible preview). */
export const CLAVE_PANEL_DOS_NIVELES = "adecomex:panel-expediente-dos-niveles:v1";
export const CLAVE_CUENTA_SOLICITUD_ORIGINAL = "expediente-solicitud-original-v1";
export const claveLocalSolicitudOriginal = (usuarioId: string) => `adecomex:expediente-solicitud-original:${usuarioId}`;

export type PreferenciaSolicitudOriginal = { abierto: boolean; actualizadoEn?: string };

export function normalizarPreferenciaSolicitudOriginal(valor: unknown, abiertoInicial = false): PreferenciaSolicitudOriginal {
  if (typeof valor === "boolean") return { abierto: valor };
  if (!valor || typeof valor !== "object") return { abierto: abiertoInicial };
  const candidato = valor as { abierto?: unknown; actualizadoEn?: unknown };
  return {
    abierto: candidato.abierto === true,
    ...(typeof candidato.actualizadoEn === "string" ? { actualizadoEn: candidato.actualizadoEn } : {}),
  };
}

const REGLAS: ReadonlyArray<readonly [RegExp, string]> = [
  // Los requisitos de campos se corrigen en Generales, aunque mencionen BL, DUA o despacho.
  [/\(Información General\)|\(Datos de importación\)|\(Descripción de mercancía\)|\(sección Declaración\)|Documentos oficiales ante DGA y VUCE|falta capturar la fecha de presentación|falta capturar el Número de despacho|falta seleccionar el Régimen Aduanero/i, "info"],
  [/Checklist de Recepción|Discrepancia de Recepción/i, "recepcion"],
  [/incidencia/i, "inc"],
  [/auditor[ií]a/i, "aud"],
  [/Seguimiento Operativo|Etapa estancada|Estado sin avance|Plazo de presentación|Presentación fuera de plazo|plazo de presentación/i, "checklist"],
  [/Resultado oficial DGA|N\.º Liquidación SIGA|PIN de pago DGA/i, "liqfinal"],
  [/Permisos pendientes|permiso\(s\) sin aprobar|Permiso VUCE por vencer/i, "permisos"],
  [/Falta adjuntar|Documentos pendientes|^(?:Factura comercial|Bill of Lading|Liquidación DGA|DUA|Certificado|Permiso VUCE|Packing List)\s*:/i, "docs"],
  [/No hay gastos|Factura en mora|factura e-?CF|cxc|honorario/i, "cost"],
  [/transport/i, "transportes"],
  [/recepci|discrepan/i, "recepcion"],
  [/liquidaci[oó]n/i, "liqfinal"],
  [/pago|cobro|factura de venta|gasto|facturar/i, "cost"],
  [/hito|checklist|seguimiento|siga|presentaci|despacho|etapa/i, "checklist"],
  [/documento|bl\b|awb|dua|factura|certificado|packing/i, "docs"],
];

/** Which detail tab lets the user resolve a warning or pending item; falls back to Generales. */
export function fichaParaAviso(texto: string): string {
  for (const [re, ficha] of REGLAS) if (re.test(texto)) return ficha;
  return "info";
}

/** Compact labels of the panel's first row; level grows only when the row does not fit (fixed order). */
export function etiquetasFilaEstado(nivel: number, cumplidos: number, total: number, alertas: number) {
  return {
    estadoConRotulo: nivel < 3,
    requisitos: `${nivel >= 1 ? "Req." : "Requisitos"} ${cumplidos}/${total}`,
    alertas: nivel >= 2 ? String(alertas) : `${alertas} ${alertas === 1 ? "alerta" : "alertas"}`,
  };
}

/** Red when anything blocks advancing; amber when there are only warnings. */
export function tonoAlertas(pendientes: number, avisos: number): "rojo" | "ambar" | null {
  if (pendientes > 0) return "rojo";
  return avisos > 0 ? "ambar" : null;
}

/** Stable row-2 abbreviation order; BL, DUA and dispatch always keep their labels. */
export function etiquetasDatos(nivel: number) {
  return { cliente: nivel < 2, puerto: nivel < 2, bl: nivel >= 1 ? "BL" : "BL/AWB", despacho: nivel >= 1 ? "Desp." : "N.º de despacho" };
}

/** Named field destinations, separate from business validation and tab-only warnings. */
export function campoParaAviso(texto: string): { seccion: string; etiqueta: string } | null {
  if (!/^Falta/i.test(texto)) return null;
  const reglas: ReadonlyArray<readonly [RegExp, string, string]> = [
    [/Fecha de Llegada Real/i, "informacion-general", "Fecha de Llegada Real"],
    [/BL.*(?:AWB|Guía)/i, "informacion-general", "BL / AWB / Guía"],
    [/País de Origen/i, "datos-importacion", "País de origen"],
    [/Peso Neto/i, "descripcion-mercancia", "Peso neto (kg)"],
    [/Peso Bruto/i, "descripcion-mercancia", "Peso bruto (kg)"],
    [/Fecha de Aprobación/i, "declaracion", "Fecha de Aprobación"],
    [/Número de despacho/i, "declaracion", "Número de despacho"],
    [/Régimen Aduanero/i, "declaracion", "Régimen Aduanero"],
    [/Declaración DUA/i, "declaracion", "Declaración DUA"],
    [/fecha de presentación/i, "declaracion", "Fecha de Presentación"],
    [/Tipo de Inspección/i, "resumen", "Tipo de Inspección"],
    [/N.º Liquidación SIGA/i, "resultado-oficial-dga", "N.º Liquidación SIGA"],
    [/Fecha de pago del PIN/i, "resultado-oficial-dga", "Fecha de pago"],
  ];
  for (const [re, seccion, etiqueta] of reglas) if (re.test(texto)) return { seccion, etiqueta };
  return null;
}
