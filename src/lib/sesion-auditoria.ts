import type { MotivoCierre } from "./sesion-reingreso";

/**
 * Registro de cierres de sesión en Auditoría (entidad «sesion»). Cuando el cierre ocurre sin
 * sesión válida (caducada, renovación rechazada) no se puede escribir en ese momento: el dato se
 * guarda en el navegador y se registra, con su hora original, cuando el mismo usuario vuelve a entrar.
 */
export const ENTIDAD_SESION = "sesion";
export const ACCION_CIERRE = "cierre_sesion";
export const ACCION_TIEMPO = "tiempo_inactividad_cambiado";
export const CLAVE_PENDIENTES = "adecomex.cierresPendientes";
const MAXIMO_PENDIENTES = 20;

export type RegistroCierre = {
  usuarioId: string;
  en: string;
  motivo: MotivoCierre;
  navegador: string;
  pantalla: string;
  alcance: "navegador" | "todos";
  version: string | null;
  minutos_sin_actividad?: number;
  detalle?: string;
};

export type FilaAuditoriaSesion = {
  entidad: string;
  entidad_id: null;
  accion: string;
  usuario_id: string;
  cambios: Record<string, string | number | boolean | null>;
};

export type InsertarAuditoria = (fila: FilaAuditoriaSesion) => Promise<{ error: unknown }>;

/** «Chrome 158 en Windows» a partir de lo que informa el navegador. */
export function describirNavegador(ua: string): string {
  const version = (patron: RegExp) => ua.match(patron)?.[1] ?? "";
  let nombre = "Navegador desconocido";
  if (/Edg(?:e|A|iOS)?\//.test(ua)) nombre = `Edge ${version(/Edg(?:e|A|iOS)?\/(\d+)/)}`;
  else if (/OPR\//.test(ua)) nombre = `Opera ${version(/OPR\/(\d+)/)}`;
  else if (/Firefox\//.test(ua)) nombre = `Firefox ${version(/Firefox\/(\d+)/)}`;
  else if (/(?:Chrome|CriOS)\//.test(ua)) nombre = `Chrome ${version(/(?:Chrome|CriOS)\/(\d+)/)}`;
  else if (/Safari\//.test(ua)) nombre = `Safari ${version(/Version\/(\d+)/)}`;
  let sistema = "";
  if (/Android/.test(ua)) sistema = "Android";
  else if (/iPhone|iPad|iPod/.test(ua)) sistema = "iOS";
  else if (/Windows/.test(ua)) sistema = "Windows";
  else if (/Mac OS X/.test(ua)) sistema = "macOS";
  else if (/Linux/.test(ua)) sistema = "Linux";
  return sistema ? `${nombre.trim()} en ${sistema}` : nombre.trim();
}

export function filaDeCierre(registro: RegistroCierre, registradoDespues: boolean): FilaAuditoriaSesion {
  const cambios: FilaAuditoriaSesion["cambios"] = {
    motivo: registro.motivo,
    en: registro.en,
    navegador: registro.navegador,
    pantalla: registro.pantalla,
    alcance: registro.alcance,
    version: registro.version,
    registrado_despues: registradoDespues,
  };
  if (registro.minutos_sin_actividad !== undefined) cambios["minutos_sin_actividad"] = registro.minutos_sin_actividad;
  if (registro.detalle) cambios["detalle"] = registro.detalle.slice(0, 300);
  return { entidad: ENTIDAD_SESION, entidad_id: null, accion: ACCION_CIERRE, usuario_id: registro.usuarioId, cambios };
}

type Almacen = Pick<Storage, "getItem" | "setItem" | "removeItem">;

function almacenLocal(): Almacen | null {
  try { return typeof localStorage === "undefined" ? null : localStorage; } catch { return null; }
}

export function leerPendientes(almacen: Almacen | null = almacenLocal()): RegistroCierre[] {
  try {
    const crudo = almacen?.getItem(CLAVE_PENDIENTES);
    const lista: unknown = crudo ? JSON.parse(crudo) : [];
    return Array.isArray(lista) ? (lista as RegistroCierre[]).filter((r) => r && typeof r.usuarioId === "string" && typeof r.en === "string") : [];
  } catch {
    return [];
  }
}

function guardarPendientes(lista: RegistroCierre[], almacen: Almacen | null): void {
  try {
    if (lista.length === 0) almacen?.removeItem(CLAVE_PENDIENTES);
    else almacen?.setItem(CLAVE_PENDIENTES, JSON.stringify(lista.slice(-MAXIMO_PENDIENTES)));
  } catch { /* sin almacenamiento */ }
}

export function encolarCierre(registro: RegistroCierre, almacen: Almacen | null = almacenLocal()): void {
  guardarPendientes([...leerPendientes(almacen), registro], almacen);
}

function mismoCierre(a: RegistroCierre, b: RegistroCierre): boolean {
  return a.usuarioId === b.usuarioId && a.en === b.en && a.motivo === b.motivo;
}

function quitarPendiente(registro: RegistroCierre, almacen: Almacen | null): void {
  // Se relee por si otra pestaña cambió la lista mientras tanto.
  guardarPendientes(leerPendientes(almacen).filter((r) => !mismoCierre(r, registro)), almacen);
}

/**
 * Con sesión abierta se escribe al momento; si falla o tarda, queda pendiente para el próximo
 * ingreso. Una escritura lenta que al final sí llega retira su pendiente, para no anotarlo dos veces.
 */
export async function registrarCierre(
  registro: RegistroCierre,
  insertar: InsertarAuditoria,
  opciones: { almacen?: Almacen | null; plazoMs?: number } = {},
): Promise<"registrado" | "pendiente"> {
  const almacen = opciones.almacen === undefined ? almacenLocal() : opciones.almacen;
  let escritura: Promise<{ error: unknown }>;
  try { escritura = insertar(filaDeCierre(registro, false)).catch((error: unknown) => ({ error: error ?? new Error("fallo") })); }
  catch (error) { escritura = Promise.resolve({ error: error ?? new Error("fallo") }); }
  const TARDA = Symbol("tarda");
  const plazo = new Promise<typeof TARDA>((r) => setTimeout(() => r(TARDA), opciones.plazoMs ?? 4000));
  const primero = await Promise.race([escritura, plazo]);
  if (primero !== TARDA && !primero.error) return "registrado";
  encolarCierre(registro, almacen);
  if (primero === TARDA) void escritura.then(({ error }) => { if (!error) quitarPendiente(registro, almacen); });
  return "pendiente";
}

/** Solo los cierres del usuario que acaba de entrar; los de otros esperan a su dueño. */
export async function enviarCierresPendientes(
  usuarioId: string,
  insertar: InsertarAuditoria,
  almacen: Almacen | null = almacenLocal(),
): Promise<number> {
  const propios = leerPendientes(almacen).filter((r) => r.usuarioId === usuarioId);
  let enviados = 0;
  for (const registro of propios) {
    try {
      const { error } = await insertar(filaDeCierre(registro, true));
      if (error) break;
    } catch { break; }
    enviados += 1;
    quitarPendiente(registro, almacen);
  }
  return enviados;
}
