/**
 * Número de Expediente que coincide con el de una Orden de Compras.
 * La base de datos es la autoridad (`validar_numero_operacion_unico`): aquí solo se decide qué
 * mostrar antes de guardar. Vincular = guardar `orden_id` y el número de la Orden en el mismo UPDATE;
 * el disparador deja la línea `orden_vinculada` en Auditoría y no mueve el consecutivo.
 */
import { ordenEstadoLabel } from "./estados-orden";

export const ACCION_ORDEN_VINCULADA = "orden_vinculada";
export const VINCULO_ORDEN_CANCELADO = "__vinculo_orden_cancelado__";

export type OrdenPorNumero = { id: string; numero: string; estado: string | null; cliente_id?: string | null };
export type ExpedienteDeOrden = { id: string; numero: string };
/** «Vincular a Orden» del menú Más: acción de Administrador para un Expediente aún sin Orden. */
export function puedeVincularOrdenExistente(
  roles: readonly string[] | null | undefined,
  expediente: { id?: string | null; orden_id?: string | null } | null | undefined,
): boolean {
  return !!roles?.includes("admin") && !!expediente?.id && !expediente.orden_id;
}

export type DecisionNumeroOrden =
  | { tipo: "libre" }
  | { tipo: "vincular"; orden: OrdenPorNumero; pregunta: string; avisoCliente: string | null }
  | { tipo: "bloqueado"; mensaje: string };

export function decidirNumeroDeOrden(
  orden: OrdenPorNumero | null,
  vinculado: ExpedienteDeOrden | null,
  expediente: { id: string; cliente_id?: string | null },
): DecisionNumeroOrden {
  if (!orden) return { tipo: "libre" };
  if (vinculado && vinculado.id !== expediente.id) {
    return { tipo: "bloqueado", mensaje: `El número ${orden.numero} pertenece a la Orden ${orden.numero}, que ya tiene vinculado el Expediente ${vinculado.numero}. No se guardaron los cambios.` };
  }
  const estado = ordenEstadoLabel(orden.estado).toLowerCase();
  const otroCliente = !!orden.cliente_id && !!expediente.cliente_id && orden.cliente_id !== expediente.cliente_id;
  return {
    tipo: "vincular",
    orden,
    pregunta: `Este número pertenece a la Orden ${orden.numero} (${estado}, sin Expediente). ¿Vincular?`,
    avisoCliente: otroCliente ? "Atención: la Orden está a nombre de otro cliente." : null,
  };
}

/** Línea legible de Auditoría para `orden_vinculada`. */
export function describirOrdenVinculada(c: Record<string, unknown>): string {
  const orden = typeof c["orden_numero"] === "string" ? c["orden_numero"] : "";
  const antes = typeof c["numero_anterior"] === "string" ? c["numero_anterior"] : "";
  const ahora = typeof c["numero"] === "string" ? c["numero"] : "";
  const cambio = antes && ahora && antes !== ahora ? ` · número ${antes} → ${ahora}` : "";
  return `Expediente vinculado a la Orden ${orden || "—"}${cambio}`;
}
