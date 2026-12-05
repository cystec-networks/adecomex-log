const CLAVE_RECARGA_MODULO = "adecomex.recarga-modulo";
const INTERVALO_ENTRE_RECARGAS_MS = 30_000;
let reintentosEnCurso = 0;
let marcaFalloGlobal = 0;

/** Errores típicos de un chunk que dejó de existir después de publicar. */
export function esFalloModuloDinamico(error: unknown): boolean {
  const texto = error instanceof Error ? error.message : String(error ?? "");
  return /Failed to fetch dynamically imported module|error loading dynamically imported module|Importing a module script failed|Unable to preload CSS|Load failed for module|dynamically imported module/i.test(texto);
}

/** React.lazy y cargas manuales pueden compartir este único reintento. */
export async function importarModuloConReintento<T>(cargar: () => Promise<T>, esperarMs = 150): Promise<T> {
  try {
    return await cargar();
  } catch (primero) {
    if (!esFalloModuloDinamico(primero)) throw primero;
  }
  reintentosEnCurso += 1;
  try {
    if (esperarMs > 0) await new Promise((resolve) => setTimeout(resolve, esperarMs));
    const modulo = await cargar();
    marcaFalloGlobal = 0;
    return modulo;
  } catch (segundo) {
    // El llamador (visor o límite de ruta) decide el destino de la recarga.
    marcaFalloGlobal = 0;
    throw segundo;
  } finally {
    reintentosEnCurso = Math.max(0, reintentosEnCurso - 1);
  }
}

/** Recarga una sola vez por destino y ventana de tiempo; nunca crea un bucle. */
export function recargarPorModuloDesactualizado(destino?: string, ahora = Date.now()): boolean {
  if (typeof window === "undefined") return false;
  const href = destino || window.location.href;
  try {
    const previo = JSON.parse(window.sessionStorage.getItem(CLAVE_RECARGA_MODULO) || "null") as { href?: string; ahora?: number } | null;
    if (previo?.href === href && typeof previo.ahora === "number" && ahora - previo.ahora < INTERVALO_ENTRE_RECARGAS_MS) return false;
    window.sessionStorage.setItem(CLAVE_RECARGA_MODULO, JSON.stringify({ href, ahora }));
  } catch {
    // La recarga sigue siendo preferible a conservar una aplicación incompleta.
  }
  if (destino && destino !== window.location.href) window.location.assign(destino);
  else window.location.reload();
  return true;
}

/** Vite avisa aquí también de rutas, editores y otros módulos cargados bajo demanda. */
export function instalarRecuperacionModulos(): () => void {
  const alFallo = (evento: Event) => {
    const error = (evento as Event & { payload?: unknown; reason?: unknown }).payload
      ?? (evento as PromiseRejectionEvent).reason;
    if (!esFalloModuloDinamico(error)) return;
    evento.preventDefault();
    const marca = Date.now();
    marcaFalloGlobal = marca;
    // Si el importador ya está haciendo su reintento explícito, este lo termina.
    window.setTimeout(() => {
      if (marcaFalloGlobal === marca && reintentosEnCurso === 0) recargarPorModuloDesactualizado();
    }, 500);
  };
  window.addEventListener("vite:preloadError", alFallo);
  window.addEventListener("unhandledrejection", alFallo);
  return () => {
    window.removeEventListener("vite:preloadError", alFallo);
    window.removeEventListener("unhandledrejection", alFallo);
  };
}
