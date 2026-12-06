import { USUARIO_VISTA_PREVIA_BARRA } from "./barra-expediente-vista-previa";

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
  return usuarioId === USUARIO_VISTA_PREVIA_BARRA;
}

export function claveInterfazEscritorio(usuarioId: string) {
  return `adecomex:interfaz-escritorio:v1:${usuarioId}`;
}

export function normalizarTamanoInterfaz(valor: unknown): TamanoInterfaz {
  return TAMANOS_INTERFAZ.includes(valor as TamanoInterfaz) ? valor as TamanoInterfaz : "compacta";
}

export function normalizarPreferenciasInterfaz(usuarioId: string | null | undefined, valor: unknown): PreferenciasInterfazEscritorio {
  const disponible = puedeVerInterfazEscritorio(usuarioId);
  const registro = valor && typeof valor === "object" ? valor as Record<string, unknown> : {};
  return {
    activa: disponible && registro.activa !== false,
    tamano: normalizarTamanoInterfaz(registro.tamano),
    menuAbierto: typeof registro.menuAbierto === "boolean" ? registro.menuAbierto : false,
    menuFlotante: typeof registro.menuFlotante === "boolean" ? registro.menuFlotante : true,
    ...(typeof registro.actualizadoEn === "string" ? { actualizadoEn: registro.actualizadoEn } : {}),
  };
}
