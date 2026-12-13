import { esHostVistaPrevia } from "./sesion-inactividad";

/**
 * Presentation rollout only; never grants permission to any operation.
 * Activation for the whole team is this single switch (plus publishing).
 */
export const PRESENTACION_NUEVA_PARA_EQUIPO = false;
export const USUARIOS_PRESENTACION_NUEVA: readonly string[] = ["301fd236-8cc0-4307-a1d5-4597fda4004d"];
/** Test-only switch honoured exclusively on preview/local hosts, never on the published app. */
export const CLAVE_PRUEBA_PRESENTACION = "adecomex:presentacion-prueba";

export const CLAVE_CUENTA_PRESENTACION = "presentacion-vistas-v1";
export const EVENTO_PRESENTACION = "adecomex:presentacion-vistas";
export const claveLocalPresentacion = (usuarioId: string) => `adecomex:presentacion-vistas:v1:${usuarioId}`;

export type PreferenciasPresentacion = {
  listado: boolean;
  barra: boolean;
  panel: boolean;
  marco: boolean;
  actualizadoEn?: string;
};

export const PRESENTACION_INICIAL: PreferenciasPresentacion = { listado: true, barra: true, panel: true, marco: true };
export const PRESENTACION_ANTERIOR = { listado: false, barra: false, panel: false, marco: false } as const;

function pruebaEnVistaPrevia(): boolean {
  if (typeof window === "undefined" || !esHostVistaPrevia(window.location.hostname)) return false;
  try { return window.localStorage.getItem(CLAVE_PRUEBA_PRESENTACION) === "1"; } catch { return false; }
}

export function puedeVerPresentacionNueva(usuarioId: string | null | undefined): boolean {
  if (!usuarioId) return false;
  return PRESENTACION_NUEVA_PARA_EQUIPO || USUARIOS_PRESENTACION_NUEVA.includes(usuarioId) || pruebaEnVistaPrevia();
}

export function normalizarPresentacion(valor: unknown): PreferenciasPresentacion {
  const r = valor && typeof valor === "object" ? valor as Record<string, unknown> : {};
  const leer = (clave: keyof typeof PRESENTACION_ANTERIOR) => typeof r[clave] === "boolean" ? r[clave] as boolean : PRESENTACION_INICIAL[clave];
  return {
    listado: leer("listado"),
    barra: leer("barra"),
    panel: leer("panel"),
    marco: leer("marco"),
    ...(typeof r["actualizadoEn"] === "string" ? { actualizadoEn: r["actualizadoEn"] } : {}),
  };
}

/**
 * One-time carry-over of the per-browser choices that existed before they moved to the account.
 * Undated on purpose: any dated choice already saved in the account wins over it.
 */
export function migrarPresentacionLocal(anteriores: { listado: string | null; barra: string | null; panel: string | null; marco: string | null }): PreferenciasPresentacion {
  return {
    listado: anteriores.listado !== "anterior",
    barra: anteriores.barra !== "anterior",
    panel: anteriores.panel !== "anterior",
    marco: anteriores.marco !== "false",
  };
}

/** True when the person is entirely on the previous version (the per-person rollback button). */
export function enVersionAnterior(preferencias: PreferenciasPresentacion, composicionFija: boolean): boolean {
  return !composicionFija && !preferencias.listado && !preferencias.barra && !preferencias.panel && !preferencias.marco;
}
