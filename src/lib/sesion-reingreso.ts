/**
 * Bloqueo de pantalla cuando la sesión se cierra sola: la pantalla sigue montada (con lo que el
 * usuario estaba llenando) detrás de una ventana de ingreso. Solo existe donde está montada la
 * vigilancia de sesión del área interna; en una carga nueva no hay pantalla que conservar.
 */
export type MotivoCierre = "inactividad" | "caducada" | "error_renovacion" | "manual";

export type BloqueoSesion = {
  userId: string;
  email: string;
  motivo: MotivoCierre;
  en: number;
  minutos?: number;
};

let bloqueo: BloqueoSesion | null = null;
let interfaces = 0;
let espera: { promesa: Promise<void>; resolver: () => void } | null = null;
const oyentes = new Set<() => void>();

export function bloqueoActual(): BloqueoSesion | null {
  return bloqueo;
}

export function suscribirBloqueo(oyente: () => void): () => void {
  oyentes.add(oyente);
  return () => { oyentes.delete(oyente); };
}

/** La vigilancia de sesión avisa que hay una pantalla del área interna que conservar. */
export function registrarInterfazSesion(): () => void {
  interfaces += 1;
  let activa = true;
  return () => { if (activa) { activa = false; interfaces -= 1; } };
}

export function puedeBloquear(): boolean {
  return interfaces > 0;
}

/** El primer motivo manda: un segundo aviso de cierre no cambia la ventana ya abierta. */
export function activarBloqueo(nuevo: BloqueoSesion): boolean {
  if (bloqueo) return true;
  if (!puedeBloquear()) return false;
  bloqueo = nuevo;
  let resolver = () => {};
  const promesa = new Promise<void>((r) => { resolver = r; });
  espera = { promesa, resolver };
  for (const oyente of oyentes) oyente();
  return true;
}

/** Otra pestaña conocía la causa exacta: se muestra la misma en todas. */
export function cambiarMotivoBloqueo(motivo: MotivoCierre): void {
  if (!bloqueo || bloqueo.motivo === motivo) return;
  bloqueo = { ...bloqueo, motivo };
  for (const oyente of oyentes) oyente();
}

export function liberarBloqueo(): void {
  if (!bloqueo) return;
  bloqueo = null;
  const pendiente = espera;
  espera = null;
  pendiente?.resolver();
  for (const oyente of oyentes) oyente();
}

/** Las comprobaciones de acceso esperan aquí en vez de enviar al ingreso. */
export function esperarReingreso(): Promise<void> {
  return espera?.promesa ?? Promise.resolve();
}

/** Solo el mismo usuario continúa sobre la pantalla; cualquier otro la recibe recargada y limpia. */
export function decisionReingreso(usuarioBloqueado: string, usuarioQueEntra: string): "continuar" | "recargar" {
  return usuarioBloqueado === usuarioQueEntra ? "continuar" : "recargar";
}

export const ETIQUETA_MOTIVO: Record<MotivoCierre, string> = {
  inactividad: "Inactividad",
  caducada: "Caducada",
  error_renovacion: "Error de renovación",
  manual: "Manual",
};

export function textoMotivoCierre(motivo: MotivoCierre, minutos?: number): string {
  if (motivo === "inactividad") {
    return minutos && minutos > 0
      ? `Tu sesión se cerró tras ${minutos} ${minutos === 1 ? "minuto" : "minutos"} sin actividad.`
      : "Tu sesión se cerró por inactividad.";
  }
  if (motivo === "caducada") return "Tu sesión caducó en el servidor.";
  if (motivo === "error_renovacion") return "No se pudo renovar tu sesión (el servidor la rechazó o se cerró desde otro equipo).";
  return "Cerraste la sesión.";
}

/**
 * «caducada»: el servidor rechazó la sesión al comprobar el acceso. «error_renovacion»: lo rechazado
 * fue la renovación automática (el propio error lo dice, o el navegador ya había avisado de ello).
 */
export function motivoPorError(
  error: { nombre?: string | undefined; mensaje?: string | undefined } | undefined,
  renovacionRechazada = false,
): "caducada" | "error_renovacion" {
  if (renovacionRechazada) return "error_renovacion";
  return /refresh[_ ]token|invalid\s+refresh/i.test(`${error?.nombre ?? ""} ${error?.mensaje ?? ""}`) ? "error_renovacion" : "caducada";
}
