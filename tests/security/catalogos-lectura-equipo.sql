-- Run with psql -v ON_ERROR_STOP=1 -f this file. Read-only policy tests.
-- Checks the effective policy and its authorization helper definition;
-- does not impersonate users or claim an end-to-end Data API check.
DO $$
DECLARE
  target_table text;
  policy_expression text;
  helper_definition text;
BEGIN
  SELECT pg_get_functiondef(p.oid) INTO helper_definition
    FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'private' AND p.proname = 'is_staff' AND p.pronargs = 1;
  IF helper_definition IS NULL OR helper_definition NOT LIKE '%EXISTS%public.user_roles%user_id=_user_id%' THEN
    RAISE EXCEPTION 'Staff helper must validate stored application roles';
  END IF;
  FOREACH target_table IN ARRAY ARRAY['catalogo_tipos_carga', 'catalogo_incoterms'] LOOP
    IF NOT EXISTS (SELECT 1 FROM pg_class WHERE oid = ('public.' || target_table)::regclass AND relrowsecurity) THEN
      RAISE EXCEPTION 'Row protection disabled for %', target_table;
    END IF;
    IF (SELECT count(*) FROM pg_policies WHERE schemaname = 'public' AND tablename = target_table AND cmd IN ('SELECT', 'ALL')) <> 1 THEN
      RAISE EXCEPTION 'Unexpected overlapping read policies for %', target_table;
    END IF;
    SELECT qual INTO policy_expression FROM pg_policies
      WHERE schemaname = 'public' AND tablename = target_table
        AND cmd = 'SELECT' AND roles = ARRAY['authenticated']::name[];
    IF policy_expression IS NULL OR policy_expression NOT LIKE '%private.is_staff%' OR policy_expression NOT LIKE '%auth.uid()%' THEN
      RAISE EXCEPTION 'Missing authenticated staff predicate for %', target_table;
    END IF;
    RAISE NOTICE '%: row protection, single read policy and stored-role predicate passed', target_table;
  END LOOP;
END $$;