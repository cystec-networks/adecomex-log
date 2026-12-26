import { onlineManager, type QueryClient } from "@tanstack/react-query";
import type { AuthError, User } from "@supabase/supabase-js";
import { toast } from "@/lib/avisos";
import { supabase } from "@/integrations/supabase/client";
import { borrarHistorialSesion } from "@/lib/asistente-virtual";
import { identificadorVersionHtml } from "@/lib/actualizacion-app";
import {
  borrarMotivoCierre, cierreInactividadReciente, cierreManualReciente, guardarMotivoCierre, leerUltimaActividad,
  marcarCierreManual, minutosLimite, minutosSinActividad, olvidarActividad, registrarActividad,
} from "@/lib/sesion-inactividad";
import {
  activarBloqueo, bloqueoActual, cambiarMotivoBloqueo, decisionReingreso, esperarReingreso, liberarBloqueo, motivoPorError, puedeBloquear,
  type MotivoCierre,
} from "@/lib/sesion-reingreso";
import {
  describirNavegador, encolarCierre, enviarCierresPendientes, registrarCierre,
  type FilaAuditoriaSesion, type RegistroCierre,
} from "@/lib/sesion-auditoria";

/**
 * Verificación de sesión del área interna. Un fallo de red nunca se trata como sesión cerrada:
 * se reintenta y, si el usuario ya estaba verificado en esta pestaña, sigue trabajando. Cuando la
 * sesión sí se cierra sola y hay una pantalla abierta, se bloquea esa pantalla para entrar de
 * nuevo sobre ella en vez de enviar al ingreso.
 */
export type ResultadoSesion =
  | { estado: "ok"; user: User; sinConexion: boolean }
  | { estado: "sin-sesion"; detalle?: { nombre?: string; mensaje?: string } }
  | { estado: "sin-conexion" };

type ClienteAuth = {
  getUser: () => Promise<{ data: { user: User | null }; error: AuthError | Error | null }>;
  getSession: () => Promise<{ data: { session: { user: User } | null }; error: unknown }>;
};

export const MENSAJE_SIN_CONEXION = "No se pudo comprobar tu acceso por un problema de conexión. Tu sesión sigue abierta; pulsa Reintentar.";
const ESPERAS_MS = [1000, 2000, 4000];

/** «red»: fallo transitorio (sin conexión, servidor caído). «sesion»: la sesión ya no es válida. */
export function clasificarErrorSesion(error: unknown): "red" | "sesion" {
  if (!error) return "sesion";
  const e = error as { name?: string; status?: number; message?: string };
  if (e.name === "AuthRetryableFetchError" || e.name === "TypeError" || e.name === "AbortError") return "red";
  if (typeof e.status === "number" && (e.status === 0 || e.status === 408 || e.status === 429 || e.status >= 500)) return "red";
  if (/failed to fetch|network|load failed|timeout/i.test(e.message ?? "")) return "red";
  return "sesion";
}

function detalleError(error: unknown): { nombre?: string; mensaje?: string } | undefined {
  if (!error) return undefined;
  const e = error as { name?: string; message?: string; status?: number; code?: string };
  const mensaje = [e.code, e.message, typeof e.status === "number" ? `(${e.status})` : ""].filter(Boolean).join(" ").trim();
  return { ...(e.name ? { nombre: e.name } : {}), ...(mensaje ? { mensaje } : {}) };
}

