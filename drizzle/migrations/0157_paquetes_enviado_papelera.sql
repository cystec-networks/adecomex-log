ALTER TABLE public.documentos ADD COLUMN IF NOT EXISTS enviado_en timestamptz, ADD COLUMN IF NOT EXISTS enviado_por uuid;
COMMENT ON COLUMN public.documentos.enviado_en IS 'Paquetes: marca manual de enviado (solo vía paquete_marcar_enviado).';

CREATE OR REPLACE FUNCTION public.documentos_proteger_marca_envio()
RETURNS trigger LANGUAGE plpgsql SET search_path TO 'public' AS $$
BEGIN
  IF (NEW.enviado_en IS DISTINCT FROM OLD.enviado_en OR NEW.enviado_por IS DISTINCT FROM OLD.enviado_por)
     AND coalesce(current_setting('app.paquete_envio', true), '') <> '1' THEN
    RAISE EXCEPTION 'La marca de enviado solo se cambia con «Marcar como enviado»' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS documentos_proteger_marca_envio ON public.documentos;
CREATE TRIGGER documentos_proteger_marca_envio BEFORE UPDATE OF enviado_en, enviado_por ON public.documentos
  FOR EACH ROW EXECUTE FUNCTION public.documentos_proteger_marca_envio();

CREATE OR REPLACE FUNCTION public.paquete_marcar_enviado(_documento_id uuid, _enviado boolean)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE v_uid uuid := auth.uid(); v_doc record;
BEGIN
  IF v_uid IS NULL OR NOT private.has_any_role(v_uid, ARRAY['admin'::app_role, 'operaciones'::app_role]) THEN
    RAISE EXCEPTION 'Solo Administrador y Operaciones pueden marcar paquetes como enviados' USING ERRCODE = '42501';
  END IF;
  SELECT id, expediente_id, tipo, storage_path, enviado_en INTO v_doc FROM public.documentos WHERE id = _documento_id;
  IF NOT FOUND OR v_doc.tipo NOT IN ('Paquete Rectificación Técnica', 'Paquete de Envío Factura Cliente') THEN
    RAISE EXCEPTION 'Documento no es un paquete';
  END IF;
  PERFORM set_config('app.paquete_envio', '1', true);
  UPDATE public.documentos SET enviado_en = CASE WHEN _enviado THEN now() END, enviado_por = CASE WHEN _enviado THEN v_uid END
   WHERE id = _documento_id;
  PERFORM set_config('app.paquete_envio', '', true);
  INSERT INTO public.auditoria (entidad, entidad_id, accion, usuario_id, cambios)
  VALUES ('expedientes', v_doc.expediente_id, CASE WHEN _enviado THEN 'paquete_marcado_enviado' ELSE 'paquete_marca_enviado_quitada' END, v_uid,
    jsonb_build_object('documento_id', v_doc.id, 'tipo', v_doc.tipo, 'archivo', v_doc.storage_path,
      'enviado_en_anterior', v_doc.enviado_en, 'usuario', (SELECT nombre FROM public.profiles WHERE id = v_uid)));
END $$;
REVOKE EXECUTE ON FUNCTION public.paquete_marcar_enviado(uuid, boolean) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.paquete_marcar_enviado(uuid, boolean) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.paquete_enviar_papelera(_expediente_id uuid, _rutas text[])
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE v_uid uuid := auth.uid(); v_lote uuid := gen_random_uuid(); v_ruta text; v_obj record; v_ok text[] := '{}'; v_num text;
BEGIN
  IF v_uid IS NULL OR NOT private.has_any_role(v_uid, ARRAY['admin'::app_role, 'operaciones'::app_role, 'documentacion'::app_role, 'agente_aduanal'::app_role]) THEN
    RAISE EXCEPTION 'No tienes permiso para regenerar paquetes' USING ERRCODE = '42501';
  END IF;
  SELECT numero INTO v_num FROM public.expedientes WHERE id = _expediente_id;
  FOREACH v_ruta IN ARRAY (SELECT coalesce(array_agg(DISTINCT x), '{}') FROM unnest(coalesce(_rutas, '{}')) x) LOOP
    IF NOT public.paquete_archivo_retirable(_expediente_id, v_ruta)
       OR EXISTS (SELECT 1 FROM public.archivos_papelera p WHERE p.bucket = 'documentos' AND p.storage_path = v_ruta) THEN
      CONTINUE;
    END IF;
    SELECT (o.metadata->>'size')::bigint AS tamano, o.metadata->>'mimetype' AS mime, o.created_at INTO v_obj
      FROM storage.objects o WHERE o.bucket_id = 'documentos' AND o.name = v_ruta;
    IF NOT FOUND THEN CONTINUE; END IF;
    INSERT INTO public.archivos_papelera (bucket, storage_path, tamano, mime, subido_en, lote_id, motivo, eliminado_por)
    VALUES ('documentos', v_ruta, v_obj.tamano, v_obj.mime, v_obj.created_at, v_lote, 'Paquete regenerado · Expediente ' || coalesce(v_num, ''), v_uid);
    v_ok := v_ok || v_ruta;
  END LOOP;
  IF array_length(v_ok, 1) > 0 THEN
    INSERT INTO public.auditoria (entidad, entidad_id, accion, usuario_id, cambios)
    VALUES ('expedientes', _expediente_id, 'paquete_anterior_papelera', v_uid, jsonb_build_object(
      'lote_id', v_lote, 'rutas', to_jsonb(v_ok), 'usuario', (SELECT nombre FROM public.profiles WHERE id = v_uid)));
  END IF;
  RETURN coalesce(array_length(v_ok, 1), 0);
END $$;
REVOKE EXECUTE ON FUNCTION public.paquete_enviar_papelera(uuid, text[]) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.paquete_enviar_papelera(uuid, text[]) TO authenticated, service_role;