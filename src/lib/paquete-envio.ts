/** Estado de envío y plan de guardado de paquetes regenerables (Rectificación Técnica, Factura cliente). */
export const TIPOS_PAQUETE = ["Paquete Rectificación Técnica", "Paquete de Envío Factura Cliente"] as const;
export const ACCION_CORREO_DGA = "correo_dga_preparado";
export const ACCION_CORREO_CLIENTE = "correo_cliente_preparado";
export const accionCorreoPaquete = (tipo: string) => tipo === TIPOS_PAQUETE[1] ? ACCION_CORREO_CLIENTE : ACCION_CORREO_DGA;

export type FilaPaquete = { id: string; storage_path: string | null; enviado_en?: string | null };
export type EstadoEnvio = { estado: "enviado"; fecha: string } | { estado: "posible" } | { estado: "nuevo" };

export const nombreBase = (ruta?: string | null) => (ruta ?? "").split("/").pop() ?? "";

/** Archivos citados por «Preparar correo DGA» (Auditoría `cambios.archivo`). */
export function archivosConCorreo(auditorias: { cambios: unknown }[]): Set<string> {
  const s = new Set<string>();
  for (const a of auditorias) {
    const c = a.cambios as { archivo?: unknown } | null;
    if (c && typeof c.archivo === "string" && c.archivo) s.add(c.archivo);
  }
  return s;
}

export function estadoEnvioPaquete(fila: FilaPaquete, correos: Set<string>): EstadoEnvio {
  if (fila.enviado_en) return { estado: "enviado", fecha: fila.enviado_en };
  const base = nombreBase(fila.storage_path);
  if (base && correos.has(base)) return { estado: "posible" };
  return { estado: "nuevo" };
}

/**
 * Los paquetes enviados o posiblemente enviados se conservan intactos. Entre los demás, el más reciente
 * se actualiza con el archivo nuevo, los duplicados se quitan y sus archivos van a la Papelera.
 */
export function planGuardadoPaquete(filas: FilaPaquete[], correos: Set<string>, rutaNueva: string) {
  const protegidas = filas.filter((f) => estadoEnvioPaquete(f, correos).estado !== "nuevo");
  const libres = filas.filter((f) => estadoEnvioPaquete(f, correos).estado === "nuevo");
  const rutasPapelera = [...new Set(libres.map((f) => f.storage_path?.trim()).filter((r): r is string => !!r && r !== rutaNueva))];
  return {
    actualizarId: libres[0]?.id ?? null,
    eliminarIds: libres.slice(1).map((f) => f.id),
    rutasPapelera,
    protegidas,
  };
}

export function etiquetaEnviado(tipo: string) {
  return tipo === TIPOS_PAQUETE[1] ? "Enviado al cliente" : "Enviado a la DGA";
}

/** Texto informativo que se muestra antes de guardar. */
export function avisoPaqueteAnterior(tipo: string, plan: ReturnType<typeof planGuardadoPaquete>, fmt: (iso: string) => string, correos: Set<string>) {
  const partes: string[] = [];
  for (const p of plan.protegidas) {
    const e = estadoEnvioPaquete(p, correos);
    partes.push(e.estado === "enviado"
      ? `El paquete «${nombreBase(p.storage_path)}» figura como ${etiquetaEnviado(tipo)} · ${fmt(e.fecha)}: se conservará y el nuevo se guardará junto a él.`
      : `El paquete «${nombreBase(p.storage_path)}» figura como Posiblemente enviado: se conservará y el nuevo se guardará junto a él.`);
  }
  if (plan.rutasPapelera.length) partes.push("El paquete anterior sin enviar irá a la Papelera de archivos por 30 días (restaurable).");
  if (!plan.protegidas.length && !plan.rutasPapelera.length) partes.push("Es el primer paquete de este tipo en el Expediente.");
  return partes;
}
