CREATE OR REPLACE FUNCTION public.referencia_expediente_anterior(p_numero text) RETURNS text
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$
DECLARE partes text[]; prefijo text; resultado text;
BEGIN
 partes:=regexp_match(coalesce(p_numero,''),'^(.*[^0-9])?([0-9]+)$');
 IF partes IS NOT NULL THEN
  prefijo:=coalesce(partes[1],'');
  SELECT e.numero INTO resultado
  FROM public.expedientes e
  WHERE left(e.numero,length(prefijo))=prefijo
   AND CASE WHEN substr(e.numero,length(prefijo)+1) ~ '^[0-9]+$'
        THEN substr(e.numero,length(prefijo)+1)::numeric < partes[2]::numeric ELSE false END
  ORDER BY substr(e.numero,length(prefijo)+1)::numeric DESC LIMIT 1;
 END IF;
 IF resultado IS NULL THEN
  SELECT e.numero INTO resultado FROM public.expedientes e
  WHERE e.numero ~ '[0-9]$' AND e.numero IS DISTINCT FROM p_numero
  ORDER BY e.created_at DESC, e.id DESC LIMIT 1;
 END IF;
 RETURN resultado;
END $$;
REVOKE ALL ON FUNCTION public.referencia_expediente_anterior(text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.referencia_expediente_anterior(text) TO service_role;
COMMENT ON FUNCTION public.referencia_expediente_anterior(text) IS 'Reference to fall back to when the last saved expediente number is deleted or unusable: greatest existing lower suffix with the same prefix, else the most recently created numeric-ending number.';

CREATE OR REPLACE FUNCTION public.sincronizar_contador_numeracion() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE referencia text; anterior text;
BEGIN
 PERFORM pg_advisory_xact_lock(hashtextextended('numeracion-operaciones',0));
 IF TG_OP='DELETE' OR NEW.numero IS NULL OR NEW.numero !~ '[0-9]$' THEN
  -- Letter-suffixed numbers never move the reference; if the row that held it disappears, step back.
  SELECT numero INTO referencia FROM public.numeracion_expedientes_referencia WHERE singleton;
  IF TG_OP<>'INSERT' AND OLD.numero IS NOT NULL AND OLD.numero=referencia
     AND NOT EXISTS(SELECT 1 FROM public.expedientes WHERE numero=OLD.numero) THEN
   anterior:=public.referencia_expediente_anterior(OLD.numero);
   IF anterior IS NOT NULL THEN
    UPDATE public.numeracion_expedientes_referencia SET numero=anterior,actualizado_at=clock_timestamp() WHERE singleton;
   END IF;
  END IF;
  RETURN NULL;
 END IF;
 INSERT INTO public.numeracion_expedientes_referencia(singleton,numero,actualizado_at)
 VALUES(true,NEW.numero,clock_timestamp())
 ON CONFLICT(singleton) DO UPDATE SET numero=EXCLUDED.numero,actualizado_at=EXCLUDED.actualizado_at;
 RETURN NULL;
END $$;
REVOKE ALL ON FUNCTION public.sincronizar_contador_numeracion() FROM PUBLIC,anon,authenticated;
COMMENT ON FUNCTION public.sincronizar_contador_numeracion() IS 'INSERT or UPDATE OF numero with a numeric-ending number replaces the full-number reference; letter-suffixed numbers never do; deleting or letter-renaming the reference row steps back to the previous existing number.';

DROP TRIGGER IF EXISTS zz_sincronizar_contador_expediente_borrado ON public.expedientes;
CREATE TRIGGER zz_sincronizar_contador_expediente_borrado AFTER DELETE ON public.expedientes
FOR EACH ROW EXECUTE FUNCTION public.sincronizar_contador_numeracion();

CREATE OR REPLACE FUNCTION public.siguiente_numero_expediente() RETURNS text
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE referencia text; candidato text;
BEGIN
 PERFORM pg_advisory_xact_lock(hashtextextended('numeracion-operaciones',0));
 SELECT numero INTO referencia FROM public.numeracion_expedientes_referencia WHERE singleton;
 IF referencia IS NULL OR referencia !~ '[0-9]$' THEN
  referencia:=public.referencia_expediente_anterior(referencia);
 END IF;
 IF referencia IS NULL THEN RAISE EXCEPTION 'Escriba manualmente el primer número de Expediente para iniciar la numeración.' USING ERRCODE='22023'; END IF;
 candidato:=public.incrementar_numero_expediente(referencia);
 LOOP
  EXIT WHEN NOT EXISTS(SELECT 1 FROM public.expedientes WHERE numero=candidato)
   AND NOT EXISTS(SELECT 1 FROM public.cotizaciones WHERE numero=candidato)
   AND NOT EXISTS(SELECT 1 FROM public.ordenes WHERE numero=candidato);
  candidato:=public.incrementar_numero_expediente(candidato);
 END LOOP;
 RETURN candidato;
END $$;
REVOKE ALL ON FUNCTION public.siguiente_numero_expediente() FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.siguiente_numero_expediente() TO service_role;
COMMENT ON FUNCTION public.siguiente_numero_expediente() IS 'Automatic unlinked expediente allocation: first unused suffix after the last saved numeric-ending number, serialized across all operations; a letter-suffixed or missing reference falls back to the previous existing number instead of failing.';