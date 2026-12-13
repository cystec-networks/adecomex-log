import type { Reminder } from "./reminders-reglas";
const ORDEN = { critica: 0, alta: 1, media: 2 } as const;
/** Un Expediente cuenta una vez; el detalle conserva todos sus avisos. Otras entidades cuentan una vez por enlace. */
export const entidadAviso = (r: Pick<Reminder, "id" | "href">) => /^\/expedientes\/[0-9a-f-]{36}/.test(r.href) ? r.href : r.id;
export type FilaAvisos = { principal: Reminder; adicionales: Reminder[] };
export type GrupoAvisos = { kind: Reminder["kind"]; severity: Reminder["severity"]; filas: FilaAvisos[] };
export function agruparNotificaciones(avisos: Reminder[]): GrupoAvisos[] {
  const entidades = new Map<string, Reminder[]>();
  for (const r of avisos) { const id = entidadAviso(r); entidades.set(id, [...(entidades.get(id) ?? []), r]); }
  const grupos = new Map<string, GrupoAvisos>();
  for (const rs of entidades.values()) {
    const ordenados = [...rs].sort((a, b) => ORDEN[a.severity] - ORDEN[b.severity]);
    const principal = ordenados[0]; if (!principal) continue;
    const key = `${principal.kind}:${principal.severity}`;
    const g = grupos.get(key) ?? { kind: principal.kind, severity: principal.severity, filas: [] };
    g.filas.push({ principal, adicionales: ordenados.slice(1) }); grupos.set(key, g);
  }
  return [...grupos.values()].sort((a,b) => ORDEN[a.severity] - ORDEN[b.severity]);
}
export const TITULOS_GRUPO: Record<Reminder["kind"], string> = {
  eta_proximo: "ETA próxima o vencida", expediente_inactivo: "sin actividad", expediente_pin: "PIN DGA por vencer o vencido",
  plazo_presentacion: "plazo de presentación pendiente", expediente_documentos: "documentos pendientes", expediente_permisos: "permisos pendientes",
  expediente_etapa: "estado sin avance", expediente_mora: "facturas en mora", expediente_recepcion: "discrepancias de recepción",
  hito_proximo: "hitos próximos", hito_atrasado: "hitos atrasados", solicitud_sin_convertir: "solicitudes sin convertir", solicitud_correo_pendiente: "correos sin confirmar",
  permiso_por_vencer: "permisos VUCE por vencer", permiso_vencido: "permisos VUCE vencidos", transporte_retrasado: "transportes retrasados",
  logistica_eta_vencida: "operaciones con ETA vencida", logistica_sin_documentos: "operaciones sin documentos",
};
