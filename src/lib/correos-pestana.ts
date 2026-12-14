/**
 * Pestaña con la que abre Correos. Con solicitudes pendientes siempre abre en
 * «Solicitudes»; sin pendientes abre en la última pestaña que la persona eligió
 * (guardada en su cuenta) y, si nunca eligió, en «Registro de correos».
 */
export type PestanaCorreos = "solicitudes" | "registro";
export type PreferenciaPestanaCorreos = { pestana?: PestanaCorreos; actualizadoEn?: string };

export function normalizarPestanaCorreos(valor: unknown): PreferenciaPestanaCorreos {
  const registro = valor && typeof valor === "object" ? (valor as Record<string, unknown>) : null;
  const pestana = registro?.["pestana"];
  if (pestana !== "solicitudes" && pestana !== "registro") return {};
  const fecha = registro?.["actualizadoEn"];
  return typeof fecha === "string" && Number.isFinite(Date.parse(fecha)) ? { pestana, actualizadoEn: fecha } : { pestana };
}

export function elegirPestanaCorreos(pestana: PestanaCorreos, ahora: Date): PreferenciaPestanaCorreos {
  return { pestana, actualizadoEn: ahora.toISOString() };
}

export function pestanaCorreos({ elegidaAhora, enlaceARegistro, cargando, pendientes, recordada }: {
  /** Pestaña pulsada durante esta visita; manda sobre todo lo demás. */
  elegidaAhora: PestanaCorreos | null;
  /** El enlace apunta a un correo o filtro del Registro. */
  enlaceARegistro: boolean;
  /** Aún no se sabe cuántas solicitudes hay. */
  cargando: boolean;
  pendientes: number;
  /** Última pestaña elegida, guardada en la cuenta. */
  recordada: PestanaCorreos | undefined;
}): PestanaCorreos {
  if (elegidaAhora) return elegidaAhora;
  if (enlaceARegistro) return "registro";
  if (pendientes > 0) return "solicitudes";
  // While counting, keep «Solicitudes» (it shows «Cargando…») so nothing jumps when pending requests do exist.
  if (cargando) return "solicitudes";
  return recordada ?? "registro";
}
