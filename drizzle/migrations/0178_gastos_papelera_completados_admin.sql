CREATE OR REPLACE FUNCTION private.gasto_papelera_operacion_permitida(op text, anterior jsonb, siguiente jsonb, administrador boolean, aviso boolean) RETURNS boolean LANGUAGE sql IMMUTABLE SET search_path = public AS $$
 SELECT coalesce(administrador AND anterior->>'deleted_at' IS NOT NULL AND (op = 'DELETE' OR (op = 'UPDATE' AND aviso AND siguiente->>'deleted_at' IS NULL AND siguiente->>'deleted_by' IS NULL AND (anterior - ARRAY['deleted_at','deleted_by','updated_at']) = (siguiente - ARRAY['deleted_at','deleted_by','updated_at']))), false)
$$;
REVOKE ALL ON FUNCTION private.gasto_papelera_operacion_permitida(text,jsonb,jsonb,boolean,boolean) FROM PUBLIC;

CREATE OR REPLACE FUNCTION public.expediente_hijo_bloqueo_completado() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO public AS $$
DECLARE ids uuid[]; o jsonb; nw jsonb; libres text[];
BEGIN
  IF TG_TABLE_NAME = 'gastos' AND TG_OP IN ('UPDATE','DELETE') THEN
    o := to_jsonb(OLD);
    IF o->>'deleted_at' IS NOT NULL THEN
      IF TG_OP = 'UPDATE' THEN nw := to_jsonb(NEW); END IF;
      IF NOT private.gasto_papelera_operacion_permitida(TG_OP, o, nw, coalesce(private.has_role(auth.uid(), 'admin'::app_role),false), coalesce(current_setting('app.papelera_gastos_aviso',true),'') = 'aceptado') THEN
        RAISE EXCEPTION 'Solo un Administrador puede eliminar gastos de Papelera o restaurarlos tras aceptar el aviso, sin cambiar sus datos.';
      END IF;
      IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
      RETURN NEW;
    END IF;
  END IF;
  IF TG_OP = 'DELETE' THEN ids := ARRAY[OLD.expediente_id];
  ELSIF TG_OP = 'INSERT' THEN ids := ARRAY[NEW.expediente_id];
  ELSE ids := ARRAY[OLD.expediente_id, NEW.expediente_id]; END IF;
  IF NOT EXISTS (SELECT 1 FROM expedientes WHERE id = ANY(ids) AND estado::text = 'completado') THEN
    IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
    RETURN NEW;
  END IF;
  IF TG_OP = 'UPDATE' THEN
    libres := CASE TG_TABLE_NAME
      WHEN 'gastos' THEN ARRAY['pago_estado', 'fecha_pago', 'notas', 'adjunto_path', 'updated_at']
      WHEN 'costos' THEN ARRAY['estado_facturacion', 'estado_cobro', 'observaciones', 'fecha_pago', 'referencia']
      ELSE ARRAY['updated_at'] END;
    o := to_jsonb(OLD) - libres; nw := to_jsonb(NEW) - libres;
    IF o = nw THEN RETURN NEW; END IF;
  END IF;
  RAISE EXCEPTION 'Expediente Completado: no se pueden cambiar mercancías, gastos ni costos. Un Administrador debe reabrirlo.';
END;
$$;

CREATE OR REPLACE FUNCTION public.gastos_papelera_lote(p_ids uuid[], p_accion text, p_aviso boolean DEFAULT false, p_confirmacion text DEFAULT '') RETURNS integer LANGUAGE plpgsql SECURITY INVOKER SET search_path = public AS $$
DECLARE n integer; registros jsonb; suma numeric; previo text;
BEGIN
 IF auth.uid() IS NULL OR NOT private.has_role(auth.uid(),'admin'::app_role) THEN RAISE EXCEPTION 'Solo Administrador puede gestionar gastos en Papelera.'; END IF;
 IF p_accion NOT IN ('restaurar','eliminar') OR p_accion IS NULL THEN RAISE EXCEPTION 'Acción no válida.'; END IF;
 IF coalesce(cardinality(p_ids),0) = 0 OR cardinality(p_ids)>100 THEN RAISE EXCEPTION 'Selecciona entre 1 y 100 gastos.'; END IF;
 IF p_accion='restaurar' AND NOT coalesce(p_aviso,false) THEN RAISE EXCEPTION 'Acepta el aviso antes de restaurar.'; END IF;
 IF p_accion='eliminar' AND p_confirmacion IS DISTINCT FROM 'ELIMINAR' THEN RAISE EXCEPTION 'Escribe ELIMINAR para confirmar.'; END IF;
 PERFORM id FROM gastos WHERE id=ANY(p_ids) ORDER BY id FOR UPDATE;
 SELECT count(*), jsonb_agg(jsonb_build_object('id',g.id,'registro',g.concepto,'expediente_id',g.expediente_id,'monto',g.monto) ORDER BY g.id), coalesce(sum(g.monto),0) INTO n,registros,suma FROM gastos g WHERE g.id=ANY(p_ids) AND g.deleted_at IS NOT NULL;
 IF n <> cardinality(p_ids) THEN RAISE EXCEPTION 'La selección cambió: todos los gastos deben seguir en Papelera.'; END IF;
 previo := current_setting('app.papelera_gastos_aviso',true);
 PERFORM set_config('app.papelera_gastos_aviso',CASE WHEN p_accion='restaurar' THEN 'aceptado' ELSE '' END,true);
 IF p_accion='restaurar' THEN UPDATE gastos SET deleted_at=null,deleted_by=null WHERE id=ANY(p_ids) AND deleted_at IS NOT NULL;
 ELSE DELETE FROM gastos WHERE id=ANY(p_ids) AND deleted_at IS NOT NULL; END IF;
 PERFORM set_config('app.papelera_gastos_aviso',coalesce(previo,''),true);
 INSERT INTO auditoria(entidad,accion,usuario_id,cambios) VALUES ('papelera',CASE WHEN p_accion='restaurar' THEN 'papelera_lote_restaurado' ELSE 'papelera_lote_eliminado' END,auth.uid(),jsonb_build_object('pestana','Gastos','cantidad',n,'suma_montos',suma,'registros',registros,'aviso_restauracion_aceptado',p_aviso));
 RETURN n;
END;
$$;
REVOKE ALL ON FUNCTION public.gastos_papelera_lote(uuid[],text,boolean,text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.gastos_papelera_lote(uuid[],text,boolean,text) TO authenticated;