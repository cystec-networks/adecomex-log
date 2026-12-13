ALTER TABLE public.cuentas_por_pagar
  ADD COLUMN IF NOT EXISTS factura_archivo_path text,
  ADD COLUMN IF NOT EXISTS factura_archivo_nombre text,
  ADD COLUMN IF NOT EXISTS factura_archivo_sha256 text,
  ADD COLUMN IF NOT EXISTS lectura_factura jsonb;

COMMENT ON COLUMN public.cuentas_por_pagar.factura_archivo_path IS 'Ruta en el bucket documentos de la factura del proveedor adjunta';
COMMENT ON COLUMN public.cuentas_por_pagar.factura_archivo_sha256 IS 'Huella del archivo original escaneado, para avisar de archivos repetidos';
COMMENT ON COLUMN public.cuentas_por_pagar.lectura_factura IS 'Lectura de la factura (texto y QR), con las fechas tal como están impresas';

CREATE INDEX IF NOT EXISTS idx_cxp_ncf_rnc ON public.cuentas_por_pagar (ncf_proveedor, proveedor_rnc);
CREATE INDEX IF NOT EXISTS idx_cxp_proveedor_rnc ON public.cuentas_por_pagar (proveedor_rnc);
CREATE INDEX IF NOT EXISTS idx_cxp_factura_sha ON public.cuentas_por_pagar (factura_archivo_sha256) WHERE factura_archivo_sha256 IS NOT NULL;

CREATE OR REPLACE FUNCTION private.archivos_rutas_referenciadas()
 RETURNS TABLE(bucket text, ruta text)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT 'documentos'::text, r FROM (
    SELECT storage_path AS r FROM public.documentos
    UNION SELECT storage_path FROM public.documento_versiones
    UNION SELECT storage_path FROM public.documentos_papelera
    UNION SELECT pdf_url FROM public.facturas_ecf
    UNION SELECT documento_url FROM public.permisos
    UNION SELECT comprobante_url FROM public.gastos_operativos
    UNION SELECT factura_archivo_path FROM public.cuentas_por_pagar
    UNION SELECT adjunto_path FROM public.gastos
    UNION SELECT documento_url FROM public.cotizaciones
    UNION SELECT documento_url FROM public.logistica_documentos
    UNION SELECT storage_path FROM public.documentos_legales_empresa
    UNION SELECT storage_path FROM public.empleado_documentos
    UNION SELECT storage_path FROM public.correo_documentos_combinados
    UNION SELECT evidencia_path FROM public.etapas
    UNION SELECT archivo_path FROM public.envios_dgii
    UNION SELECT s #>> '{}' FROM public.solicitudes_correo t, jsonb_path_query(coalesce(t.adjuntos, 'null'::jsonb), 'strict $.**') s WHERE jsonb_typeof(s) = 'string'
    UNION SELECT s #>> '{}' FROM public.correos_recibidos t, jsonb_path_query(coalesce(t.adjuntos_respaldo, 'null'::jsonb), 'strict $.**') s WHERE jsonb_typeof(s) = 'string'
    UNION SELECT s #>> '{}' FROM public.correos_recibidos t, jsonb_path_query(coalesce(t.propuestas, 'null'::jsonb), 'strict $.**') s WHERE jsonb_typeof(s) = 'string'
    UNION SELECT s #>> '{}' FROM public.correos_recibidos t, jsonb_path_query(coalesce(t.conflictos, 'null'::jsonb), 'strict $.**') s WHERE jsonb_typeof(s) = 'string'
    UNION SELECT s #>> '{}' FROM public.correo_documentos_combinados t, jsonb_path_query(coalesce(t.resultado, 'null'::jsonb), 'strict $.**') s WHERE jsonb_typeof(s) = 'string'
    UNION SELECT s #>> '{}' FROM public.documentos_papelera t, jsonb_path_query(t.versiones, 'strict $.**') s WHERE jsonb_typeof(s) = 'string'
  ) x WHERE r IS NOT NULL
  UNION SELECT 'base-normativa'::text, archivo_path FROM public.normativa_documentos WHERE archivo_path IS NOT NULL;
$function$;