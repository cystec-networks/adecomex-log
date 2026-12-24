DROP POLICY "cargos adicionales lectura personal" ON public.transporte_cargos_adicionales;
CREATE POLICY "cargos adicionales lectura personal" ON public.transporte_cargos_adicionales
  FOR SELECT TO authenticated USING ((select private.is_staff((select auth.uid()))));