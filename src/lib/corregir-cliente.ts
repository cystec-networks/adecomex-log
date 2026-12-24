/**
 * «Corregir cliente» de un Expediente ya guardado (distinto del Endoso: el endoso conserva el cliente
 * original; esto lo reemplaza porque estaba mal asignado). La base de datos es la autoridad
 * (`corregir_cliente_expediente` + `dependencias_corregir_cliente`); aquí solo vive lo que la pantalla
 * necesita decidir antes de enviar.
 */
export const ROLES_CORREGIR_CLIENTE = ["admin"] as const;
export const MOTIVO_MINIMO_CORREGIR_CLIENTE = 10;
export const ACCION_CLIENTE_CORREGIDO = "cliente_corregido";

export type DependenciaCliente = { clave: string; texto: string };
export type DependenciasCliente = { bloqueos: DependenciaCliente[]; avisos: DependenciaCliente[] };

export const puedeCorregirCliente = (roles: readonly string[] | null | undefined) =>
  (roles ?? []).some((r) => (ROLES_CORREGIR_CLIENTE as readonly string[]).includes(r));

const lista = (v: unknown): DependenciaCliente[] =>
  Array.isArray(v)
    ? v.flatMap((x) => {
        const o = (x && typeof x === "object" ? x : {}) as Record<string, unknown>;
        return typeof o["texto"] === "string" && o["texto"] ? [{ clave: String(o["clave"] ?? ""), texto: o["texto"] }] : [];
      })
    : [];

/** Respuesta de `dependencias_corregir_cliente`; si no se entiende, no hay lista (y la pantalla no deja continuar). */
export function leerDependenciasCliente(v: unknown): DependenciasCliente | null {
  if (!v || typeof v !== "object") return null;
  const o = v as Record<string, unknown>;
  if (!Array.isArray(o["bloqueos"]) || !Array.isArray(o["avisos"])) return null;
  return { bloqueos: lista(o["bloqueos"]), avisos: lista(o["avisos"]) };
}

/** Motivo por el que todavía no se puede continuar; null = se puede pasar a la confirmación. */
export function razonNoCorregirCliente(p: {
  roles: readonly string[] | null | undefined;
  clienteActualId: string | null | undefined;
  clienteNuevoId: string | null | undefined;
  motivo: string;
  dependencias: DependenciasCliente | null;
}): string | null {
  if (!puedeCorregirCliente(p.roles)) return "Solo un Administrador puede corregir el cliente.";
  if (!p.dependencias) return "No se pudieron comprobar los vínculos del Expediente.";
  if (p.dependencias.bloqueos.length) return "Hay vínculos que impiden corregir el cliente.";
  if (!p.clienteNuevoId) return "Elige el cliente correcto.";
  if (p.clienteNuevoId === p.clienteActualId) return "El Expediente ya tiene ese cliente.";
  if (p.motivo.trim().length < MOTIVO_MINIMO_CORREGIR_CLIENTE) return `Escribe el motivo (mínimo ${MOTIVO_MINIMO_CORREGIR_CLIENTE} caracteres).`;
  return null;
}

/** Línea de la ficha Auditoría para una corrección de cliente. */
export function describirClienteCorregido(c: Record<string, unknown>): string {
  const t = (k: string) => (typeof c[k] === "string" && c[k] ? String(c[k]) : "");
  const con = (nombre: string, rnc: string) => `${nombre || "—"}${rnc ? ` (RNC ${rnc})` : ""}`;
  const motivo = t("motivo");
  return `Cliente corregido: ${con(t("cliente_anterior"), t("cliente_anterior_rnc"))} → ${con(t("cliente_nuevo"), t("cliente_nuevo_rnc"))}${motivo ? ` · Motivo: ${motivo}` : ""}`;
}
