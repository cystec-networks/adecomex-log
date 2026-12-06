/** Presentation-only preview of the two-level Expediente detail panel (Francisco's reversible preview). */
export const CLAVE_PANEL_DOS_NIVELES = "adecomex:panel-expediente-dos-niveles:v1";

const REGLAS: ReadonlyArray<readonly [RegExp, string]> = [
  [/permiso|vuce/i, "permisos"],
  [/recepci|discrepan/i, "recepcion"],
  [/transport/i, "transportes"],
  [/liquidaci[oó]n/i, "liqfinal"],
  [/pago|cobro|factura de venta|e-?cf|cxc|mora|gasto|honorario|facturar/i, "cost"],
  [/hito|checklist|seguimiento|siga|plazo|presentaci|pin|despacho|etapa|estancad/i, "checklist"],
  [/documento|bl\b|awb|dua|factura|certificado|packing/i, "docs"],
];

/** Which detail tab lets the user resolve a warning or pending item; falls back to Generales. */
export function fichaParaAviso(texto: string): string {
  for (const [re, ficha] of REGLAS) if (re.test(texto)) return ficha;
  return "info";
}
