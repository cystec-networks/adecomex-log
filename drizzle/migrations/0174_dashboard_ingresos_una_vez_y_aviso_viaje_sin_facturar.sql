CREATE TABLE public.transporte_avisos_cerrados (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  transporte_id uuid NOT NULL REFERENCES public.transportes(id) ON DELETE CASCADE,
  aviso text NOT NULL DEFAULT 'viaje_sin_facturar' CHECK (aviso IN ('viaje_sin_facturar')),
  motivo text NOT NULL CHECK (motivo IN ('precio_especial','viaje_cancelado','otro')),
  nota text,
  total numeric(14,2),
  facturado numeric(14,2),
  falta numeric(14,2),
  cerrado_por uuid NOT NULL DEFAULT auth.uid(),
  cerrado_en timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT transporte_avisos_cerrados_unico UNIQUE (transporte_id, aviso),
  CONSTRAINT transporte_avisos_cerrados_nota_otro CHECK (motivo <> 'otro' OR length(btrim(COALESCE(nota,''))) >= 3)
);
GRANT SELECT, INSERT ON public.transporte_avisos_cerrados TO authenticated;
GRANT ALL ON public.transporte_avisos_cerrados TO service_role;
ALTER TABLE public.transporte_avisos_cerrados ENABLE ROW LEVEL SECURITY;
CREATE POLICY "avisos cerrados lectura admin finanzas" ON public.transporte_avisos_cerrados FOR SELECT TO authenticated
  USING (private.has_any_role((SELECT auth.uid()), ARRAY['admin'::app_role,'finanzas'::app_role]));
CREATE POLICY "avisos cerrados alta admin finanzas" ON public.transporte_avisos_cerrados FOR INSERT TO authenticated
  WITH CHECK (cerrado_por = (SELECT auth.uid()) AND private.has_any_role((SELECT auth.uid()), ARRAY['admin'::app_role,'finanzas'::app_role]));

CREATE OR REPLACE FUNCTION public.auditar_aviso_transporte_cerrado() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $fn$
DECLARE v_num text; v_usuario text;
BEGIN
  SELECT numero_viaje INTO v_num FROM public.transportes WHERE id = NEW.transporte_id;
  SELECT nombre INTO v_usuario FROM public.profiles WHERE id = NEW.cerrado_por;
  INSERT INTO public.auditoria (entidad, entidad_id, accion, usuario_id, cambios)
  VALUES ('transportes', NEW.transporte_id, 'aviso_viaje_sin_facturar_cerrado', NEW.cerrado_por,
    jsonb_build_object('transporte', v_num, 'aviso', 'Posible viaje sin facturar', 'motivo', NEW.motivo, 'nota', NEW.nota,
      'total', NEW.total, 'facturado', NEW.facturado, 'falta', NEW.falta, 'usuario', v_usuario));
  RETURN NEW;
END $fn$;
REVOKE EXECUTE ON FUNCTION public.auditar_aviso_transporte_cerrado() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER trg_auditar_aviso_transporte_cerrado AFTER INSERT ON public.transporte_avisos_cerrados
  FOR EACH ROW EXECUTE FUNCTION public.auditar_aviso_transporte_cerrado();

