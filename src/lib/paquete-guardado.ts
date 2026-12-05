import { supabase } from "@/integrations/supabase/client";
import { ACCION_CORREO_DGA, TIPOS_PAQUETE, archivosConCorreo, avisoPaqueteAnterior, planGuardadoPaquete } from "@/lib/paquete-envio";

type TipoPaquete = (typeof TIPOS_PAQUETE)[number];
const fmtFecha = (iso: string) => new Date(iso).toLocaleDateString("es-DO", { timeZone: "America/Santo_Domingo", day: "2-digit", month: "2-digit", year: "numeric" });

async function leerEstado(expedienteId: string, tipo: TipoPaquete) {
  const [filasRes, audRes] = await Promise.all([
    supabase.from("documentos").select("id, storage_path, enviado_en").eq("expediente_id", expedienteId).eq("tipo", tipo)
      .order("created_at", { ascending: false }).order("id"),
    tipo === TIPOS_PAQUETE[0]
      ? supabase.from("auditoria").select("cambios").eq("entidad_id", expedienteId).eq("accion", ACCION_CORREO_DGA)
      : Promise.resolve({ data: [] as { cambios: unknown }[], error: null }),
  ]);
  if (filasRes.error) throw filasRes.error;
  if (audRes.error) throw audRes.error;
  return { filas: filasRes.data ?? [], correos: archivosConCorreo(audRes.data ?? []) };
}

/** Aviso informativo (sin escribir nada) sobre qué pasará con el paquete anterior. */
export async function describirPaqueteAnterior(expedienteId: string, tipo: TipoPaquete) {
  const { filas, correos } = await leerEstado(expedienteId, tipo);
  return avisoPaqueteAnterior(tipo, planGuardadoPaquete(filas, correos, ""), fmtFecha, correos);
}

/**
 * Sube el paquete revisado y lo registra. Los enviados/posiblemente enviados se conservan; el anterior
 * sin enviar se reemplaza (origen «regenerado») y su archivo va a la Papelera de archivos con Auditoría.
 */
export async function guardarPaqueteRevisado(params: {
  expedienteId: string;
  tipo: TipoPaquete;
  bytes: Uint8Array;
  path: string;
  registro: Record<string, unknown>;
}): Promise<{ avisoPapelera: string | null }> {
  const { expedienteId, tipo, bytes, path, registro } = params;
  const blob = new Blob([bytes as BlobPart], { type: "application/pdf" });
  const up = await supabase.storage.from("documentos").upload(path, blob, { contentType: "application/pdf" });
  if (up.error) throw new Error(`No se pudo subir el paquete: ${up.error.message}`);
  const { filas, correos } = await leerEstado(expedienteId, tipo);
  const plan = planGuardadoPaquete(filas, correos, path);
  const fila = { ...registro, expediente_id: expedienteId, tipo, storage_path: path, file_hash: null };
  if (plan.actualizarId) {
    const { error } = await supabase.from("documentos").update({ ...fila, origen_cambio: "regenerado" } as never)
      .eq("id", plan.actualizarId).eq("expediente_id", expedienteId).eq("tipo", tipo);
    if (error) throw error;
  } else {
    const { error } = await supabase.from("documentos").insert(fila as never);
    if (error) throw error;
  }
  if (plan.eliminarIds.length) {
    const { error } = await supabase.from("documentos").delete().in("id", plan.eliminarIds).eq("expediente_id", expedienteId).eq("tipo", tipo);
    if (error) throw error;
  }
  if (!plan.rutasPapelera.length) return { avisoPapelera: null };
  const { error } = await supabase.rpc("paquete_enviar_papelera", { _expediente_id: expedienteId, _rutas: plan.rutasPapelera });
  return { avisoPapelera: error ? `El paquete se guardó, pero el anterior no pudo ir a la Papelera: ${error.message}` : null };
}
