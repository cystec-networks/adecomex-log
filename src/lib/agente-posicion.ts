export const AGENTE_PREFERENCIA = "agente-posicion:v1";
export const UMBRAL_ARRASTRE_AGENTE = 5;
export type PosicionAgente = { x: number | null; y: number | null; pequeno: boolean };
export const AGENTE_INICIAL: PosicionAgente = { x: null, y: null, pequeno: false };
export function superaUmbralArrastre(dx: number, dy: number) {
  return Math.hypot(dx, dy) > UMBRAL_ARRASTRE_AGENTE;
}
export function normalizarPosicionAgente(valor: unknown): PosicionAgente {
  const v = valor && typeof valor === "object" ? valor as Record<string, unknown> : {};
  const numero = (n: unknown) => typeof n === "number" && Number.isFinite(n) ? Math.min(1, Math.max(0, n)) : null;
  return { x: numero(v["x"]), y: numero(v["y"]), pequeno: v["pequeno"] === true };
}
export function limitarAgente(x: number, y: number, ancho: number, alto: number, ventana: { ancho: number; alto: number }) {
  return { x: Math.max(8, Math.min(x, ventana.ancho - ancho - 8)), y: Math.max(8, Math.min(y, ventana.alto - alto - 8)) };
}
export function ubicarAgente(pref: PosicionAgente, ancho: number, alto: number, ventana: { ancho: number; alto: number }) {
  return limitarAgente(pref.x === null ? ventana.ancho - ancho - 16 : 8 + pref.x * Math.max(0, ventana.ancho - ancho - 16),
    pref.y === null ? ventana.alto - alto - 16 : 8 + pref.y * Math.max(0, ventana.alto - alto - 16), ancho, alto, ventana);
}
export function guardarCoordenadasAgente(x: number, y: number, ancho: number, alto: number, ventana: { ancho: number; alto: number }) {
  const p = limitarAgente(x, y, ancho, alto, ventana);
  return { x: (p.x - 8) / Math.max(1, ventana.ancho - ancho - 16), y: (p.y - 8) / Math.max(1, ventana.alto - alto - 16) };
}
