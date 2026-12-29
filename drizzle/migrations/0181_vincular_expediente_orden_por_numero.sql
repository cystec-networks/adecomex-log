CREATE OR REPLACE FUNCTION public.validar_numero_operacion_unico()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE cot_id uuid; ord_id uuid; ord_num text; otro text; vinculando boolean := false;
BEGIN
 IF TG_OP='UPDATE' AND NEW.numero IS NOT DISTINCT FROM OLD.numero THEN RETURN NEW; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended('numeracion-operaciones',0));
 IF TG_TABLE_NAME='cotizaciones' THEN cot_id:=NEW.id;
 ELSIF TG_TABLE_NAME='ordenes' THEN ord_id:=NEW.id; cot_id:=NEW.cotizacion_id;
 ELSE
  ord_id:=NEW.orden_id;
  SELECT cotizacion_id, numero INTO cot_id, ord_num FROM public.ordenes WHERE id=ord_id;
  IF ord_id IS NOT NULL THEN
   -- One Expediente per Orden: name the one that already holds the link.
   SELECT e.numero INTO otro FROM public.expedientes e WHERE e.orden_id=ord_id AND e.id<>NEW.id LIMIT 1;
   IF otro IS NOT NULL THEN
    RAISE EXCEPTION 'La Orden % ya tiene vinculado el Expediente %.', coalesce(ord_num,''), otro USING ERRCODE='23514';
   END IF;
   -- Linking an existing Expediente to an Orden: it adopts the Orden's number in the same UPDATE.
   vinculando := TG_OP='UPDATE' AND OLD.orden_id IS NULL AND NEW.numero IS NOT DISTINCT FROM ord_num;
  END IF;
 END IF;
 IF EXISTS(SELECT 1 FROM public.cotizaciones c WHERE c.numero=NEW.numero AND c.id IS DISTINCT FROM cot_id)
 OR EXISTS(SELECT 1 FROM public.ordenes o WHERE o.numero=NEW.numero AND o.id IS DISTINCT FROM ord_id AND NOT (TG_TABLE_NAME='cotizaciones' AND o.cotizacion_id IS NOT DISTINCT FROM NEW.id))
 OR EXISTS(SELECT 1 FROM public.expedientes e WHERE e.numero=NEW.numero AND NOT (TG_TABLE_NAME='expedientes' AND e.id=NEW.id) AND NOT (TG_TABLE_NAME='ordenes' AND e.orden_id IS NOT DISTINCT FROM NEW.id) AND NOT (TG_TABLE_NAME='cotizaciones' AND EXISTS(SELECT 1 FROM public.ordenes o WHERE o.id=e.orden_id AND o.cotizacion_id=NEW.id)))
 THEN RAISE EXCEPTION 'El número % ya pertenece a otra operación.',NEW.numero USING ERRCODE='23505'; END IF;
 IF TG_OP='UPDATE' AND NOT vinculando THEN
  IF (TG_TABLE_NAME='ordenes' AND cot_id IS NOT NULL) OR (TG_TABLE_NAME='expedientes' AND ord_id IS NOT NULL)
  OR (TG_TABLE_NAME='cotizaciones' AND EXISTS(SELECT 1 FROM public.ordenes WHERE cotizacion_id=NEW.id))
  OR (TG_TABLE_NAME='ordenes' AND EXISTS(SELECT 1 FROM public.expedientes WHERE orden_id=NEW.id))
  THEN RAISE EXCEPTION 'La operación vinculada debe conservar su número de origen.' USING ERRCODE='23514'; END IF;
 END IF;
 RETURN NEW;
END $function$;

CREATE OR REPLACE FUNCTION public.sincronizar_contador_numeracion()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE referencia text; anterior text; heredado boolean := false;
BEGIN
 PERFORM pg_advisory_xact_lock(hashtextextended('numeracion-operaciones',0));
 -- A number inherited from an Orden belongs to the Órdenes series: it never moves the Expediente reference.
 IF TG_OP<>'DELETE' THEN heredado := NEW.orden_id IS NOT NULL; END IF;
 IF TG_OP='DELETE' OR NEW.numero IS NULL OR NEW.numero !~ '[0-9]$' OR heredado THEN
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
END $function$;

CREATE OR REPLACE FUNCTION public.auditar_vinculo_orden_expediente()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
 INSERT INTO public.auditoria (entidad, entidad_id, accion, usuario_id, cambios)
 VALUES ('expedientes', NEW.id, 'orden_vinculada', auth.uid(), jsonb_build_object(
  'orden_id', NEW.orden_id,
  'orden_numero', (SELECT numero FROM public.ordenes WHERE id=NEW.orden_id),
  'numero_anterior', OLD.numero, 'numero', NEW.numero));
 RETURN NEW;
END $function$;

REVOKE ALL ON FUNCTION public.auditar_vinculo_orden_expediente() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_auditar_vinculo_orden_expediente ON public.expedientes;
CREATE TRIGGER trg_auditar_vinculo_orden_expediente
 AFTER UPDATE OF orden_id ON public.expedientes
 FOR EACH ROW WHEN (OLD.orden_id IS NULL AND NEW.orden_id IS NOT NULL)
 EXECUTE FUNCTION public.auditar_vinculo_orden_expediente();