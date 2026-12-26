/**
 * Aviso «Posible viaje sin facturar» (Francisco López, 26/12/2026).
 *
 * Aparece cuando un Transporte entregado tiene facturado, contando solo renglones de transporte
 * (sin gestión aduanal, reembolsos ni ITBIS), menos que viajes × precio del comprobante por más de RD$ 1.00.
 * No bloquea nada; se cierra solo al completarse la facturación o a mano con motivo y Auditoría.
 * Los importes vienen de la vista `v_transporte_viajes_facturados`; aquí solo se decide y se arma el texto.
 */
export const TOLERANCIA_VIAJE_SIN_FACTURAR = 1;

export const MOTIVOS_CIERRE_AVISO = [
  { value: "precio_especial", label: "Precio especial acordado" },
  { value: "viaje_cancelado", label: "Viaje cancelado" },
  { value: "otro", label: "Otro (con nota)" },
] as const;
export type MotivoCierreAviso = (typeof MOTIVOS_CIERRE_AVISO)[number]["value"];

export type FilaViajeFacturado = {
  transporte_id?: string | null;
  numero_viaje?: string | null;
  estado?: string | null;
  cantidad_viajes?: number | string | null;
  total_pedido?: number | string | null;
  facturado_transporte?: number | string | null;
  cierre_id?: string | null;
};

export type AvisoViajeSinFacturar = {
  transporteId: string;
  transporte: string;
  viajes: number;
  total: number;
  facturado: number;
  falta: number;
  texto: string;
};

const r2 = (v: number) => Math.round((v + Number.EPSILON) * 100) / 100;
const num = (v: unknown) => {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
};
const fmt = (n: number) => `RD$ ${n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const ESTADOS_ENTREGADOS = new Set(["entregado", "facturado"]);

export function avisoViajeSinFacturar(f: FilaViajeFacturado): AvisoViajeSinFacturar | null {
  if (!f.transporte_id || !f.numero_viaje || f.cierre_id) return null;
  if (!ESTADOS_ENTREGADOS.has(f.estado ?? "")) return null;
  const total = r2(num(f.total_pedido));
  const facturado = r2(num(f.facturado_transporte));
  const viajes = num(f.cantidad_viajes);
  // Sin total del pedido no hay con qué comparar; sin nada facturado es «Sin facturar», no un viaje olvidado.
  if (!(total > 0) || !(facturado > 0)) return null;
  const falta = r2(total - facturado);
  if (falta <= TOLERANCIA_VIAJE_SIN_FACTURAR) return null;
  return {
    transporteId: f.transporte_id, transporte: f.numero_viaje, viajes, total, facturado, falta,
    texto: `Posible viaje sin facturar: ${f.numero_viaje} facturado ${fmt(facturado)} de ${fmt(total)} (${viajes} ${viajes === 1 ? "viaje" : "viajes"}); faltan ${fmt(falta)}`,
  };
}

/** «Otro» exige una nota; los demás motivos no. */
export function cierreAvisoValido(motivo: string, nota: string): boolean {
  if (!MOTIVOS_CIERRE_AVISO.some((m) => m.value === motivo)) return false;
  return motivo !== "otro" || nota.trim().length >= 3;
}
