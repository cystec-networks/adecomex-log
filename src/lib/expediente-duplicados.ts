type ErrorDatos = { code?: string; message?: string; details?: string; constraint?: string };
export type DuplicadoExpediente = { campo: string; valor: string; restriccion?: string; entreOperaciones: boolean };

/** Only diagnose a database rejection; never infer that a value is free. */
export function diagnosticarDuplicadoExpediente(error: unknown, valores: Record<string, unknown> = {}): DuplicadoExpediente | null {
  if (!error || typeof error !== "object") return null;
  const e = error as ErrorDatos;
  if (e.code !== "23505") return null;
  const mensaje = e.message ?? "";
  const clave = /Key \(([^)]+)\)=\((.*)\) already exists/i.exec(e.details ?? "");
  const operacion = /^El número (.+) ya pertenece a otra operación\.?$/i.exec(mensaje);
  const restriccion = e.constraint ?? /unique constraint "([^"]+)"/i.exec(mensaje)?.[1];
  const conocido = restriccion === "expedientes_numero_key" ? "numero"
    : restriccion === "idx_expedientes_numero_vuce_unico" ? "numero_vuce" : undefined;
  const campo = operacion ? "numero" : clave?.[1] ?? conocido ?? restriccion ?? "restricción única no identificada";
  return {
    campo,
    valor: operacion?.[1] ?? clave?.[2] ?? String(valores[campo] ?? ""),
    restriccion,
    entreOperaciones: !!operacion,
  };
}

export async function mensajeDuplicadoExpediente(
  error: unknown,
  valores: Record<string, unknown>,
  buscar: (campo: string, valor: string) => Promise<string | null>,
  buscarOperacion?: (numero: string) => Promise<string | null>,
): Promise<string | null> {
  const conflicto = diagnosticarDuplicadoExpediente(error, valores);
  if (!conflicto) return null;
  const etiquetas: Record<string, string> = { numero: "número de Expediente", numero_vuce: "número de permiso VUCE", bl_awb: "BL/AWB", id: "identificador del registro" };
  const etiqueta = etiquetas[conflicto.campo] ?? conflicto.campo;
  let expediente: string | null = null;
  if (conflicto.valor && etiquetas[conflicto.campo]) {
    try { expediente = await buscar(conflicto.campo, conflicto.valor); } catch { /* RLS/network cannot override the rejection. */ }
  }
  let operacion: string | null = null;
  if (!expediente && conflicto.entreOperaciones && conflicto.valor && buscarOperacion) {
    try { operacion = await buscarOperacion(conflicto.valor); } catch { /* sin nombre: queda el texto general */ }
  }
  const valor = conflicto.valor ? ` «${conflicto.valor}»` : "";
  const destino = expediente ? ` en el Expediente ${expediente}` : operacion ? ` en ${operacion}` : conflicto.entreOperaciones ? " en otra operación (Expediente, Orden o Cotización de Compra)" : " en otro registro";
  return `El ${etiqueta}${valor} ya existe${destino}. No se guardaron los cambios; revisa ese campo e intenta de nuevo.`;
}

export const GUARDADO_SIN_CAUSA = "No se pudo guardar, intenta de nuevo";
/** Códigos con los que nuestras reglas de base de datos explican el rechazo en español. */
const CODIGOS_CON_MENSAJE = new Set(["P0001", "23514", "22023"]);

/** Causa real de un guardado fallido cuando se conoce; el aviso general solo como último recurso. */
export function causaGuardadoExpediente(error: unknown): string {
  const e = (error && typeof error === "object" ? error : {}) as ErrorDatos;
  const mensaje = String(e.message ?? "").trim();
  if (/failed to fetch|networkerror|load failed/i.test(mensaje)) return "No se pudo guardar: sin conexión con el servidor. Revisa tu internet e intenta de nuevo.";
  if (e.code === "42501") return "No se pudo guardar: tu usuario no tiene permiso para hacer este cambio.";
  if (!mensaje) return GUARDADO_SIN_CAUSA;
  if (e.code && !CODIGOS_CON_MENSAJE.has(e.code)) return `${GUARDADO_SIN_CAUSA} (detalle: ${mensaje})`;
  return mensaje;
}
