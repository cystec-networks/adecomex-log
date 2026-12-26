// «Leído» por persona: cada marca guarda la gravedad con la que se leyó el aviso, para que un aviso
// que sube de gravedad vuelva a aparecer como no leído. Las marcas antiguas (sin gravedad) siguen leídas.
import type { ReminderSeverity } from "./reminders-reglas";

const RANGO: Record<ReminderSeverity, number> = { media: 0, alta: 1, critica: 2 };

export const claveLeido = (id: string, severity: ReminderSeverity) => `${id}#${severity}`;

/** Añade las marcas nuevas sin duplicarlas; no elimina ninguna marca ni notificación. */
export function combinarMarcasLeidas(
  actuales: readonly { reminder_id: string }[],
  avisos: readonly { id: string; severity: ReminderSeverity }[],
): Array<{ reminder_id: string }> {
  const conocidas = new Set(actuales.map((fila) => fila.reminder_id));
  const resultado = [...actuales];
  for (const aviso of avisos) {
    const reminder_id = claveLeido(aviso.id, aviso.severity);
    if (conocidas.has(reminder_id)) continue;
    conocidas.add(reminder_id);
    resultado.push({ reminder_id });
  }
  return resultado;
}

export function leerClaveLeido(clave: string): { id: string; rango: number } {
  const m = /^(.*)#(critica|alta|media)$/.exec(clave);
  return m ? { id: m[1] ?? "", rango: RANGO[m[2] as ReminderSeverity] } : { id: clave, rango: Infinity };
}

/** Por aviso, la mayor gravedad con la que se marcó como leído. */
export function mapaLeidos(claves: Iterable<string>): Map<string, number> {
  const mapa = new Map<string, number>();
  for (const clave of claves) {
    const { id, rango } = leerClaveLeido(clave);
    mapa.set(id, Math.max(mapa.get(id) ?? -1, rango));
  }
  return mapa;
}

/** Leído solo si se marcó con la gravedad actual o una mayor. */
export const estaLeido = (leidos: ReadonlyMap<string, number>, aviso: { id: string; severity: ReminderSeverity }) =>
  (leidos.get(aviso.id) ?? -1) >= RANGO[aviso.severity];
