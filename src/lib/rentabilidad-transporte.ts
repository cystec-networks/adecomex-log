/**
 * Rentabilidad del Expediente con el ingreso de sus Transportes en línea aparte.
 *
 * Regla (Francisco López, 26/12/2026): cada renglón de factura tiene un solo dueño (el Transporte).
 * El cálculo vive en la vista `v_rentabilidad_expediente_transporte`: suma al Expediente del Transporte
 * lo asignado a sus TR, descuenta lo que ya figure como cobro de esa misma factura en el mismo
 * Expediente y cede lo cobrado en otro Expediente. Aquí solo se arma el texto que se muestra.
 */

export type TransporteVia = { transporte: string; neto: number };
export type TransporteCompartido = { transporte: string; expediente: string; monto: number };

/** Visibilidad de Rentabilidad, sin conceder acceso a otras pantallas. */
export function puedeVerRentabilidad(roles: readonly string[]): boolean {
  return roles.some((role) => role === "admin" || role === "finanzas");
}

const num = (v: unknown) => {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
};
const texto = (v: unknown) => (typeof v === "string" ? v : "");
const lista = (v: unknown): Record<string, unknown>[] =>
  Array.isArray(v) ? v.filter((x): x is Record<string, unknown> => !!x && typeof x === "object") : [];

/** Transportes que aportan ingreso todavía no contado en los cobros del Expediente. */
export function transportesVia(json: unknown): TransporteVia[] {
  return lista(json)
    .map((x) => ({ transporte: texto(x["transporte"]), neto: num(x["neto"]) }))
    .filter((x) => x.transporte && Math.abs(x.neto) >= 0.005);
}

export function transportesCompartidos(json: unknown): TransporteCompartido[] {
  return lista(json)
    .map((x) => ({ transporte: texto(x["transporte"]), expediente: texto(x["expediente"]), monto: num(x["monto"]) }))
    .filter((x) => x.transporte && x.expediente);
}

/** «Transporte (vía TR-000047)»; con varios, separados por coma. */
export function etiquetaTransporteVia(via: readonly TransporteVia[]): string {
  return `Transporte (vía ${[...new Set(via.map((v) => v.transporte))].join(", ")})`;
}

/** Una nota por cada Expediente que muestra el Transporte compartido. */
export function notasTransporteCompartido(compartidos: readonly TransporteCompartido[]): string[] {
  const porExpediente = new Map<string, string[]>();
  for (const c of compartidos) {
    const trs = porExpediente.get(c.expediente) ?? [];
    if (!trs.includes(c.transporte)) trs.push(c.transporte);
    porExpediente.set(c.expediente, trs);
  }
  return [...porExpediente].map(
    ([expediente, trs]) =>
      `Transporte compartido con ${expediente} (${trs.join(", ")}): el costo y el ingreso se muestran en ${expediente}`,
  );
}