export async function verificarSesion(
  auth: ClienteAuth,
  opciones: {
    usuarioPrevio?: User | null;
    esperar?: (ms: number) => Promise<void>;
    alReintentar?: () => void;
    esperas?: number[];
  } = {},
): Promise<ResultadoSesion> {
  const esperar = opciones.esperar ?? ((ms: number) => new Promise<void>((r) => setTimeout(r, ms)));
  const esperas = opciones.esperas ?? ESPERAS_MS;
  for (let intento = 0; intento <= esperas.length; intento++) {
    let fallo: unknown;
    try {
      const { data, error } = await auth.getUser();
      if (data.user) return { estado: "ok", user: data.user, sinConexion: false };
      fallo = error;
    } catch (e) {
      fallo = e ?? new TypeError("network");
    }
    if (clasificarErrorSesion(fallo) === "sesion") {
      const detalle = detalleError(fallo);
      return detalle ? { estado: "sin-sesion", detalle } : { estado: "sin-sesion" };
    }
    const espera = esperas[intento];
    if (espera === undefined) break;
    if (intento === 0) opciones.alReintentar?.();
    await esperar(espera);
  }
  // Sin red tras los reintentos: se conserva la sesión guardada en el navegador.
  try {
    const { data } = await auth.getSession();
    if (data.session?.user) return { estado: "ok", user: data.session.user, sinConexion: true };
  } catch { /* se decide abajo */ }
  if (opciones.usuarioPrevio) return { estado: "ok", user: opciones.usuarioPrevio, sinConexion: true };
  return { estado: "sin-conexion" };
}

// ---- Usuario del equipo recordado en este navegador -----------------------------------------
// Sirve para saber a quién pedirle la contraseña y para explicar un cierre que nadie pidió.

const CLAVE_USUARIO = "adecomex.sesionUsuario";
type UsuarioRecordado = { id: string; email: string; cerrada: boolean; motivo?: MotivoCierre };

function leerUsuarioRecordado(): UsuarioRecordado | null {
  try {
    const dato = JSON.parse(localStorage.getItem(CLAVE_USUARIO) ?? "null") as Partial<UsuarioRecordado> | null;
    return dato && typeof dato.id === "string" && typeof dato.email === "string" ? { id: dato.id, email: dato.email, cerrada: dato.cerrada === true, ...(dato.motivo ? { motivo: dato.motivo } : {}) } : null;
  } catch {
    return null;
  }
}

/** La sesión ya se cerró y quedó explicada: las demás pestañas aún saben a quién pedir la contraseña. */
function marcarUsuarioCerrado(usuario: UsuarioRecordado, motivo: MotivoCierre): void {
  try { localStorage.setItem(CLAVE_USUARIO, JSON.stringify({ id: usuario.id, email: usuario.email, cerrada: true, motivo })); } catch { /* sin almacenamiento */ }
}

/** Solo tras comprobar que pertenece al equipo interno. */
export function recordarUsuarioSesion(user: { id: string; email?: string | null | undefined }): void {
  try { localStorage.setItem(CLAVE_USUARIO, JSON.stringify({ id: user.id, email: user.email ?? "" })); } catch { /* sin almacenamiento */ }
}

function olvidarUsuarioRecordado(): void {
  try { localStorage.removeItem(CLAVE_USUARIO); } catch { /* sin almacenamiento */ }
}

// ---- Registro en Auditoría ------------------------------------------------------------------

const insertarAuditoria = async (fila: FilaAuditoriaSesion): Promise<{ error: unknown }> => {
  const { error } = await supabase.from("auditoria").insert(fila);
  return { error };
};

function registroCierre(
  usuarioId: string,
  motivo: MotivoCierre,
  extra: { minutos?: number | undefined; detalle?: string | undefined; alcance?: "navegador" | "todos" } = {},
): RegistroCierre {
  let navegador = "Navegador desconocido";
  let pantalla = "";
  let version: string | null = null;
  try {
    navegador = describirNavegador(navigator.userAgent);
    pantalla = window.location.pathname;
    version = identificadorVersionHtml(document.documentElement.outerHTML) ?? (import.meta.env.DEV ? "copia-local-sin-publicar" : null);
  } catch { /* fuera del navegador */ }
  return {
    usuarioId, motivo, navegador, pantalla, version,
    en: new Date().toISOString(),
    alcance: extra.alcance ?? "navegador",
    ...(extra.minutos !== undefined ? { minutos_sin_actividad: extra.minutos } : {}),
    ...(extra.detalle ? { detalle: extra.detalle } : {}),
  };
}

