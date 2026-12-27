ALTER TABLE public.expedientes
  ADD COLUMN IF NOT EXISTS seguro_modo text,
  ADD COLUMN IF NOT EXISTS seguro_tasa numeric;

ALTER TABLE public.expedientes
  ADD CONSTRAINT expedientes_seguro_modo_valido CHECK (seguro_modo IS NULL OR seguro_modo IN ('porcentaje', 'fijo', 'sin_seguro')),
  ADD CONSTRAINT expedientes_seguro_tasa_valida CHECK (seguro_tasa IS NULL OR (seguro_tasa >= 0 AND seguro_tasa <= 100));

COMMENT ON COLUMN public.expedientes.seguro_modo IS 'porcentaje = % del FOB (se recalcula), fijo = monto de póliza, sin_seguro = cero explícito; NULL = Expediente anterior a los modos (monto guardado tal cual, o no calculado si seguro es NULL)';
COMMENT ON COLUMN public.expedientes.seguro_tasa IS 'Tasa del seguro en porcentaje del Total FOB (2 = 2 %); solo aplica con seguro_modo = porcentaje';

CREATE OR REPLACE FUNCTION public.auditar_seguro_expediente() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO public AS $$
BEGIN
  IF NEW.seguro_modo IS DISTINCT FROM OLD.seguro_modo OR NEW.seguro_tasa IS DISTINCT FROM OLD.seguro_tasa THEN
    INSERT INTO public.auditoria (entidad, entidad_id, accion, usuario_id, cambios)
    VALUES ('expedientes', NEW.id, 'seguro_modo_cambiado', auth.uid(), jsonb_build_object(
      'modo_anterior', OLD.seguro_modo, 'tasa_anterior', OLD.seguro_tasa, 'monto_anterior', OLD.seguro,
      'modo', NEW.seguro_modo, 'tasa', NEW.seguro_tasa, 'monto', NEW.seguro));
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.auditar_seguro_expediente() FROM PUBLIC, anon, authenticated;

CREATE TRIGGER trg_auditar_seguro_expediente
AFTER UPDATE OF seguro_modo, seguro_tasa ON public.expedientes
FOR EACH ROW EXECUTE FUNCTION public.auditar_seguro_expediente();