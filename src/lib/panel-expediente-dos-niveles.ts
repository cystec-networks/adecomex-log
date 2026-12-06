/** Presentation-only preview of the two-level Expediente detail panel (Francisco's reversible preview). */
export const CLAVE_PANEL_DOS_NIVELES = "adecomex:panel-expediente-dos-niveles:v1";
export const CLAVE_CUENTA_SOLICITUD_ORIGINAL = "expediente-solicitud-original-v1";
export const claveLocalSolicitudOriginal = (usuarioId: string) => `adecomex:expediente-solicitud-original:${usuarioId}`;

export type PreferenciaSolicitudOriginal = { abierto: boolean; actualizadoEn?: string };

export function normalizarPreferenciaSolicitudOriginal(valor: unknown): PreferenciaSolicitudOriginal {
  if (typeof valor === "boolean") return { abierto: valor };
  if (!valor || typeof valor !== "object") return { abierto: false };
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
