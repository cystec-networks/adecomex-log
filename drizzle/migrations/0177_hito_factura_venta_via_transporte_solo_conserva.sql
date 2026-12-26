CREATE OR REPLACE FUNCTION public.recalcular_hito_factura_venta(p_expediente uuid)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE r record; v_conserva boolean;
BEGIN
  IF p_expediente IS NULL THEN RETURN false; END IF;
  -- La factura vinculada a un Transporte de este mismo Expediente solo cuenta para CONSERVAR
  -- una marca que ya estaba puesta automáticamente por una factura; nunca para ponerla de nuevo.
  SELECT EXISTS (SELECT 1 FROM public.expediente_hitos h
                  WHERE h.expediente_id = p_expediente AND h.hito_codigo = 'factura_venta_enviada'
                    AND h.estado = 'completado' AND h.auto_origen = 'ecf') INTO v_conserva;
  SELECT e.id, e.encf, e.fecha_emision INTO r FROM public.facturas_ecf e
   WHERE e.eliminado_en IS NULL AND e.fecha_anulacion IS NULL AND COALESCE(e.estado, '') NOT ILIKE 'anulad%'
     AND e.fecha_emision IS NOT NULL AND right(COALESCE(e.tipo_comprobante, ''), 2) IN ('31', '32', '44', '45', '46')
     AND (EXISTS (SELECT 1 FROM public.facturas f WHERE f.factura_ecf_id = e.id AND f.expediente_id = p_expediente AND f.deleted_at IS NULL)
       OR EXISTS (SELECT 1 FROM public.facturas_ecf_lineas l WHERE l.factura_id = e.id AND l.expediente_id = p_expediente)
       OR EXISTS (SELECT 1 FROM public.facturas_ecf_asignaciones a WHERE a.factura_id = e.id AND a.expediente_id = p_expediente)
       OR (v_conserva AND EXISTS (SELECT 1 FROM public.facturas_ecf_asignaciones a JOIN public.transportes t ON t.id = a.transporte_id
                   WHERE a.factura_id = e.id AND t.expediente_id = p_expediente AND t.eliminado_en IS NULL))
       OR (v_conserva AND EXISTS (SELECT 1 FROM public.transporte_facturas_ecf x JOIN public.transportes t ON t.id = x.transporte_id
                   WHERE x.factura_ecf_id = e.id AND t.expediente_id = p_expediente AND t.eliminado_en IS NULL)))
   ORDER BY e.fecha_emision, e.created_at LIMIT 1;
  IF FOUND THEN
    RETURN public.aplicar_hito_automatico(p_expediente, 'factura_venta_enviada', 'ecf',
      public.fecha_dia_sd(r.fecha_emision), jsonb_build_object('encf', r.encf), r.id, true);
  END IF;
  RETURN public.aplicar_hito_automatico(p_expediente, 'factura_venta_enviada', 'ecf', NULL, NULL, NULL, true);
END;
$function$;