/** Tras un ingreso del equipo: se registran los cierres que no pudieron escribirse en su momento. */
export function enviarCierresGuardados(usuarioId: string): void {
  // Un cerrojo entre pestañas evita que dos de ellas anoten el mismo cierre pendiente.
  setTimeout(() => { void conCerrojo("adecomex-cierres-pendientes", async () => { await enviarCierresPendientes(usuarioId, insertarAuditoria); }); }, 0);
}

// ---- Bloqueo de la pantalla -----------------------------------------------------------------

let soltarEnLinea: (() => void) | null = null;

/** Pausa las consultas mientras no hay sesión: sin ella responderían vacías y borrarían la pantalla. */
function pausarConsultas(): void {
  onlineManager.setOnline(false);
  soltarEnLinea?.();
  soltarEnLinea = onlineManager.subscribe((enLinea) => { if (enLinea && bloqueoActual()) onlineManager.setOnline(false); });
}

function reanudarConsultas(): void {
  soltarEnLinea?.();
  soltarEnLinea = null;
  onlineManager.setOnline(typeof navigator === "undefined" ? true : navigator.onLine !== false);
}

function bloquear(
  motivo: MotivoCierre,
  extra: { minutos?: number | undefined; detalle?: string | undefined; auditar: "ahora" | "no" | "si-nadie-lo-explico" },
): boolean {
  if (bloqueoActual()) return true;
  const usuario = leerUsuarioRecordado();
  if (!usuario || !puedeBloquear()) return false;
  pausarConsultas();
  activarBloqueo({ userId: usuario.id, email: usuario.email, motivo, en: Date.now(), ...(extra.minutos !== undefined ? { minutos: extra.minutos } : {}) });
  if (extra.auditar === "si-nadie-lo-explico") {
    // El aviso llega a todas las pestañas a la vez y solo una conoce la causa exacta: se espera un
    // momento y, bajo cerrojo, anota el cierre únicamente la primera que no lo encuentre ya explicado.
    const registro = registroCierre(usuario.id, motivo, { detalle: extra.detalle });
    setTimeout(() => {
      void conCerrojo("adecomex-cierre-explicado", async () => {
        const ahora = leerUsuarioRecordado();
        if (ahora?.cerrada) { if (ahora.motivo) cambiarMotivoBloqueo(ahora.motivo); return; }
        encolarCierre(registro);
        marcarUsuarioCerrado(usuario, motivo);
        // Margen para que las demás pestañas vean la marca antes de soltar el cerrojo.
        await new Promise<void>((r) => setTimeout(r, 150));
      });
    }, 1500);
    return true;
  }
  if (extra.auditar === "ahora") encolarCierre(registroCierre(usuario.id, motivo, { detalle: extra.detalle }));
  // Queda explicado: ni otra pestaña ni la próxima carga registran otro cierre.
  marcarUsuarioCerrado(usuario, motivo);
  return true;
}

const AVISO_CONEXION = "sesion-conexion";
const VIGENCIA_MS = 15_000;
let verificado: { user: User; en: number } | null = null;
let enCurso: Promise<ResultadoSesion> | null = null;
let staffVerificado: string | null = null;
let verificando = 0;
// El navegador avisó de un cierre antes de que hubiera pantalla que bloquear (carga nueva).
let renovacionRechazada = false;

/**
 * El navegador avisó de que la sesión se cerró sin que nadie lo pidiera aquí. Devuelve true cuando
 * la pantalla queda bloqueada para reingresar (no hay que enviar al ingreso). Sin llamadas de acceso:
 * se ejecuta dentro del aviso del propio cliente.
 */
export function alCerrarseSesionSola(): boolean {
  if (bloqueoActual()) return true;
  if (cierreManualReciente()) return false;
  // Durante una verificación decide ella, que conoce el error exacto.
  if (verificando > 0) return puedeBloquear() && leerUsuarioRecordado() !== null;
  const inactividad = cierreInactividadReciente();
  if (inactividad) return bloquear("inactividad", { minutos: inactividad.minutos, auditar: "no" });
  const bloqueada = bloquear("error_renovacion", {
    auditar: "si-nadie-lo-explico",
    detalle: "El navegador no pudo renovar la sesión: el servidor la rechazó o se cerró desde otro equipo.",
  });
  if (!bloqueada) renovacionRechazada = true;
  return bloqueada;
}

