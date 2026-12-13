import type { QueryClient } from "@tanstack/react-query";
import type { AuthError, User } from "@supabase/supabase-js";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { borrarHistorialSesion } from "@/lib/asistente-virtual";
import { guardarMotivoCierre, olvidarActividad } from "@/lib/sesion-inactividad";

/**
 * Verificación de sesión del área interna. Un fallo de red nunca se trata como sesión cerrada:
 * se reintenta y, si el usuario ya estaba verificado en esta pestaña, sigue trabajando.
 */
export type ResultadoSesion =
  | { estado: "ok"; user: User; sinConexion: boolean }
  | { estado: "sin-sesion" }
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
    if (clasificarErrorSesion(fallo) === "sesion") return { estado: "sin-sesion" };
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

const AVISO_CONEXION = "sesion-conexion";
const VIGENCIA_MS = 15_000;
let verificado: { user: User; en: number } | null = null;
let enCurso: Promise<ResultadoSesion> | null = null;
let staffVerificado: string | null = null;

/** Una sola verificación compartida por la entrada al área interna y sus pantallas. */
export function verificarSesionApp(): Promise<ResultadoSesion> {
  if (verificado && Date.now() - verificado.en < VIGENCIA_MS) {
    return Promise.resolve({ estado: "ok", user: verificado.user, sinConexion: false });
  }
  if (enCurso) return enCurso;
  let reintento = false;
  enCurso = verificarSesion(supabase.auth, {
    usuarioPrevio: verificado?.user ?? null,
    alReintentar: () => { reintento = true; toast.loading("Reconectando…", { id: AVISO_CONEXION, duration: Infinity }); },
  }).then((resultado) => {
    if (resultado.estado === "ok") {
      verificado = resultado.sinConexion ? verificado ?? { user: resultado.user, en: 0 } : { user: resultado.user, en: Date.now() };
      if (resultado.sinConexion) toast.warning("Sin conexión. Tu sesión sigue abierta; se reintentará al continuar.", { id: AVISO_CONEXION, duration: 8000 });
      else if (reintento) toast.success("Conexión restablecida", { id: AVISO_CONEXION, duration: 3000 });
    } else {
      if (reintento) toast.dismiss(AVISO_CONEXION);
      if (resultado.estado === "sin-sesion") { verificado = null; staffVerificado = null; }
    }
    return resultado;
  }).finally(() => { enCurso = null; });
  return enCurso;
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

/** Cierre automático: solo este navegador; los demás equipos siguen conectados. */
export async function cerrarSesionPorInactividad(queryClient: QueryClient): Promise<void> {
  guardarMotivoCierre();
  olvidarActividad();
  verificado = null;
  staffVerificado = null;
  try { await queryClient.cancelQueries(); } catch { /* nada que cancelar */ }
  queryClient.clear();
  borrarHistorialSesion();
  try { await supabase.auth.signOut({ scope: "local" }); } catch { /* sin red: la sesión local ya se borró */ }
}

/** «Cerrar sesión ahora» del aviso: igual que el botón manual, cierra en todos los equipos. */
export async function cerrarSesionManual(queryClient: QueryClient): Promise<void> {
  olvidarActividad();
  verificado = null;
  staffVerificado = null;
  try { await queryClient.cancelQueries(); } catch { /* nada que cancelar */ }
  queryClient.clear();
  borrarHistorialSesion();
  try { await supabase.auth.signOut(); } catch { /* sin red: la sesión local ya se borró */ }
}
