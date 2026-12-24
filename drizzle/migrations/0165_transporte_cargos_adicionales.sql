CREATE TABLE public.transporte_cargos_adicionales (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  transporte_id uuid NOT NULL REFERENCES public.transportes(id) ON DELETE CASCADE,
  factura_id uuid NOT NULL REFERENCES public.facturas_ecf(id) ON DELETE CASCADE,
  monto numeric(14,2) NOT NULL CHECK (monto > 0),
  motivo text NOT NULL CHECK (motivo IN ('cargo_adicional','ajuste_precio','otro')),
  nota text,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_by uuid,
  updated_at timestamptz,
  UNIQUE (transporte_id, factura_id)
);
CREATE INDEX transporte_cargos_adicionales_factura_idx ON public.transporte_cargos_adicionales (factura_id);
GRANT SELECT ON public.transporte_cargos_adicionales TO authenticated;
GRANT ALL ON public.transporte_cargos_adicionales TO service_role;
ALTER TABLE public.transporte_cargos_adicionales ENABLE ROW LEVEL SECURITY;
CREATE POLICY "cargos adicionales lectura personal" ON public.transporte_cargos_adicionales
  FOR SELECT TO authenticated USING (private.is_staff(auth.uid()));

CREATE OR REPLACE FUNCTION public.guardar_cargos_adicionales_factura(p_factura uuid, p_cargos jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_encf text; v_usuario text; v_num text;
  j jsonb; v_tr uuid; v_monto numeric; v_motivo text; v_nota text;
  v_c public.transporte_cargos_adicionales%ROWTYPE;
  v_ids uuid[] := '{}';
  v_reg int := 0; v_ret int := 0;
BEGIN
  IF v_uid IS NULL OR NOT private.has_any_role(v_uid, ARRAY['admin'::app_role, 'contabilidad'::app_role]) THEN
    RAISE EXCEPTION 'No tienes permiso para registrar cargos adicionales' USING ERRCODE = '42501';
  END IF;
  IF jsonb_typeof(COALESCE(p_cargos, '[]'::jsonb)) <> 'array' THEN RAISE EXCEPTION 'Datos de cargos adicionales inválidos'; END IF;
  SELECT encf INTO v_encf FROM public.facturas_ecf WHERE id = p_factura AND eliminado_en IS NULL;
  IF NOT FOUND THEN RAISE EXCEPTION 'La factura ya no existe; recarga la página'; END IF;
  SELECT nombre INTO v_usuario FROM public.profiles WHERE id = v_uid;

  FOR j IN SELECT value FROM jsonb_array_elements(COALESCE(p_cargos, '[]'::jsonb)) LOOP
    v_tr := NULLIF(j->>'transporte_id', '')::uuid;
    v_monto := round((j->>'monto')::numeric, 2);
    v_motivo := COALESCE(j->>'motivo', '');
    v_nota := NULLIF(btrim(COALESCE(j->>'nota', '')), '');
    IF v_tr IS NULL OR v_monto IS NULL OR v_monto <= 0 THEN RAISE EXCEPTION 'Cargo adicional inválido'; END IF;
    IF v_motivo NOT IN ('cargo_adicional','ajuste_precio','otro') THEN RAISE EXCEPTION 'Elige el motivo del cargo adicional'; END IF;
    IF NOT EXISTS (SELECT 1 FROM public.transporte_facturas_ecf WHERE transporte_id = v_tr AND factura_ecf_id = p_factura) THEN
      RAISE EXCEPTION 'La factura no está vinculada a ese Transporte';
    END IF;
    IF v_monto > COALESCE(public.importe_ecf_transporte(p_factura, v_tr), 0) + 0.01 THEN
      RAISE EXCEPTION 'El cargo adicional no puede superar lo asignado de la factura al Transporte';
    END IF;
    SELECT numero_viaje INTO v_num FROM public.transportes WHERE id = v_tr;
    v_ids := v_ids || v_tr;
    SELECT * INTO v_c FROM public.transporte_cargos_adicionales WHERE transporte_id = v_tr AND factura_id = p_factura;
    IF NOT FOUND THEN
      INSERT INTO public.transporte_cargos_adicionales(transporte_id, factura_id, monto, motivo, nota, created_by)
      VALUES (v_tr, p_factura, v_monto, v_motivo, v_nota, v_uid);
      INSERT INTO public.auditoria(entidad, entidad_id, accion, usuario_id, cambios)
      VALUES ('transportes', v_tr, 'cargo_adicional_registrado', v_uid,
        jsonb_build_object('transporte', v_num, 'factura', v_encf, 'monto', v_monto, 'motivo', v_motivo, 'nota', v_nota, 'usuario', v_usuario));
      v_reg := v_reg + 1;
    ELSIF v_c.monto IS DISTINCT FROM v_monto OR v_c.motivo IS DISTINCT FROM v_motivo OR v_c.nota IS DISTINCT FROM v_nota THEN
      UPDATE public.transporte_cargos_adicionales SET monto = v_monto, motivo = v_motivo, nota = v_nota, updated_by = v_uid, updated_at = now() WHERE id = v_c.id;
      INSERT INTO public.auditoria(entidad, entidad_id, accion, usuario_id, cambios)
      VALUES ('transportes', v_tr, 'cargo_adicional_actualizado', v_uid,
        jsonb_build_object('transporte', v_num, 'factura', v_encf, 'monto', v_monto, 'motivo', v_motivo, 'nota', v_nota, 'usuario', v_usuario,
          'antes', jsonb_build_object('monto', v_c.monto, 'motivo', v_c.motivo, 'nota', v_c.nota)));
      v_reg := v_reg + 1;
    END IF;
  END LOOP;

  FOR v_c IN SELECT * FROM public.transporte_cargos_adicionales WHERE factura_id = p_factura AND NOT (transporte_id = ANY(v_ids)) LOOP
    SELECT numero_viaje INTO v_num FROM public.transportes WHERE id = v_c.transporte_id;
    DELETE FROM public.transporte_cargos_adicionales WHERE id = v_c.id;
    INSERT INTO public.auditoria(entidad, entidad_id, accion, usuario_id, cambios)
    VALUES ('transportes', v_c.transporte_id, 'cargo_adicional_retirado', v_uid,
      jsonb_build_object('transporte', v_num, 'factura', v_encf, 'monto', v_c.monto, 'motivo', v_c.motivo, 'nota', v_c.nota, 'usuario', v_usuario,
        'causa', 'la suma ya no supera el total del pedido'));
    v_ret := v_ret + 1;
  END LOOP;
  RETURN jsonb_build_object('registrados', v_reg, 'retirados', v_ret);
END $$;
REVOKE ALL ON FUNCTION public.guardar_cargos_adicionales_factura(uuid, jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.guardar_cargos_adicionales_factura(uuid, jsonb) TO authenticated;

CREATE OR REPLACE FUNCTION public.transporte_cargo_retirar_al_desvincular()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE v_c public.transporte_cargos_adicionales%ROWTYPE; v_num text; v_encf text;
BEGIN
  FOR v_c IN DELETE FROM public.transporte_cargos_adicionales
              WHERE transporte_id = OLD.transporte_id AND factura_id = OLD.factura_ecf_id RETURNING * LOOP
    SELECT numero_viaje INTO v_num FROM public.transportes WHERE id = v_c.transporte_id;
    SELECT encf INTO v_encf FROM public.facturas_ecf WHERE id = v_c.factura_id;
    INSERT INTO public.auditoria(entidad, entidad_id, accion, usuario_id, cambios)
    VALUES ('transportes', v_c.transporte_id, 'cargo_adicional_retirado', auth.uid(),
      jsonb_build_object('transporte', v_num, 'factura', v_encf, 'monto', v_c.monto, 'motivo', v_c.motivo, 'nota', v_c.nota,
        'causa', 'la factura se desvinculó del Transporte'));
  END LOOP;
  RETURN OLD;
END $$;
REVOKE ALL ON FUNCTION public.transporte_cargo_retirar_al_desvincular() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER trg_transporte_cargo_retirar_al_desvincular AFTER DELETE ON public.transporte_facturas_ecf
  FOR EACH ROW EXECUTE FUNCTION public.transporte_cargo_retirar_al_desvincular();