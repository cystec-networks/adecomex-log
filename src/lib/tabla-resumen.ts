/**
 * Recuadros de resumen plegables encima de una tabla de la zona común. La
 * elección de la persona se guarda en su cuenta; sin elección de plegado, el
 * resumen solo se pliega cuando la tabla no conservaría su mínimo (cinco filas
 * más la barra horizontal) dentro de la ventana.
 */
export type PreferenciaResumenTabla = { plegado?: boolean; actualizadoEn?: string };
export type EstadoResumenTabla = "abierto" | "plegado" | "plegado-automatico";

export function normalizarResumenTabla(valor: unknown): PreferenciaResumenTabla {
  const registro = valor && typeof valor === "object" ? (valor as Record<string, unknown>) : null;
  const plegado = registro?.["plegado"];
  if (typeof plegado !== "boolean") return {};
  const fecha = registro?.["actualizadoEn"];
  return typeof fecha === "string" && Number.isFinite(Date.parse(fecha)) ? { plegado, actualizadoEn: fecha } : { plegado };
}

export function elegirResumenTabla(plegado: boolean, ahora: Date): PreferenciaResumenTabla {
  return { plegado, actualizadoEn: ahora.toISOString() };
}

/** ¿Queda el mínimo de la tabla a la vista con el resumen desplegado? `altoResto` es todo lo que no es la tabla, con el resumen abierto. */
export function cabeResumenTabla(altoArea: number, altoResto: number, minimoTabla: number): boolean {
  // Heights arrive rounded to whole pixels while the minimum may be fractional: a one-pixel shortfall must already fold.
  return altoArea - altoResto >= Math.floor(minimoTabla);
}

export function estadoResumenTabla({ plegadoElegido, cabe, abiertoAhora }: {
  /** Elección guardada en la cuenta; `undefined` si nunca eligió. */
  plegadoElegido: boolean | undefined;
  cabe: boolean;
  /** La persona lo desplegó a mano en esta visita aunque no quepa. */
  abiertoAhora: boolean;
}): EstadoResumenTabla {
  if (abiertoAhora) return "abierto";
  if (plegadoElegido === true) return "plegado";
  return cabe ? "abierto" : "plegado-automatico";
}
