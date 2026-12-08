/** Safety net for Nuevo Expediente: when automatic numbering fails, offer an editable suggested number. */
type ErrorDatos = { code?: string; message?: string };

/** True only for the database's automatic-numbering rejection, never for duplicates or other validations. */
export function esFalloNumeracionAutomatica(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const e = error as ErrorDatos;
  return e.code === "22023" && /número automático|secuencia numérica|primer número de Expediente/i.test(e.message ?? "");
}

const PARTES = /^(.*[^0-9])?([0-9]+)$/;
export const numeroSecuencial = (numero: string | null | undefined): boolean => PARTES.test(numero ?? "");

/**
 * Suggest the next number from the most recently created numeric-ending Expediente,
 * skipping occupied numbers. Returns "" when there is nothing to continue from.
 */
export function sugerirNumeroExpediente(
  expedientes: Array<{ numero: string | null; created_at?: string | null }>,
  ocupadosExtra: Iterable<string | null | undefined> = [],
): string {
  const ocupados = new Set<string>();
  for (const e of expedientes) if (e.numero) ocupados.add(e.numero);
  for (const n of ocupadosExtra) if (n) ocupados.add(n);
  const base = expedientes
    .filter((e) => numeroSecuencial(e.numero))
    .sort((a, b) => String(b.created_at ?? "").localeCompare(String(a.created_at ?? "")))[0]?.numero;
  const partes = PARTES.exec(base ?? "");
  if (!partes) return "";
  const prefijo = partes[1] ?? "";
  let secuencia = BigInt(partes[2] ?? "0") + 1n;
  while (ocupados.has(`${prefijo}${secuencia}`)) secuencia += 1n;
  return `${prefijo}${secuencia}`;
}

export const AVISO_NUMERO_RESPALDO =
  "No se pudo asignar el número automático. Revisa el número sugerido en el campo «Número de Expediente» y pulsa Crear de nuevo.";