-- Lo facturado de cada Transporte contando solo renglones de transporte, sin ITBIS.
CREATE VIEW public.v_transporte_viajes_facturados WITH (security_invoker = true) AS
WITH links AS (
  SELECT transporte_id AS tid, factura_ecf_id AS fid FROM public.transporte_facturas_ecf
  UNION SELECT id, factura_ecf_id FROM public.transportes WHERE factura_ecf_id IS NOT NULL
  UNION SELECT transporte_id, factura_id FROM public.facturas_ecf_asignaciones WHERE transporte_id IS NOT NULL
  UNION SELECT transporte_id, factura_id FROM public.facturas_ecf_lineas WHERE transporte_id IS NOT NULL
), fact AS (
  SELECT e.id, e.vinculo_por_linea,
    EXISTS (SELECT 1 FROM public.facturas_ecf_asignaciones a WHERE a.factura_id = e.id) AS con_reparto
  FROM public.facturas_ecf e WHERE e.eliminado_en IS NULL
), partes AS (
  SELECT k.tid,
    CASE
      WHEN f.con_reparto THEN COALESCE((SELECT sum(a.monto) FROM public.facturas_ecf_asignaciones a WHERE a.linea_id = l.id AND a.transporte_id = k.tid), 0)
        * l.valor / NULLIF(l.valor + COALESCE(l.itbis, 0), 0)
      WHEN f.vinculo_por_linea THEN CASE WHEN l.transporte_id = k.tid THEN l.valor ELSE 0 END
      ELSE l.valor
    END AS base
  FROM links k
  JOIN fact f ON f.id = k.fid
  JOIN public.facturas_ecf_lineas l ON l.factura_id = f.id
  WHERE COALESCE(l.tipo_concepto, 'otros') NOT IN ('gestion_aduanal', 'reembolso')
    AND COALESCE(l.descripcion, '') !~* 'gesti[oó]n.*aduanal|servicios de gesti[oó]n'
)
SELECT t.id AS transporte_id, t.numero_viaje, t.expediente_id, t.estado::text AS estado,
  t.cantidad_viajes, t.precio_viaje,
  CASE WHEN t.cantidad_viajes > 0 AND t.precio_viaje > 0 THEN round(t.cantidad_viajes * t.precio_viaje, 2) END AS total_pedido,
  COALESCE((SELECT round(sum(COALESCE(p.base, 0)), 2) FROM partes p WHERE p.tid = t.id), 0) AS facturado_transporte,
  c.id AS cierre_id, c.motivo AS cierre_motivo, c.cerrado_en
FROM public.transportes t
LEFT JOIN public.transporte_avisos_cerrados c ON c.transporte_id = t.id AND c.aviso = 'viaje_sin_facturar'
WHERE t.eliminado_en IS NULL;
GRANT SELECT ON public.v_transporte_viajes_facturados TO authenticated, service_role;

