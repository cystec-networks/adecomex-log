import { supabase } from "@/integrations/supabase/client";
import { esTransporte, idDestino, unirFilas, type FilaAsignacion, type TipoConcepto } from "./factura-ecf-asignacion";
import { resolverTransporteFactura } from "./factura-venta-contenedores";
import { resolverTransporteAcotado } from './factura-lineas-destino';

export async function buscarTransportesFactura(contenedores: readonly string[], referenciasTr: readonly string[] = [], expedienteId?: string | null) {
  if (!contenedores.length && !referenciasTr.length) return resolverTransporteFactura([], []);
  // Paginate instead of silently trusting PostgREST's default row cap.
  const filas = [];
  for (let desde = 0; ; desde += 500) {
    const { data, error } = await supabase.from("transportes")
      .select("id,numero_viaje,expediente_id,contenedores_detalle,factura_ecf_id,factura_numero,factura_fecha,ingreso_facturado")
      .is("eliminado_en", null)
      .order("id").range(desde, desde + 499);
    if (error) throw error;
    filas.push(...(data ?? []));
    if ((data ?? []).length < 500) break;
  }
  return resolverTransporteAcotado(contenedores, filas, referenciasTr, expedienteId);
}

/** Failure to link must never roll back a successfully registered invoice. */
export async function vincularTransporteDesdeEcf(contenedores: readonly string[], factura: { id: string; encf: string; fecha_emision: string; monto_total: number }, referenciasTr: readonly string[] = []) {
  const resultado = await buscarTransportesFactura(contenedores, referenciasTr);
  const target = resultado.disponible;
  if (!target) return { vinculado: false, motivo: resultado.coincidencias.length > 1 ? "varios Transportes coincidentes" : "ningún Transporte coincidente" };
  const { data: enlazados, error } = await supabase.rpc("agregar_factura_transporte", {
    _transporte_id: target.id, _factura_id: factura.id,
    _numero: target.numero_viaje as string, _detalle: target.contenedores_detalle as string,
  });
  if (error) throw error;
  return { vinculado: !!enlazados, motivo: enlazados ? (target.numero_viaje || target.id) : "el Transporte cambió o la factura pertenece a otro Transporte" };
}

/** Crea o actualiza un renglón de "Facturación (cobros)" por cada línea de la e-CF vinculada.
 *  Con montos asignados usa solo lo asignado a este Expediente (prorrateando el ITBIS del renglón);
 *  lo asignado a sus Transportes no cuenta como gestión aduanal del Expediente.
 *  No sobrescribe renglones editados a mano; no duplica (empareja por línea e-CF). */
export async function sincronizarCobroDesdeEcf(expedienteId: string, fid: string | null, prevFid: string | null, opciones?: { desvinculado?: boolean }): Promise<string | null> {
  if (!fid) return null;
  const { data: ecf } = await supabase.from("facturas_ecf").select("id,encf,fecha_emision,monto_total,vinculo_por_linea").eq("id", fid).maybeSingle();
  if (!ecf) return null;
  const [{ data: todasLineas, error: errorLineas }, { data: asignaciones, error: errorAsig }] = await Promise.all([
    supabase.from("facturas_ecf_lineas").select("id,orden,descripcion,valor,itbis,gravado,expediente_id").eq("factura_id", fid).order("orden"),
    supabase.from("facturas_ecf_asignaciones").select("linea_id,expediente_id,monto").eq("factura_id", fid),
  ]);
  if (errorLineas) throw errorLineas;
  if (errorAsig) throw errorAsig;
  let lineas: any[];
  if (opciones?.desvinculado) lineas = [];
  else if ((asignaciones ?? []).length) {
    lineas = (todasLineas ?? []).flatMap((l) => {
      const m = (asignaciones ?? []).filter((a) => a.linea_id === l.id && a.expediente_id === expedienteId).reduce((s, a) => s + Number(a.monto || 0), 0);
      if (!(m > 0)) return [];
      const imp = Number(l.valor || 0) + Number(l.itbis || 0);
      const valor = imp > 0 ? Math.round((m * Number(l.valor || 0) / imp) * 100) / 100 : m;
      return [{ ...l, valor, itbis: Math.round((m - valor) * 100) / 100 }];
    });
  } else {
    const lineasDb = ecf.vinculo_por_linea ? (todasLineas ?? []).filter(l => l.expediente_id === expedienteId) : todasLineas;
    lineas = (lineasDb ?? []).length
      ? lineasDb ?? []
      : ecf.vinculo_por_linea ? [] : [{ id: null, descripcion: "Gestión aduanal", valor: Number(ecf.monto_total || 0), itbis: 0, gravado: null }];
  }
  const ids = [fid, prevFid].filter(Boolean) as string[];
  const { data: filasDb } = await supabase.from("facturas").select("id,editada_manual,factura_ecf_id,ecf_linea_id,referencia")
    .eq("expediente_id", expedienteId).is("deleted_at", null);
  const candidatas = (filasDb ?? []).filter((r: any) => (r.factura_ecf_id && ids.includes(r.factura_ecf_id)) || (!r.factura_ecf_id && ecf.encf && r.referencia === ecf.encf)) as any[];
  const usadas = new Set<string>();
  let creadas = 0, actualizadas = 0, conservadas = 0;
  for (const l of lineas) {
    let fila = l.id ? candidatas.find((r) => r.ecf_linea_id === l.id) : undefined;
    if (!fila) fila = candidatas.find((r) => !usadas.has(r.id) && !r.editada_manual && (!r.ecf_linea_id || r.factura_ecf_id !== fid));
    const datos = {
      concepto: l.descripcion?.trim() === "Servicios exentos" ? "Servicios de Transportes (exentos)" : (l.descripcion || "Gestión aduanal").trim(), referencia: ecf.encf ?? null, fecha_emision: ecf.fecha_emision ?? null,
      monto: Number(l.valor || 0), itbis: Number(l.itbis || 0), gravado: l.gravado, factura_ecf_id: ecf.id, ecf_linea_id: l.id,
    };
    if (fila) {
      usadas.add(fila.id);
      if (fila.editada_manual) { conservadas++; continue; }
      const { error } = await supabase.from("facturas").update(datos).eq("id", fila.id);
      if (error) throw error;
      actualizadas++;
    } else {
      const { error } = await supabase.from("facturas").insert({ expediente_id: expedienteId, estado: "pendiente", ...datos });
      if (error) throw error;
      creadas++;
    }
  }
  // Renglones automáticos sobrantes (de la e-CF anterior o de un total consolidado) que nadie editó.
  const sobrantes = candidatas.filter((r) => !usadas.has(r.id) && !r.editada_manual).map((r) => r.id);
  if (sobrantes.length) {
    const { data: u } = await supabase.auth.getUser();
    await supabase.from("facturas").update({ deleted_at: new Date().toISOString(), deleted_by: u.user?.id }).in("id", sobrantes);
  }
  if (!creadas && !sobrantes.length && !actualizadas) return conservadas ? "renglones editados a mano se conservaron" : null;
  const partes = [creadas && `${creadas} creados`, actualizadas && `${actualizadas} actualizados`, conservadas && `${conservadas} conservados`].filter(Boolean);
  return `renglones de cobro: ${partes.join(", ")}`;
}


