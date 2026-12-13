import { alertasExpedienteCompartidas, type AlertaExpediente, type DatosAlertasCompartidas, type ExpedienteAlertas } from "./alertas-expediente-compartidas";
import type { PlazoRegimen } from "./plazo-presentacion";
import { esEstadoAbierto, severidadPinDga, severidadPlazoPresentacion, type Reminder, type ReminderKind, type ReminderSeverity } from "./reminders-reglas";

export type ExpedientePanel = ExpedienteAlertas & {
  id: string; numero: string; updated_at: string;
  clientes: { nombre: string } | null;
};

// Adaptación de presentación: las condiciones y los textos proceden del evaluador del listado.
function categoria(alerta: AlertaExpediente): ReminderKind | null {
  if (alerta.id === "documentos" || alerta.id.startsWith("documento-")) return "expediente_documentos";
  if (alerta.id === "permisos") return "expediente_permisos";
  if (alerta.id === "pin-dga") return "expediente_pin";
  if (alerta.id === "presentacion" || alerta.id === "fecha-presentacion") return "plazo_presentacion";
  // Los avisos adicionales tienen identificadores posicionales; usar su categoría corta canónica.
  if (alerta.corta.startsWith("Etapa estancada")) return "expediente_etapa";
  if (alerta.corta.startsWith("Mora:")) return "expediente_mora";
  if (alerta.corta.startsWith("Recepción")) return "expediente_recepcion";
  if (alerta.corta.startsWith("VUCE por vencer:")) return "expediente_permisos";
  return null;
}

const RANGO: Record<ReminderSeverity, number> = { media: 0, alta: 1, critica: 2 };
const porTono = (a: AlertaExpediente): ReminderSeverity => a.tone === "danger" ? "critica" : a.tone === "warning" ? "alta" : "media";

/** Gravedad con las mismas reglas de la campana para PIN y plazo; el resto conserva el tono del listado. */
function gravedad(kind: ReminderKind, alerta: AlertaExpediente, exp: ExpedientePanel): ReminderSeverity {
  if (kind === "expediente_pin" && alerta.diasRestantes !== undefined) return severidadPinDga(alerta.diasRestantes);
  if (kind === "plazo_presentacion" && alerta.id === "presentacion") {
    // Ya presentado fuera de plazo: es un hecho, no una acción pendiente.
    if (exp.fecha_presentacion_real) return "media";
    if (alerta.diasRestantes !== undefined) return severidadPlazoPresentacion(alerta.diasRestantes);
  }
  return porTono(alerta);
}

export function recordatoriosAlertasExpedientes(expedientes: ExpedientePanel[], plazos: PlazoRegimen[] | undefined, evidencias: Record<string, DatosAlertasCompartidas>, ahora = Date.now()): Reminder[] {
  return expedientes.flatMap(exp => {
    const datos = evidencias[exp.id];
    // No presentar documentos/permisos como ausentes mientras sus evidencias no han llegado.
    if (!datos) return [];
    // Expediente cerrado (Despachado, Entregado, Facturado, Completado): sin avisos operativos; la mora de cobro sí sigue.
    const cerrado = !esEstadoAbierto(exp.estado);
    const grupos = new Map<ReminderKind, AlertaExpediente[]>();
    for (const alerta of alertasExpedienteCompartidas(exp, plazos, datos, ahora)) {
      const kind = categoria(alerta);
      if (!kind || (cerrado && kind !== "expediente_mora")) continue;
      grupos.set(kind, [...(grupos.get(kind) ?? []), alerta]);
    }
    return [...grupos].map(([kind, alertas]): Reminder => ({
      id: `panel-expediente:${kind}:${exp.id}`, kind,
      severity: alertas.map(a => gravedad(kind, a, exp)).reduce((mayor, s) => RANGO[s] > RANGO[mayor] ? s : mayor, "media" as ReminderSeverity),
      title: `Expediente ${exp.numero}`,
      detail: `${exp.clientes?.nombre ?? "Sin cliente"} · ${alertas.map(a => a.larga).join(" · ")}`,
      href: `/expedientes/${exp.id}`, createdAt: exp.updated_at, estado: exp.estado,
      ...(alertas.some(a => a.diasRestantes !== undefined) ? { diasRestantes: Math.min(...alertas.map(a => a.diasRestantes ?? Infinity)) } : {}),
    }));
  });
}
