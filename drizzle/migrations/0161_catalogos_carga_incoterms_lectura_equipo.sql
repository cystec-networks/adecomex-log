ALTER POLICY tipos_carga_select_auth ON public.catalogo_tipos_carga
  TO authenticated
  USING ((SELECT private.is_staff((SELECT auth.uid()))));

ALTER POLICY incoterms_select_auth ON public.catalogo_incoterms
  TO authenticated
  USING ((SELECT private.is_staff((SELECT auth.uid()))));