/**
 * Guarda el reparto de la factura (tipos de renglón + montos asignados) en una sola operación
 * del servidor —que valida sumas, tipos, Completados y escribe Auditoría— y después
 * sincroniza los renglones de cobro de cada Expediente afectado.
 */
export type CargoAdicionalGuardar = { transporte_id: string; monto: number; motivo: string; nota: string | null };

/**
 * `cargos`: excesos confirmados sobre el total del pedido de cada Transporte. Se guardan después del
 * reparto (el servidor exige que la factura ya esté vinculada al Transporte), con Auditoría; los cargos
 * de esta factura que ya no correspondan se retiran en la misma llamada.
 */
export async function guardarVinculacionFactura(facturaId: string, lineaIds: readonly string[], tipos: readonly TipoConcepto[], filas: readonly FilaAsignacion[], cargos?: readonly CargoAdicionalGuardar[]) {
  const asignaciones = unirFilas(filas).map((f) => ({
    linea_id: lineaIds[f.linea],
    expediente_id: esTransporte(f.destino) ? null : idDestino(f.destino),
    transporte_id: esTransporte(f.destino) ? idDestino(f.destino) : null,
    monto: f.monto,
    origen: f.origen ?? "manual",
  }));
  if (asignaciones.some((a) => !a.linea_id)) throw new Error("Los renglones cambiaron; recarga la factura antes de vincular.");
  const { data, error } = await supabase.rpc("guardar_vinculos_factura_ecf", {
    p_factura: facturaId,
    p_tipos: lineaIds.map((id, i) => ({ linea_id: id, tipo: tipos[i] })),
    p_asignaciones: asignaciones,
  });
  if (error) throw error;
  const r = (data ?? {}) as { expedientes?: string[]; expedientes_quitados?: string[]; transportes?: string[]; transportes_quitados?: string[] };
  const avisos: string[] = [];
  if (cargos) {
    const { error: errorCargos } = await supabase.rpc("guardar_cargos_adicionales_factura", { p_factura: facturaId, p_cargos: cargos.map((c) => ({ ...c })) });
    if (errorCargos) avisos.push(`La vinculación se guardó, pero el cargo adicional no: ${errorCargos.message}. Vuelve a abrir «Vincular» y guarda de nuevo.`);
  }
  for (const exp of r.expedientes ?? []) {
    try { await sincronizarCobroDesdeEcf(exp, facturaId, null); } catch { avisos.push("No se pudieron actualizar los renglones de cobro de un Expediente; revísalos en su ficha."); }
  }
  for (const exp of r.expedientes_quitados ?? []) {
    try { await sincronizarCobroDesdeEcf(exp, facturaId, null, { desvinculado: true }); } catch { avisos.push("No se pudieron retirar los renglones de cobro de un Expediente desvinculado; revísalos en su ficha."); }
  }
  return { ...r, avisos: [...new Set(avisos)] };
}
