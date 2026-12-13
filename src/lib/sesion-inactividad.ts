import { avisarSiListaTruncada } from "./lectura-completa-aviso";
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
// ---- Valor de prueba (solo vista previa) ---------------------------------------------------

export const CLAVE_PRUEBA = "adecomex.inactividadPrueba";
export const PRUEBA_MINUTOS = 3;

/** Vista previa de Lovable o entorno local; nunca la aplicación publicada ni su dominio propio. */
export function esHostVistaPrevia(hostname: string): boolean {
  const host = hostname.toLowerCase();
  if (host === "localhost" || host === "127.0.0.1") return true;
  if (host.endsWith(".lovableproject.com") || host.endsWith(".lovableproject-dev.com")) return true;
  const sufijo = [".lovable.app", ".gpt-eng.com", ".gptengineer.run"].find((x) => host.endsWith(x));
  if (!sufijo) return false;
  const etiquetas = host.slice(0, -sufijo.length).split(".");
  const primera = etiquetas[0] ?? "";
  if (/^(?:id-preview|preview)(?:-[a-z0-9]+)?--.+$/.test(primera)) return true;
  if (/^project--.+-dev$/.test(primera)) return true;
  return /^live--[0-9a-f-]{36}(?:-thr[_-][a-z0-9]+)?$/.test(primera) && etiquetas.length === 2;
}

export function enVistaPrevia(): boolean {
  return typeof window !== "undefined" && esHostVistaPrevia(window.location.hostname);
}

/** El valor de prueba solo se obedece en la vista previa, aunque la marca exista en otro sitio. */
export function pruebaInactividadActiva(): boolean {
  if (!enVistaPrevia()) return false;
  try { return localStorage.getItem(CLAVE_PRUEBA) === "1"; } catch { return false; }
}

export function cambiarPruebaInactividad(activa: boolean): void {
  if (!enVistaPrevia()) return;
  try {
    if (activa) localStorage.setItem(CLAVE_PRUEBA, "1");
    else localStorage.removeItem(CLAVE_PRUEBA);
  } catch { /* sin almacenamiento */ }
  registrarActividad();
}

// ---- Tiempo configurado por Administrador (Configuración → Sesión) --------------------------

export const CLAVE_AJUSTE_MINUTOS = "sesion_inactividad_minutos";
export const CLAVE_MINUTOS = "adecomex.inactividadMinutos";
export const MINUTOS_MINIMO = 5;
export const MINUTOS_MAXIMO = 480;

/** Entero entre 5 y 480; cualquier otro valor (vacío, texto, fuera de rango) vuelve a 60. */
export function normalizarMinutosInactividad(valor: unknown): number {
  const texto = typeof valor === "number" ? String(valor) : typeof valor === "string" ? valor.trim() : "";
  if (!/^\d{1,4}$/.test(texto)) return INACTIVIDAD_MINUTOS;
  const n = Number(texto);
  return n >= MINUTOS_MINIMO && n <= MINUTOS_MAXIMO ? n : INACTIVIDAD_MINUTOS;
}

/** Copia local del ajuste, para decidir sin esperar a la red y compartirlo entre pestañas. */
export function minutosConfigurados(): number {
  try { return normalizarMinutosInactividad(localStorage.getItem(CLAVE_MINUTOS)); } catch { return INACTIVIDAD_MINUTOS; }
}

export function guardarMinutosConfigurados(minutos: number): void {
  try { localStorage.setItem(CLAVE_MINUTOS, String(normalizarMinutosInactividad(minutos))); } catch { /* sin almacenamiento */ }
}

export function minutosLimite(prueba = pruebaInactividadActiva()): number {
  return prueba ? PRUEBA_MINUTOS : minutosConfigurados();
}

export function evaluarInactividadActual(ahora: number, ultimaActividad: number) {
  return evaluarInactividad(ahora, ultimaActividad, minutosLimite() * 60_000);
}

/** Minutos completos sin actividad, para el texto del aviso. */
export function minutosSinActividad(ahora: number, ultimaActividad: number): number {
  return Math.max(0, Math.floor((ahora - ultimaActividad) / 60_000));
}