-- Ingresos del Dashboard Financiero: cada factura una sola vez (en el Transporte si está vinculada), sin ITBIS.
CREATE VIEW public.v_dashboard_financiero_ingresos WITH (security_invoker = true) AS
WITH links AS (
  SELECT transporte_id AS tid, factura_ecf_id AS fid FROM public.transporte_facturas_ecf
  UNION SELECT id, factura_ecf_id FROM public.transportes WHERE factura_ecf_id IS NOT NULL
  UNION SELECT transporte_id, factura_id FROM public.facturas_ecf_asignaciones WHERE transporte_id IS NOT NULL
  UNION SELECT transporte_id, factura_id FROM public.facturas_ecf_lineas WHERE transporte_id IS NOT NULL
), fact AS (
  SELECT e.id, e.encf, e.vinculo_por_linea, COALESCE(e.total_itbis, 0) AS total_itbis,
    EXISTS (SELECT 1 FROM public.facturas_ecf_asignaciones a WHERE a.factura_id = e.id) AS con_reparto,
    EXISTS (SELECT 1 FROM links k JOIN public.transportes t ON t.id = k.tid AND t.eliminado_en IS NULL WHERE k.fid = e.id) AS en_transporte
  FROM public.facturas_ecf e WHERE e.eliminado_en IS NULL
), cob AS (
  SELECT c.id, c.expediente_id, c.fecha_emision, c.monto, c.concepto,
    f.id AS fid, f.con_reparto, f.vinculo_por_linea, f.en_transporte,
    l.id AS lid, l.valor, l.itbis, l.transporte_id AS l_tr, l.tipo_concepto,
    sum(c.monto) OVER (PARTITION BY l.id) AS cobrado_linea
  FROM public.facturas c
  LEFT JOIN fact f ON (c.factura_ecf_id = f.id OR (c.factura_ecf_id IS NULL AND c.referencia = f.encf))
  LEFT JOIN LATERAL (
    SELECT x.* FROM public.facturas_ecf_lineas x
    WHERE x.factura_id = f.id AND (x.id = c.ecf_linea_id OR (c.ecf_linea_id IS NULL AND x.valor = c.monto))
    ORDER BY (x.id = c.ecf_linea_id) DESC NULLS LAST LIMIT 1
  ) l ON true
  WHERE c.deleted_at IS NULL
), cob2 AS (
  SELECT cob.*,
    CASE
      WHEN NOT COALESCE(cob.en_transporte, false) THEN cob.monto
      WHEN cob.con_reparto THEN
        CASE WHEN cob.lid IS NULL OR COALESCE(cob.cobrado_linea, 0) <= 0 THEN cob.monto
        ELSE cob.monto * (1 - LEAST(1, GREATEST(0, cob.cobrado_linea
          + COALESCE((SELECT sum(a.monto) FROM public.facturas_ecf_asignaciones a WHERE a.linea_id = cob.lid AND a.transporte_id IS NOT NULL), 0)
            * cob.valor / NULLIF(cob.valor + COALESCE(cob.itbis, 0), 0)
          - cob.valor) / cob.cobrado_linea)) END
      WHEN cob.vinculo_por_linea THEN CASE WHEN cob.l_tr IS NOT NULL THEN 0 ELSE cob.monto END
      ELSE 0
    END AS contado
  FROM cob
), tr AS (
  SELECT t.id, t.expediente_id, COALESCE(t.factura_fecha, t.fecha_salida, t.eta) AS fecha, COALESCE(t.ingreso_facturado, 0) AS ingreso,
    EXISTS (SELECT 1 FROM links k JOIN fact f ON f.id = k.fid WHERE k.tid = t.id) AS con_factura,
    COALESCE((SELECT sum(
      CASE
        WHEN f.con_reparto THEN COALESCE((SELECT sum(a.monto * COALESCE(l.itbis, 0) / NULLIF(l.valor + COALESCE(l.itbis, 0), 0))
          FROM public.facturas_ecf_asignaciones a JOIN public.facturas_ecf_lineas l ON l.id = a.linea_id
          WHERE a.factura_id = f.id AND a.transporte_id = t.id), 0)
        WHEN f.vinculo_por_linea THEN COALESCE((SELECT sum(COALESCE(l.itbis, 0)) FROM public.facturas_ecf_lineas l WHERE l.factura_id = f.id AND l.transporte_id = t.id), 0)
        ELSE f.total_itbis
      END) FROM links k JOIN fact f ON f.id = k.fid WHERE k.tid = t.id), 0) AS itbis
  FROM public.transportes t WHERE t.eliminado_en IS NULL
), tr2 AS (
  SELECT tr.*,
    (NOT tr.con_factura AND tr.ingreso > 0 AND tr.expediente_id IS NOT NULL AND EXISTS (
      SELECT 1 FROM cob c
      WHERE c.expediente_id = tr.expediente_id AND c.fid IS NOT NULL AND NOT c.en_transporte
        AND (c.tipo_concepto = 'transporte' OR (c.tipo_concepto IS NULL AND c.concepto ILIKE '%transporte%'))
        AND abs(c.monto - tr.ingreso) <= tr.ingreso * 0.01
    )) AS ya_en_expediente
  FROM tr
)
SELECT c.id, 'expediente'::text AS origen, c.fecha_emision AS fecha, round(c.contado, 2) AS monto, c.monto AS monto_registrado,
  CASE WHEN round(c.contado, 2) < c.monto THEN 'Factura contada en su Transporte' END AS ajuste
FROM cob2 c
UNION ALL
SELECT t.id, 'transporte'::text, t.fecha,
  CASE WHEN t.ya_en_expediente THEN 0 ELSE round(GREATEST(0, t.ingreso - LEAST(t.ingreso, t.itbis)), 2) END,
  t.ingreso,
  CASE WHEN t.ya_en_expediente THEN 'Ingreso a mano ya facturado en su Expediente' WHEN t.itbis > 0 THEN 'Sin ITBIS' END
FROM tr2 t;
GRANT SELECT ON public.v_dashboard_financiero_ingresos TO authenticated, service_role;