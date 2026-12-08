CREATE OR REPLACE FUNCTION public.incrementar_numero_expediente(p_numero text) RETURNS text
LANGUAGE plpgsql IMMUTABLE SET search_path=public AS $$
DECLARE partes text[];
BEGIN
 partes:=regexp_match(p_numero,'^(.*[^0-9])?([0-9]+)$');
 IF partes IS NULL THEN RAISE EXCEPTION 'No se pudo calcular el número automático. Escribe el número en el campo «Número de Expediente» de Nuevo Expediente y vuelve a crear.' USING ERRCODE='22023'; END IF;
 RETURN coalesce(partes[1],'') || (partes[2]::numeric+1)::text;
END $$;

CREATE OR REPLACE FUNCTION public.siguiente_numero_expediente() RETURNS text
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE referencia text; candidato text;
BEGIN
 PERFORM pg_advisory_xact_lock(hashtextextended('numeracion-operaciones',0));
 SELECT numero INTO referencia FROM public.numeracion_expedientes_referencia WHERE singleton;
 IF referencia IS NULL OR referencia !~ '[0-9]$' THEN
  referencia:=public.referencia_expediente_anterior(referencia);
 END IF;
 IF referencia IS NULL THEN RAISE EXCEPTION 'No se pudo calcular el número automático porque aún no hay un número anterior. Escribe el primero en el campo «Número de Expediente» de Nuevo Expediente y vuelve a crear.' USING ERRCODE='22023'; END IF;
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