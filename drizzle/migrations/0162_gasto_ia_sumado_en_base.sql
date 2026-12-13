CREATE OR REPLACE FUNCTION public.gasto_ia_desde(p_funcion text, p_desde timestamptz)
RETURNS numeric
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = public
AS $$
  SELECT COALESCE(SUM(costo_estimado), 0)::numeric
  FROM public.ia_consumo
  WHERE funcion = p_funcion AND created_at >= p_desde;
$$;

REVOKE ALL ON FUNCTION public.gasto_ia_desde(text, timestamptz) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.gasto_ia_desde(text, timestamptz) TO service_role;