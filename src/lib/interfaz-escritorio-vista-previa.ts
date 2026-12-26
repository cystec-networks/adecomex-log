import { puedeVerPresentacionNueva, USUARIOS_PRESENTACION_NUEVA } from "./presentacion-vistas";

export const ANCHO_MINIMO_ESCRITORIO = 1000;
/** Below this window width the sidebar shows icons only and opens over the content. */
export const ANCHO_MENU_FIJO = 1200;
export const EVENTO_INTERFAZ_ESCRITORIO = "adecomex:interfaz-escritorio-preferencia";
export const TAMANOS_INTERFAZ = ["compacta", "normal", "amplia"] as const;
export type TamanoInterfaz = typeof TAMANOS_INTERFAZ[number];
export type ModoInterfaz = "escritorio" | "tactil" | "adaptable";

export type PreferenciasInterfazEscritorio = {
  activa: boolean;
  tamano: TamanoInterfaz;
  menuAbierto: boolean;
  menuFlotante: boolean;
  actualizadoEn?: string;
};

export const ETIQUETAS_TAMANO: Record<TamanoInterfaz, string> = {
  compacta: "Compacta",
  normal: "Normal",
  amplia: "Amplia",
};

export function puedeVerInterfazEscritorio(usuarioId: string | null | undefined) {
  return puedeVerPresentacionNueva(usuarioId);
}

export function claveInterfazEscritorio(usuarioId: string) {
  return `adecomex:interfaz-escritorio:v1:${usuarioId}`;
}

/**
 * Starting point for whoever never chose: Normal with the sidebar open.
 * The original preview accounts keep the Compacta/closed start they were given.
 */
export function inicialesInterfaz(usuarioId: string | null | undefined): { tamano: TamanoInterfaz; menuAbierto: boolean } {
  return usuarioId && USUARIOS_PRESENTACION_NUEVA.includes(usuarioId)
    ? { tamano: "compacta", menuAbierto: false }
    : { tamano: "normal", menuAbierto: true };
}

export function normalizarTamanoInterfaz(valor: unknown, inicial: TamanoInterfaz = "normal"): TamanoInterfaz {
  return TAMANOS_INTERFAZ.includes(valor as TamanoInterfaz) ? valor as TamanoInterfaz : inicial;
}

export function normalizarPreferenciasInterfaz(usuarioId: string | null | undefined, valor: unknown): PreferenciasInterfazEscritorio {
  const disponible = puedeVerInterfazEscritorio(usuarioId);
  const registro = valor && typeof valor === "object" ? valor as Record<string, unknown> : {};
  const inicial = inicialesInterfaz(usuarioId);
  return {
    // Fase 1: la composición nueva es fija; tamaño y menú lateral siguen siendo personales.
    activa: disponible,
    tamano: normalizarTamanoInterfaz(registro.tamano, inicial.tamano),
    menuAbierto: typeof registro.menuAbierto === "boolean" ? registro.menuAbierto : inicial.menuAbierto,
    menuFlotante: typeof registro.menuFlotante === "boolean" ? registro.menuFlotante : true,
    ...(typeof registro.actualizadoEn === "string" ? { actualizadoEn: registro.actualizadoEn } : {}),
  };
}
