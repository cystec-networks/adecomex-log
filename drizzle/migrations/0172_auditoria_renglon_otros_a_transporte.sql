CREATE OR REPLACE FUNCTION public.guardar_vinculos_factura_ecf(p_factura uuid, p_tipos jsonb, p_asignaciones jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_uid uuid := auth.uid();
  v_f public.facturas_ecf%ROWTYPE;
  v_l public.facturas_ecf_lineas%ROWTYPE;
  v_usuario text;
  j jsonb;
  v_exp uuid; v_tr uuid; v_monto numeric; v_total numeric;
  v_old_exp uuid[]; v_old_tr uuid[]; v_new_exp uuid[]; v_new_tr uuid[]; v_quit_exp uuid[]; v_quit_tr uuid[];
  v_old_montos jsonb; v_new_montos jsonb;
  v_id uuid; v_estado text; v_num text; v_hay boolean;
  v_tipo_old text; v_confirmados uuid[] := '{}';
BEGIN
  IF v_uid IS NULL OR NOT private.has_any_role(v_uid, ARRAY['admin'::app_role, 'contabilidad'::app_role]) THEN
    RAISE EXCEPTION 'No tienes permiso para vincular facturas' USING ERRCODE = '42501';
  END IF;
  IF jsonb_typeof(COALESCE(p_asignaciones, '[]'::jsonb)) <> 'array' OR jsonb_typeof(COALESCE(p_tipos, '[]'::jsonb)) <> 'array' THEN
    RAISE EXCEPTION 'Datos de vinculación inválidos';
  END IF;
  SELECT * INTO v_f FROM public.facturas_ecf WHERE id = p_factura AND eliminado_en IS NULL FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'La factura ya no existe; recarga la página'; END IF;
  SELECT nombre INTO v_usuario FROM public.profiles WHERE id = v_uid;

  FOR j IN SELECT value FROM jsonb_array_elements(COALESCE(p_tipos, '[]'::jsonb)) LOOP
    IF COALESCE(j->>'tipo', '') NOT IN ('gestion_aduanal','transporte','reembolso','otros') THEN RAISE EXCEPTION 'Tipo de renglón inválido'; END IF;
    -- Solo el cambio «Otros → Transporte» deja su propia línea en Auditoría.
    SELECT tipo_concepto INTO v_tipo_old FROM public.facturas_ecf_lineas WHERE id = (j->>'linea_id')::uuid AND factura_id = p_factura;
    IF FOUND AND v_tipo_old = 'otros' AND j->>'tipo' = 'transporte' THEN v_confirmados := v_confirmados || (j->>'linea_id')::uuid; END IF;
    UPDATE public.facturas_ecf_lineas SET tipo_concepto = j->>'tipo'
     WHERE id = (j->>'linea_id')::uuid AND factura_id = p_factura AND tipo_concepto IS DISTINCT FROM j->>'tipo';
  END LOOP;

  -- Destinos anteriores: montos asignados y vínculos antiguos.
  SELECT COALESCE(array_agg(DISTINCT x) FILTER (WHERE x IS NOT NULL), '{}') INTO v_old_exp FROM (
    SELECT expediente_id x FROM public.facturas_ecf_asignaciones WHERE factura_id = p_factura
    UNION SELECT id FROM public.expedientes WHERE factura_ecf_id = p_factura AND eliminado_en IS NULL
    UNION SELECT expediente_id FROM public.facturas_ecf_lineas WHERE factura_id = p_factura) s;
  SELECT COALESCE(array_agg(DISTINCT x) FILTER (WHERE x IS NOT NULL), '{}') INTO v_old_tr FROM (
    SELECT transporte_id x FROM public.facturas_ecf_asignaciones WHERE factura_id = p_factura
    UNION SELECT transporte_id FROM public.transporte_facturas_ecf WHERE factura_ecf_id = p_factura
    UNION SELECT transporte_id FROM public.facturas_ecf_lineas WHERE factura_id = p_factura) s;
  SELECT COALESCE(jsonb_object_agg(k, m), '{}'::jsonb) INTO v_old_montos FROM (
    SELECT COALESCE(expediente_id, transporte_id)::text k, sum(monto) m FROM public.facturas_ecf_asignaciones WHERE factura_id = p_factura GROUP BY 1) s;

  DELETE FROM public.facturas_ecf_asignaciones WHERE factura_id = p_factura;

  FOR j IN SELECT value FROM jsonb_array_elements(COALESCE(p_asignaciones, '[]'::jsonb)) LOOP
    v_exp := NULLIF(j->>'expediente_id', '')::uuid;
    v_tr := NULLIF(j->>'transporte_id', '')::uuid;
    v_monto := round((j->>'monto')::numeric, 2);
    SELECT * INTO v_l FROM public.facturas_ecf_lineas WHERE id = NULLIF(j->>'linea_id', '')::uuid AND factura_id = p_factura;
    IF NOT FOUND THEN RAISE EXCEPTION 'Un renglón ya no pertenece a la factura; recarga la página'; END IF;
    IF (v_exp IS NULL) = (v_tr IS NULL) THEN RAISE EXCEPTION 'Cada monto asignado necesita un Expediente o un Transporte'; END IF;
    IF v_monto IS NULL OR v_monto <= 0 THEN RAISE EXCEPTION 'Monto asignado inválido en el renglón %', v_l.orden; END IF;
    IF v_tr IS NOT NULL THEN
      IF COALESCE(v_l.tipo_concepto, '') <> 'transporte' THEN
        RAISE EXCEPTION 'El renglón % no es de transporte: a un Transporte solo se le asignan renglones de transporte, nunca gestión aduanal', v_l.orden;
      END IF;
      IF NOT EXISTS (SELECT 1 FROM public.transportes WHERE id = v_tr AND eliminado_en IS NULL) THEN RAISE EXCEPTION 'Transporte no disponible'; END IF;
    ELSE
      SELECT estado::text, numero INTO v_estado, v_num FROM public.expedientes WHERE id = v_exp AND eliminado_en IS NULL;
      IF NOT FOUND THEN RAISE EXCEPTION 'Expediente no disponible'; END IF;
      IF v_estado = 'completado' AND NOT (v_exp = ANY(v_old_exp)) THEN
        RAISE EXCEPTION 'El Expediente % está Completado: reábrelo para vincularle la factura', v_num;
      END IF;
    END IF;
    INSERT INTO public.facturas_ecf_asignaciones(factura_id, linea_id, expediente_id, transporte_id, monto, origen, created_by)
    VALUES (p_factura, v_l.id, v_exp, v_tr, v_monto,
      CASE WHEN j->>'origen' IN ('manual','escaneo','migrado') THEN j->>'origen' ELSE 'manual' END, v_uid);
  END LOOP;

  v_hay := EXISTS (SELECT 1 FROM public.facturas_ecf_asignaciones WHERE factura_id = p_factura);
  IF v_hay THEN
    IF EXISTS (SELECT 1 FROM public.facturas_ecf_lineas l
                LEFT JOIN (SELECT linea_id, sum(monto) s FROM public.facturas_ecf_asignaciones WHERE factura_id = p_factura GROUP BY 1) a ON a.linea_id = l.id
               WHERE l.factura_id = p_factura AND abs(COALESCE(a.s, 0) - round(l.valor + COALESCE(l.itbis, 0), 2)) > 0.01) THEN
      RAISE EXCEPTION 'Los montos asignados deben cubrir exactamente cada renglón de la factura';
    END IF;
    SELECT sum(monto) INTO v_total FROM public.facturas_ecf_asignaciones WHERE factura_id = p_factura;
    IF abs(v_total - v_f.monto_total) > 0.01 THEN
      RAISE EXCEPTION 'Los montos asignados (RD$ %) deben sumar exactamente el total de la factura (RD$ %)', v_total, v_f.monto_total;
    END IF;
  END IF;

  SELECT COALESCE(array_agg(DISTINCT expediente_id) FILTER (WHERE expediente_id IS NOT NULL), '{}'),
         COALESCE(array_agg(DISTINCT transporte_id) FILTER (WHERE transporte_id IS NOT NULL), '{}')
    INTO v_new_exp, v_new_tr FROM public.facturas_ecf_asignaciones WHERE factura_id = p_factura;
  SELECT COALESCE(jsonb_object_agg(k, m), '{}'::jsonb) INTO v_new_montos FROM (
    SELECT COALESCE(expediente_id, transporte_id)::text k, sum(monto) m FROM public.facturas_ecf_asignaciones WHERE factura_id = p_factura GROUP BY 1) s;
  v_quit_exp := ARRAY(SELECT unnest(v_old_exp) EXCEPT SELECT unnest(v_new_exp));
  v_quit_tr := ARRAY(SELECT unnest(v_old_tr) EXCEPT SELECT unnest(v_new_tr));

  FOREACH v_id IN ARRAY v_quit_exp LOOP
    SELECT estado::text, numero INTO v_estado, v_num FROM public.expedientes WHERE id = v_id;
    IF v_estado = 'completado' THEN RAISE EXCEPTION 'El Expediente % está Completado: reábrelo para desvincular la factura', v_num; END IF;
  END LOOP;

  -- Destino del renglón (solo cuando va completo a un único destino).
  UPDATE public.facturas_ecf_lineas l SET expediente_id = s.e, transporte_id = s.t
    FROM (SELECT l2.id,
                 CASE WHEN count(a.id) = 1 THEN (array_agg(a.expediente_id))[1] END e,
                 CASE WHEN count(a.id) = 1 THEN (array_agg(a.transporte_id))[1] END t
            FROM public.facturas_ecf_lineas l2 LEFT JOIN public.facturas_ecf_asignaciones a ON a.linea_id = l2.id
           WHERE l2.factura_id = p_factura GROUP BY l2.id) s
   WHERE l.id = s.id AND (l.expediente_id IS DISTINCT FROM s.e OR l.transporte_id IS DISTINCT FROM s.t);
  UPDATE public.facturas_ecf SET vinculo_por_linea = v_hay WHERE id = p_factura AND vinculo_por_linea IS DISTINCT FROM v_hay;

  DELETE FROM public.transporte_facturas_ecf WHERE factura_ecf_id = p_factura AND NOT (transporte_id = ANY(v_new_tr));
  INSERT INTO public.transporte_facturas_ecf(transporte_id, factura_ecf_id, created_by)
    SELECT t, p_factura, v_uid FROM unnest(v_new_tr) t ON CONFLICT DO NOTHING;
  UPDATE public.transportes SET ingreso_facturado = ingreso_facturado WHERE id = ANY(v_new_tr);

  UPDATE public.expedientes SET factura_ecf_id = p_factura WHERE id = ANY(v_new_exp) AND factura_ecf_id IS NULL;
  UPDATE public.expedientes e SET factura_ecf_id = (
      SELECT a.factura_id FROM public.facturas_ecf_asignaciones a JOIN public.facturas_ecf f ON f.id = a.factura_id AND f.eliminado_en IS NULL
       WHERE a.expediente_id = e.id ORDER BY f.fecha_emision, f.created_at LIMIT 1)
   WHERE e.id = ANY(v_quit_exp) AND e.factura_ecf_id = p_factura;

  -- Auditoría legible en cada destino.
  INSERT INTO public.auditoria (entidad, entidad_id, accion, usuario_id, cambios)
  SELECT 'expedientes', d, CASE WHEN d = ANY(v_old_exp) THEN 'factura_ecf_monto_cambiado' ELSE 'factura_ecf_vinculada' END, v_uid,
         jsonb_build_object('factura_id', p_factura, 'encf', v_f.encf, 'destino', (SELECT numero FROM public.expedientes WHERE id = d),
           'monto', v_new_montos->(d::text), 'monto_anterior', v_old_montos->(d::text), 'usuario', v_usuario)
    FROM unnest(v_new_exp) d
   WHERE NOT (d = ANY(v_old_exp)) OR (v_old_montos->(d::text)) IS DISTINCT FROM (v_new_montos->(d::text));
  INSERT INTO public.auditoria (entidad, entidad_id, accion, usuario_id, cambios)
  SELECT 'expedientes', d, 'factura_ecf_desvinculada', v_uid,
         jsonb_build_object('factura_id', p_factura, 'encf', v_f.encf, 'destino', (SELECT numero FROM public.expedientes WHERE id = d),
           'monto_anterior', v_old_montos->(d::text), 'usuario', v_usuario)
    FROM unnest(v_quit_exp) d;
  INSERT INTO public.auditoria (entidad, entidad_id, accion, usuario_id, cambios)
  SELECT 'transportes', d, CASE WHEN d = ANY(v_old_tr) THEN 'factura_ecf_monto_cambiado' ELSE 'factura_ecf_vinculada' END, v_uid,
         jsonb_build_object('factura_id', p_factura, 'encf', v_f.encf, 'destino', (SELECT numero_viaje FROM public.transportes WHERE id = d),
           'monto', v_new_montos->(d::text), 'monto_anterior', v_old_montos->(d::text), 'usuario', v_usuario)
    FROM unnest(v_new_tr) d
   WHERE NOT (d = ANY(v_old_tr)) OR (v_old_montos->(d::text)) IS DISTINCT FROM (v_new_montos->(d::text));
  INSERT INTO public.auditoria (entidad, entidad_id, accion, usuario_id, cambios)
  SELECT 'transportes', d, 'factura_ecf_desvinculada', v_uid,
         jsonb_build_object('factura_id', p_factura, 'encf', v_f.encf, 'destino', (SELECT numero_viaje FROM public.transportes WHERE id = d),
           'monto_anterior', v_old_montos->(d::text), 'usuario', v_usuario)
    FROM unnest(v_quit_tr) d;

  INSERT INTO public.auditoria (entidad, entidad_id, accion, usuario_id, cambios)
  SELECT 'facturas_ecf', p_factura, 'renglon_tipo_confirmado', v_uid,
         jsonb_build_object('encf', v_f.encf, 'renglon', l.descripcion, 'valor', l.valor, 'itbis', COALESCE(l.itbis, 0),
           'tipo_anterior', 'otros', 'tipo', 'transporte', 'automatico', true, 'usuario', v_usuario,
           'destino', (SELECT string_agg(DISTINCT COALESCE(t.numero_viaje, e.numero), ', ')
                         FROM public.facturas_ecf_asignaciones a
                         LEFT JOIN public.transportes t ON t.id = a.transporte_id
                         LEFT JOIN public.expedientes e ON e.id = a.expediente_id
                        WHERE a.linea_id = l.id),
           'nota', 'Tipo del renglón cambiado de Otros a Transporte al guardar la vinculación; importe y descripción fiscal sin cambios')
    FROM public.facturas_ecf_lineas l WHERE l.id = ANY(v_confirmados);

  FOREACH v_id IN ARRAY (v_new_exp || v_quit_exp) LOOP
    PERFORM public.recalcular_hito_factura_venta(v_id);
  END LOOP;

  RETURN jsonb_build_object('expedientes', to_jsonb(v_new_exp), 'expedientes_quitados', to_jsonb(v_quit_exp),
    'transportes', to_jsonb(v_new_tr), 'transportes_quitados', to_jsonb(v_quit_tr));
END;
$function$;
