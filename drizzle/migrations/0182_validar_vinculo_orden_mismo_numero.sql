CREATE OR REPLACE FUNCTION public.validar_numero_operacion_unico()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE cot_id uuid; ord_id uuid; ord_num text; otro text; vinculando boolean := false;
BEGIN
 IF TG_OP='UPDATE' AND NEW.numero IS NOT DISTINCT FROM OLD.numero THEN
  IF TG_TABLE_NAME <> 'expedientes' THEN RETURN NEW; END IF;
  IF NEW.orden_id IS NOT DISTINCT FROM OLD.orden_id THEN RETURN NEW; END IF;
 END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended('numeracion-operaciones',0));
 IF TG_TABLE_NAME='cotizaciones' THEN cot_id:=NEW.id;
 ELSIF TG_TABLE_NAME='ordenes' THEN ord_id:=NEW.id; cot_id:=NEW.cotizacion_id;
 ELSE
  ord_id:=NEW.orden_id;
  SELECT cotizacion_id, numero INTO cot_id, ord_num FROM public.ordenes WHERE id=ord_id;
  IF ord_id IS NOT NULL THEN
   SELECT e.numero INTO otro FROM public.expedientes e WHERE e.orden_id=ord_id AND e.id<>NEW.id LIMIT 1;
   IF otro IS NOT NULL THEN
    RAISE EXCEPTION 'La Orden % ya tiene vinculado el Expediente %.', coalesce(ord_num,''), otro USING ERRCODE='23514';
   END IF;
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

DROP TRIGGER IF EXISTS zz_validar_numero_expediente ON public.expedientes;
CREATE TRIGGER zz_validar_numero_expediente
 BEFORE INSERT OR UPDATE OF numero, orden_id ON public.expedientes
 FOR EACH ROW EXECUTE FUNCTION public.validar_numero_operacion_unico();