ALTER TABLE public.transporte_cargos_adicionales ADD COLUMN retirado_en timestamptz, ADD COLUMN retirado_por uuid, ADD COLUMN motivo_retiro text;
DO $$ DECLARE s text; BEGIN
s:=pg_get_functiondef('public.guardar_cargos_adicionales_factura(uuid,jsonb)'::regprocedure);
IF position('DELETE FROM public.transporte_cargos_adicionales WHERE id = v_c.id;' in s)=0 THEN RAISE EXCEPTION 'La función de cargos cambió; revisar antes de modificar'; END IF;
s:=replace(s,'OR v_c.nota IS DISTINCT FROM v_nota THEN','OR v_c.nota IS DISTINCT FROM v_nota OR v_c.retirado_en IS NOT NULL THEN');
s:=replace(s,'SET monto = v_monto, motivo = v_motivo','SET retirado_en = NULL, retirado_por = NULL, motivo_retiro = NULL, monto = v_monto, motivo = v_motivo');
s:=replace(s,'WHERE factura_id = p_factura AND NOT (transporte_id = ANY(v_ids))','WHERE factura_id = p_factura AND retirado_en IS NULL AND NOT (transporte_id = ANY(v_ids))');
s:=replace(s,'DELETE FROM public.transporte_cargos_adicionales WHERE id = v_c.id;','UPDATE public.transporte_cargos_adicionales SET retirado_en=now(), retirado_por=v_uid, motivo_retiro=''la suma ya no supera el total del pedido'' WHERE id=v_c.id;');
EXECUTE s;
s:=pg_get_functiondef('public.transporte_cargo_retirar_al_desvincular()'::regprocedure);
IF position('FOR v_c IN DELETE FROM public.transporte_cargos_adicionales' in s)=0 THEN RAISE EXCEPTION 'La función de desvincular cambió'; END IF;
s:=replace(s,'FOR v_c IN DELETE FROM public.transporte_cargos_adicionales','FOR v_c IN UPDATE public.transporte_cargos_adicionales SET retirado_en=now(), retirado_por=auth.uid(), motivo_retiro=''la factura se desvinculó del Transporte''');
s:=replace(s,'WHERE transporte_id = OLD.transporte_id','WHERE retirado_en IS NULL AND transporte_id = OLD.transporte_id');
EXECUTE s;
END $$;