/** Hay sesión otra vez (en esta pestaña o en otra): el mismo usuario continúa; otro recarga limpio. */
export function resolverBloqueoPorSesion(user: User): void {
  const bloqueo = bloqueoActual();
  if (!bloqueo) return;
  if (decisionReingreso(bloqueo.userId, user.id) === "recargar") {
    borrarHistorialSesion();
    registrarActividad();
    window.location.replace("/");
    return;
  }
  verificado = { user, en: Date.now() };
  recordarUsuarioSesion(user);
  registrarActividad();
  borrarMotivoCierre();
  reanudarConsultas();
  liberarBloqueo();
}

/** Ingreso desde la ventana de bloqueo. Devuelve el mensaje de error, o null si entró. */
export async function reingresar(email: string, password: string): Promise<string | null> {
  try {
    const { data, error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    if (error) {
      if (clasificarErrorSesion(error) === "red") return "No hay conexión en este momento. Inténtalo de nuevo.";
      return /invalid/i.test(error.message) ? "Credenciales inválidas. Verifica tu correo y contraseña." : error.message;
    }
    if (data.user) {
      resolverBloqueoPorSesion(data.user);
      // Solo la pestaña donde se escribió la contraseña anota los cierres pendientes.
      enviarCierresGuardados(data.user.id);
    }
    return null;
  } catch {
    return "No hay conexión en este momento. Inténtalo de nuevo.";
  }
}

/** Una sola verificación compartida por la entrada al área interna y sus pantallas. */
export async function verificarSesionApp(): Promise<ResultadoSesion> {
  await esperarReingreso();
  if (verificado && Date.now() - verificado.en < VIGENCIA_MS) {
    return { estado: "ok", user: verificado.user, sinConexion: false };
  }
  if (!enCurso) {
    let reintento = false;
    verificando += 1;
    enCurso = verificarSesion(supabase.auth, {
      usuarioPrevio: verificado?.user ?? null,
      alReintentar: () => { reintento = true; toast.loading("Reconectando…", { id: AVISO_CONEXION, duration: Infinity }); },
    }).then((resultado) => {
      if (resultado.estado === "ok") {
        renovacionRechazada = false;
        verificado = resultado.sinConexion ? verificado ?? { user: resultado.user, en: 0 } : { user: resultado.user, en: Date.now() };
        if (resultado.sinConexion) toast.warning("Sin conexión. Tu sesión sigue abierta; se reintentará al continuar.", { id: AVISO_CONEXION, duration: 8000 });
        else if (reintento) toast.success("Conexión restablecida", { id: AVISO_CONEXION, duration: 3000 });
        return resultado;
      }
      if (reintento) toast.dismiss(AVISO_CONEXION);
      if (resultado.estado === "sin-sesion") {
        verificado = null;
        staffVerificado = null;
        // Había un usuario del equipo en este navegador y nadie pidió cerrar: cierre inesperado.
        const recordado = leerUsuarioRecordado();
        if (recordado && !recordado.cerrada && !bloqueoActual() && !cierreManualReciente()) {
          const motivo = motivoPorError(resultado.detalle, renovacionRechazada);
          const detalle = [resultado.detalle?.nombre, resultado.detalle?.mensaje].filter(Boolean).join(": ");
          if (!bloquear(motivo, { auditar: "ahora", detalle })) {
            encolarCierre(registroCierre(recordado.id, motivo, { detalle }));
            guardarMotivoCierre(Date.now(), minutosLimite(), motivo);
            olvidarUsuarioRecordado();
          }
        }
      }
      return resultado;
    }).finally(() => { enCurso = null; verificando -= 1; });
  }
  const resultado = await enCurso;
  if (resultado.estado === "sin-sesion" && bloqueoActual()) {
    await esperarReingreso();
    return verificarSesionApp();
  }
  return resultado;
}

/** Para las pantallas que comprueban su propio rol: mismo resultado que la entrada, sin otra llamada. */
export async function usuarioRuta(): Promise<{ user: User | null }> {
  const resultado = await verificarSesionApp();
  if (resultado.estado === "ok") return { user: resultado.user };
  if (resultado.estado === "sin-conexion") throw new Error(MENSAJE_SIN_CONEXION);
  return { user: null };
}

/** ¿Tiene rol del equipo? Un fallo de red no convierte a nadie en «sin rol». */
export async function comprobarStaff(userId: string): Promise<"si" | "no"> {
  for (let intento = 0; intento < 3; intento++) {
    const { data, error } = await supabase.from("user_roles").select("role").eq("user_id", userId).limit(1);
    if (!error) {
      if (data && data.length > 0) { staffVerificado = userId; return "si"; }
      return "no";
    }
    if (intento < 2) await new Promise<void>((r) => setTimeout(r, 1000 * (intento + 1)));
  }
  if (staffVerificado === userId) return "si";
  throw new Error(MENSAJE_SIN_CONEXION);
}

async function conCerrojo(nombre: string, trabajo: () => Promise<void>): Promise<void> {
  try {
    if (typeof navigator !== "undefined" && navigator.locks?.request) { await navigator.locks.request(nombre, trabajo); return; }
  } catch { /* sin cerrojos: se hace directamente */ }
  await trabajo();
}

/**
 * Cierre automático: solo este navegador; los demás equipos siguen conectados. Con
 * `conservarPantalla` la pantalla queda bloqueada para entrar de nuevo sobre ella (devuelve true);
 * sin pantalla que conservar, se limpia todo y quien llama envía al ingreso.
 */
export async function cerrarSesionPorInactividad(
  queryClient: QueryClient,
  opciones: { conservarPantalla?: boolean } = {},
): Promise<boolean> {
  const minutos = minutosLimite();
  const ahora = Date.now();
  const ultima = leerUltimaActividad();
  const usuario = leerUsuarioRecordado() ?? (verificado ? { id: verificado.user.id, email: verificado.user.email ?? "" } : null);
  // Con varias pestañas abiertas todas llegan aquí a la vez: el cerrojo deja que solo una lo registre.
  await conCerrojo("adecomex-cierre-inactividad", async () => {
    const yaRegistrado = cierreInactividadReciente(Date.now()) !== null;
    guardarMotivoCierre(ahora, minutos);
    if (usuario && !yaRegistrado) {
      await registrarCierre(
        registroCierre(usuario.id, "inactividad", { minutos: ultima === null ? minutos : minutosSinActividad(ahora, ultima) }),
        insertarAuditoria,
      );
    }
  });
  const conservada = opciones.conservarPantalla === true && bloquear("inactividad", { minutos, auditar: "no" });
  verificado = null;
  staffVerificado = null;
  if (!conservada) {
    olvidarActividad();
    olvidarUsuarioRecordado();
    try { await queryClient.cancelQueries(); } catch { /* nada que cancelar */ }
    queryClient.clear();
    borrarHistorialSesion();
  }
  try { await supabase.auth.signOut({ scope: "local" }); } catch { /* sin red: la sesión local ya se borró */ }
  return conservada;
}

/** Botón «Cerrar sesión» y «Cerrar sesión ahora» del aviso: cierra en todos los equipos. */
export async function cerrarSesionManual(queryClient: QueryClient): Promise<void> {
  marcarCierreManual();
  const usuario = leerUsuarioRecordado() ?? (verificado ? { id: verificado.user.id, email: verificado.user.email ?? "" } : null);
  if (usuario) await registrarCierre(registroCierre(usuario.id, "manual", { alcance: "todos" }), insertarAuditoria, { plazoMs: 3000 });
  olvidarActividad();
  olvidarUsuarioRecordado();
  verificado = null;
  staffVerificado = null;
  try { await queryClient.cancelQueries(); } catch { /* nada que cancelar */ }
  queryClient.clear();
  borrarHistorialSesion();
  marcarCierreManual();
  try { await supabase.auth.signOut(); } catch { /* sin red: la sesión local ya se borró */ }
}
