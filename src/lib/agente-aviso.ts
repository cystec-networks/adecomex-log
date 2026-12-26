import type { Reminder } from "./reminders-reglas";
import { avisoViajeSinFacturar, type FilaViajeFacturado } from "./viaje-sin-facturar";

export const AGENTE_MENSAJES = "agente-mensajes:v1";
export const AGENTE_AVISO_MS = 8000;
export type AvisoAgente = { id: string; texto: string; href: string };
export function mensajesAgenteActivos(valor: unknown): boolean { return valor !== false; }
export function puedeAnimarAgente(activado: boolean, reducirMovimiento: boolean, pestanaActiva: boolean) {
  return activado && !reducirMovimiento && pestanaActiva;
}
export function elegirAvisoAgente(reminders: Reminder[], viajes: FilaViajeFacturado[]): AvisoAgente | null {
  const orden = { critica: 0, alta: 1, media: 2 };
  const r = [...reminders].sort((a, b) => orden[a.severity] - orden[b.severity])[0];
  if (r) return { id: r.id, texto: r.title.slice(0, 130), href: r.href };
  const viaje = viajes.map(avisoViajeSinFacturar).find((a) => a !== null);
  return viaje ? { id: viaje.transporteId, texto: `Posible viaje sin facturar: ${viaje.transporte}`, href: `/transportes/${viaje.transporteId}` } : null;
}
export type RectAgente = { x: number; y: number; width: number; height: number };
export function seSolapan(a: RectAgente, b: RectAgente) {
  return a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y;
}
export function colocarBurbuja(icono: RectAgente, pantalla: { ancho: number; alto: number }, botones: RectAgente[]) {
  const width = Math.min(260, pantalla.ancho - 16), height = 104;
  const candidatos = [
    { x: icono.x - width - 10, y: icono.y + icono.height - height },
    { x: icono.x + icono.width + 10, y: icono.y },
    { x: icono.x + icono.width - width, y: icono.y - height - 10 },
    { x: icono.x, y: icono.y + icono.height + 10 },
  ];
  return candidatos.map((p) => ({ ...p, width, height })).find((p) =>
    p.x >= 8 && p.y >= 8 && p.x + width <= pantalla.ancho - 8 && p.y + height <= pantalla.alto - 8
    && !botones.some((b) => seSolapan(p, b))) ?? null;
}
export function puedeMostrarAviso(activo: boolean, visto: boolean, aviso: AvisoAgente | null) { return activo && !visto && aviso !== null; }
export function avisoVigente(inicio: number, ahora: number) { return ahora - inicio < AGENTE_AVISO_MS; }