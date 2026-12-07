CREATE OR REPLACE FUNCTION public.auditar_carga_estricta_correo()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE v_anterior text := CASE WHEN TG_OP = 'UPDATE' THEN OLD.value ELSE NULL END;
BEGIN
  IF v_anterior IS NOT DISTINCT FROM NEW.value THEN RETURN NULL; END IF;
  INSERT INTO public.auditoria (entidad, entidad_id, accion, usuario_id, cambios)
  VALUES ('system_settings', NULL,
          CASE WHEN NEW.value = 'true' THEN 'carga_estricta_correo_activada' ELSE 'carga_estricta_correo_desactivada' END,
          auth.uid(),
          jsonb_build_object('ajuste', 'Carga estricta de documentos por correo', 'clave', NEW.key, 'anterior', v_anterior, 'nuevo', NEW.value));
  RETURN NULL;
END;
$$;

REVOKE ALL ON FUNCTION public.auditar_carga_estricta_correo() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS auditar_carga_estricta_correo ON public.system_settings;
CREATE TRIGGER auditar_carga_estricta_correo
  AFTER INSERT OR UPDATE OF value ON public.system_settings
  FOR EACH ROW
  WHEN (NEW.key = 'correo_carga_estricta')
  EXECUTE FUNCTION public.auditar_carga_estricta_correo();