/** Verdadero desde el tramo 2: tras el cierre se entra de nuevo sobre la misma pantalla. */
export const TEXTO_AVISO_REINGRESO = "Podrás volver a entrar sin perder tu pantalla.";

export function textoAvisoInactividad(minutos: number): string {
  return `Llevas ${minutos} ${minutos === 1 ? "minuto" : "minutos"} sin actividad.`;
}

export function inactividadVencida(ahora = Date.now()): boolean {
  const ultima = leerUltimaActividad();
  if (ultima === null) { registrarActividad(ahora); return false; }
  return evaluarInactividadActual(ahora, ultima).fase === "vencida";
}

type MotivoGuardado = "inactividad" | "caducada" | "error_renovacion";

export function guardarMotivoCierre(ahora = Date.now(), minutos = minutosLimite(), motivo: MotivoGuardado = "inactividad"): void {
  try { localStorage.setItem(CLAVE_MOTIVO, JSON.stringify({ motivo, en: ahora, minutos })); } catch { /* sin almacenamiento */ }
}

function motivoGuardado(): { motivo: MotivoGuardado; en: number; minutos: number } | null {
  try {
    const crudo = localStorage.getItem(CLAVE_MOTIVO);
    if (!crudo) return null;
    const dato = JSON.parse(crudo) as { motivo?: string; en?: number; minutos?: number };
    if (dato.motivo !== "inactividad" && dato.motivo !== "caducada" && dato.motivo !== "error_renovacion") return null;
    if (typeof dato.en !== "number") return null;
    return { motivo: dato.motivo, en: dato.en, minutos: typeof dato.minutos === "number" && dato.minutos > 0 ? dato.minutos : INACTIVIDAD_MINUTOS };
  } catch {
    return null;
  }
}

export function textoMotivoIngreso(motivo: MotivoGuardado, minutos: number): string {
  if (motivo === "inactividad") return `Tu sesión se cerró tras ${minutos} minutos sin actividad. Vuelve a entrar para continuar.`;
  if (motivo === "caducada") return "Tu sesión caducó en el servidor. Vuelve a entrar para continuar.";
  return "No se pudo renovar tu sesión (el servidor la rechazó o se cerró desde otro equipo). Vuelve a entrar para continuar.";
}

export function leerMotivoCierre(ahora = Date.now()): string | null {
  const dato = motivoGuardado();
  if (!dato || ahora - dato.en > MOTIVO_VIGENCIA_MS) return null;
  return textoMotivoIngreso(dato.motivo, dato.minutos);
}

/** Otra pestaña acaba de cerrar por inactividad: aquí no se vuelve a registrar el mismo cierre. */
export function cierreInactividadReciente(ahora = Date.now(), ventanaMs = 5 * 60_000): { minutos: number } | null {
  const dato = motivoGuardado();
  if (!dato || dato.motivo !== "inactividad" || Math.abs(ahora - dato.en) > ventanaMs) return null;
  return { minutos: dato.minutos };
}

// El botón manual avisa a las demás pestañas de que ese cierre es voluntario (van al ingreso).
export const CLAVE_MANUAL = "adecomex.cierreManual";

export function marcarCierreManual(ahora = Date.now()): void {
  try { localStorage.setItem(CLAVE_MANUAL, String(ahora)); } catch { /* sin almacenamiento */ }
}

export function cierreManualReciente(ahora = Date.now(), ventanaMs = 30_000): boolean {
  try {
    const en = Number(localStorage.getItem(CLAVE_MANUAL));
    return Number.isFinite(en) && en > 0 && ahora - en >= 0 && ahora - en <= ventanaMs;
  } catch {
    return false;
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
    let urlPeticion = "";
    try {
      const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
      urlPeticion = url;
      archivo = esPeticionArchivo(url);
    } catch { /* URL no legible: se trata como petición normal */ }
    peticiones.set(id, Date.now());
    if (archivo) registrarActividad();
    try {
      const respuesta = await original(input, init);
      avisarSiListaTruncada(urlPeticion, init?.method ?? (typeof input === "object" && "method" in input ? input.method : "GET"), respuesta);
      return respuesta;
    } finally {
      peticiones.delete(id);
      if (archivo) registrarActividad();
    }
  };
}
