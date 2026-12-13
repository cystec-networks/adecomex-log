import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { leerTodasLasFilas } from "./reminders";
import type { DatosAlertasCompartidas } from "./alertas-expediente-compartidas";

type VinculoExpediente = { id: string; cliente_id: string | null; factura_ecf_id: string | null };

/** Lectura por lotes, sin una consulta adicional por cada fila del listado. */
export function useDatosAlertasListado(expedientes: VinculoExpediente[]) {
  const ids = expedientes.map(e => e.id).sort();
  return useQuery({
    queryKey: ["alertas-expedientes-listado", expedientes.map(e => [e.id, e.cliente_id, e.factura_ecf_id]).sort()],
    enabled: ids.length > 0,
    staleTime: 0,
    queryFn: async (): Promise<Record<string, DatosAlertasCompartidas>> => {
      // Evidencias del Panel/listado: todos los registros, no solo la primera respuesta (1000 filas).
      const lotes = Array.from({ length: Math.ceil(ids.length / 150) }, (_, i) => ids.slice(i * 150, (i + 1) * 150));
      const [permisos, documentos, recepciones, incidencias, vinculadas] = await Promise.all([
        Promise.all(lotes.map(l => leerTodasLasFilas((a, b) => supabase.from("permisos").select("expediente_id,estado,fecha_vencimiento").in("expediente_id", l).is("eliminado_en", null).order("id").range(a, b), "permisos del Panel"))).then(x => x.flat()),
        Promise.all(lotes.map(l => leerTodasLasFilas((a, b) => supabase.from("documentos").select("expediente_id,tipo,estado,storage_path,fecha_recepcion,created_at").in("expediente_id", l).order("id").range(a, b), "documentos del Panel"))).then(x => x.flat()),
        Promise.all(lotes.map(l => leerTodasLasFilas((a, b) => supabase.from("recepciones").select("expediente_id").in("expediente_id", l).order("id").range(a, b), "recepciones del Panel"))).then(x => x.flat()),
        Promise.all(lotes.map(l => leerTodasLasFilas((a, b) => supabase.from("incidencias").select("expediente_id,tipo,estado,severidad").in("expediente_id", l).eq("tipo", "Diferencia de peso/cantidad").in("estado", ["abierta", "en_gestion"]).order("id").range(a, b), "incidencias del Panel"))).then(x => x.flat()),
        Promise.all(lotes.map(l => leerTodasLasFilas((a, b) => supabase.from("facturas").select("expediente_id,factura_ecf_id").in("expediente_id", l).is("deleted_at", null).order("id").range(a, b), "facturas del Panel"))).then(x => x.flat()),
      ]);
      const facturaIds = [...new Set([...expedientes.map(e => e.factura_ecf_id), ...vinculadas.map(f => f.factura_ecf_id)].filter((id): id is string => !!id))];
      const lotesFactura = Array.from({ length: Math.ceil(facturaIds.length / 150) }, (_, i) => facturaIds.slice(i * 150, (i + 1) * 150));
      const facturas = (await Promise.all(lotesFactura.map(l => leerTodasLasFilas((a, b) => supabase.from("facturas_ecf").select("id,cliente_id,fecha_vencimiento_pago,monto_total,cxc_pagos(monto)").in("id", l).is("eliminado_en", null).neq("estado", "anulada").order("id").range(a, b), "cobros del Panel")))).flat();
      return Object.fromEntries(expedientes.map(e => {
        const propias = new Set([e.factura_ecf_id, ...vinculadas.filter(f => f.expediente_id === e.id).map(f => f.factura_ecf_id)]);
        return [e.id, {
          permisos: permisos.filter(p => p.expediente_id === e.id),
          documentos: documentos.filter(d => d.expediente_id === e.id),
          tieneRecepcion: recepciones.some(r => r.expediente_id === e.id),
          incidencias: incidencias.filter(i => i.expediente_id === e.id),
          // Las facturas ya vienen acotadas a las vinculadas al expediente; no filtrar por cliente,
          // porque con endoso la factura se emite al consignatario endosado, no al cliente original.
          facturas: facturas.filter(f => propias.has(f.id)),
        }];
      }));
    },
  });
}

export function useDatosAlertasExpediente(id: string, clienteId: string | null, facturaId: string | null, enabled: boolean) {
  const facturas = useQuery({
    queryKey: ["cxc-facturas", "alertas-expediente", id, clienteId, facturaId],
    enabled,
    queryFn: async () => {
      const { data: vinculadas, error: vinculoError } = await supabase.from("facturas")
        .select("factura_ecf_id").eq("expediente_id", id).is("deleted_at", null);
      if (vinculoError) throw vinculoError;
      const ids = [...new Set([facturaId, ...(vinculadas ?? []).map((f) => f.factura_ecf_id)].filter((v): v is string => !!v))];
      if (!ids.length) return [];
      // Sin filtro por cliente: con endoso la factura se emite al consignatario endosado,
      // y los ids ya vienen de las facturas vinculadas a este expediente.
      const { data, error } = await supabase.from("facturas_ecf")
        .select("id, fecha_vencimiento_pago, monto_total, cxc_pagos(monto)")
        .in("id", ids).is("eliminado_en", null).neq("estado", "anulada");
      if (error) throw error;
      return data ?? [];
    },
    staleTime: 0,
  });
  const recepciones = useQuery({
    queryKey: ["recepciones", id, "alertas-header"],
    enabled,
    queryFn: async () => {
      const { data, error } = await supabase.from("recepciones").select("id").eq("expediente_id", id).limit(1);
      if (error) throw error;
      return data ?? [];
    },
  });
  const incidencias = useQuery({
    queryKey: ["incidencias", id, "alertas-header"],
    enabled,
    queryFn: async () => {
      const { data, error } = await supabase.from("incidencias").select("tipo, estado, severidad")
        .eq("expediente_id", id).eq("tipo", "Diferencia de peso/cantidad").in("estado", ["abierta", "en_gestion"]);
      if (error) throw error;
      return data ?? [];
    },
  });
  return { facturas: facturas.data, incidencias: incidencias.data, tieneRecepcion: !!recepciones.data?.length };
}