/**
 * Cierre por inactividad del área interna. La última actividad se comparte entre pestañas del
 * mismo navegador (localStorage), de modo que trabajar en una pestaña —incluido /visor— mantiene
 * abiertas las demás. Las tareas largas en curso cuentan como actividad.
 */
export const INACTIVIDAD_MINUTOS = 60;
export const AVISO_SEGUNDOS = 120;
export const CLAVE_ACTIVIDAD = "adecomex.ultimaActividad";
export const CLAVE_MOTIVO = "adecomex.motivoCierre";
const MOTIVO_VIGENCIA_MS = 12 * 60 * 60 * 1000;
const PETICION_LARGA_MS = 3_000;
const PETICION_MAXIMA_MS = 2 * 60 * 60 * 1000;

export type FaseInactividad = "activa" | "aviso" | "vencida";

export function evaluarInactividad(
  ahora: number,
  ultimaActividad: number,
  limiteMs = INACTIVIDAD_MINUTOS * 60_000,
  avisoMs = AVISO_SEGUNDOS * 1000,
): { fase: FaseInactividad; restanteMs: number } {
  const restanteMs = Math.max(0, ultimaActividad + limiteMs - ahora);
  if (restanteMs <= 0) return { fase: "vencida", restanteMs: 0 };
  return { fase: restanteMs <= avisoMs ? "aviso" : "activa", restanteMs };
}

/** «1:59» para la cuenta regresiva del aviso. */
export function formatoCuentaRegresiva(ms: number): string {
  const total = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, "0")}`;
}

let actividadMemoria: number | null = null;

export function leerUltimaActividad(): number | null {
  try {
    const valor = Number(localStorage.getItem(CLAVE_ACTIVIDAD));
    if (Number.isFinite(valor) && valor > 0) return valor;
    return null;
  } catch {
    return actividadMemoria;
  }
}

export function registrarActividad(ahora = Date.now()): void {
  actividadMemoria = ahora;
  try { localStorage.setItem(CLAVE_ACTIVIDAD, String(ahora)); } catch { /* sin almacenamiento */ }
}

export function olvidarActividad(): void {
  actividadMemoria = null;
  try { localStorage.removeItem(CLAVE_ACTIVIDAD); } catch { /* sin almacenamiento */ }
}

/** Sin registro previo (primera carga o ingreso por otra vía) se empieza a contar desde ahora. */
export function inactividadVencida(ahora = Date.now()): boolean {
  const ultima = leerUltimaActividad();
  if (ultima === null) { registrarActividad(ahora); return false; }
  return evaluarInactividad(ahora, ultima).fase === "vencida";
}

export function guardarMotivoCierre(ahora = Date.now()): void {
  try { localStorage.setItem(CLAVE_MOTIVO, JSON.stringify({ motivo: "inactividad", en: ahora })); } catch { /* sin almacenamiento */ }
}

export function leerMotivoCierre(ahora = Date.now()): string | null {
  try {
    const crudo = localStorage.getItem(CLAVE_MOTIVO);
    if (!crudo) return null;
    const dato = JSON.parse(crudo) as { motivo?: string; en?: number };
    if (dato.motivo !== "inactividad" || typeof dato.en !== "number" || ahora - dato.en > MOTIVO_VIGENCIA_MS) return null;
    return `Tu sesión se cerró tras ${INACTIVIDAD_MINUTOS} minutos sin actividad. Vuelve a entrar para continuar.`;
  } catch {
    return null;
  }
}

export function borrarMotivoCierre(): void {
  try { localStorage.removeItem(CLAVE_MOTIVO); } catch { /* sin almacenamiento */ }
}

// ---- Tareas largas -------------------------------------------------------------------------

const tareas = new Set<symbol>();

/** Marca una tarea de varios pasos (paquetes, juegos de documentos, ZIP). Devuelve su cierre. */
export function iniciarTareaLarga(): () => void {
  const id = Symbol("tarea");
  tareas.add(id);
  registrarActividad();
  return () => { if (tareas.delete(id)) registrarActividad(); };
}

export async function conTareaLarga<T>(trabajo: () => Promise<T>): Promise<T> {
  const terminar = iniciarTareaLarga();
  try { return await trabajo(); } finally { terminar(); }
}

export function hayTareaLarga(): boolean {
  return tareas.size > 0;
}

const peticiones = new Map<number, number>();
let secuencia = 0;
let instalado = false;

/** Subidas y descargas de archivos: nunca se consultan de fondo, siempre son trabajo real. */
export function esPeticionArchivo(url: string): boolean {
  return url.includes("/storage/v1/object");
}

export function hayPeticionLarga(ahora = Date.now(), enVuelo: Iterable<number> = peticiones.values()): boolean {
  for (const inicio of enVuelo) {
    const edad = ahora - inicio;
    if (edad >= PETICION_LARGA_MS && edad <= PETICION_MAXIMA_MS) return true;
  }
  return false;
}

/**
 * Observa las peticiones sin modificarlas: una que tarda más de unos segundos (subida, lectura de
 * documento) o cualquier transferencia de archivos cuenta como actividad mientras dura. Las
 * consultas periódicas del panel son breves y no cuentan, para no mantener abierta una sesión sola.
 */
export function instalarSeguimientoPeticiones(): void {
  if (instalado || typeof window === "undefined" || typeof window.fetch !== "function") return;
  instalado = true;
  const original = window.fetch.bind(window);
  window.fetch = async (input, init) => {
    const id = ++secuencia;
    let archivo = false;
    try {
      const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
      archivo = esPeticionArchivo(url);
    } catch { /* URL no legible: se trata como petición normal */ }
    peticiones.set(id, Date.now());
    if (archivo) registrarActividad();
    try {
      return await original(input, init);
    } finally {
      peticiones.delete(id);
      if (archivo) registrarActividad();
    }
  };
}
