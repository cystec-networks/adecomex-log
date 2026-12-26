-- Dashboard Financiero: se añaden las e-CF sin Expediente ni Transporte («Ingreso sin asignar») y las notas de crédito como ajuste.
-- Solo cálculo: no cambia facturas, cobros ni Transportes.
CREATE OR REPLACE VIEW public.v_dashboard_financiero_ingresos WITH (security_invoker = true) AS
WITH links AS (
  SELECT transporte_id AS tid, factura_ecf_id AS fid FROM public.transporte_facturas_ecf
  UNION SELECT id, factura_ecf_id FROM public.transportes WHERE factura_ecf_id IS NOT NULL
  UNION SELECT transporte_id, factura_id FROM public.facturas_ecf_asignaciones WHERE transporte_id IS NOT NULL
  UNION SELECT transporte_id, factura_id FROM public.facturas_ecf_lineas WHERE transporte_id IS NOT NULL
), fact AS (
  SELECT e.id, e.encf, e.vinculo_por_linea, e.tipo_comprobante, e.fecha_emision, e.cliente_id, e.estado, e.monto_total, COALESCE(e.total_itbis, 0) AS total_itbis,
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
  SELECT t.id, t.expediente_id, t.cliente_id, t.numero_viaje, t.cantidad_viajes, t.precio_viaje, COALESCE(t.factura_fecha, t.fecha_salida, t.eta) AS fecha, COALESCE(t.ingreso_facturado, 0) AS ingreso,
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
  CASE WHEN round(c.contado, 2) < c.monto THEN 'Factura contada en su Transporte' END AS ajuste,
  NULL::uuid AS cliente_id, NULL::text AS numero, NULL::numeric AS viajes, NULL::numeric AS precio, false AS a_mano
FROM cob2 c
UNION ALL
SELECT t.id, 'transporte'::text, t.fecha,
  CASE WHEN t.ya_en_expediente THEN 0 ELSE round(GREATEST(0, t.ingreso - LEAST(t.ingreso, t.itbis)), 2) END,
  t.ingreso,
  CASE WHEN t.ya_en_expediente THEN 'Ingreso a mano ya facturado en su Expediente' WHEN t.itbis > 0 THEN 'Sin ITBIS' END,
  t.cliente_id, t.numero_viaje, t.cantidad_viajes::numeric, t.precio_viaje::numeric,
  (NOT t.con_factura AND NOT t.ya_en_expediente AND t.ingreso > 0)
FROM tr2 t
UNION ALL
-- e-CF válida sin Expediente ni Transporte: cuenta una vez, por fecha de emisión y sin ITBIS.
-- La nota de crédito (tipo 34) es un ajuste que resta, no una venta.
SELECT f.id,
  CASE WHEN f.tipo_comprobante = '34' THEN 'nota_credito' ELSE 'sin_asignar' END,
  f.fecha_emision,
  round((f.monto_total - f.total_itbis) * CASE WHEN f.tipo_comprobante = '34' THEN -1 ELSE 1 END, 2),
  f.monto_total,
  CASE WHEN f.tipo_comprobante = '34' THEN 'Nota de crédito: ajuste' ELSE 'Factura sin Expediente ni Transporte' END,
  f.cliente_id, f.encf, NULL::numeric, NULL::numeric, false
FROM fact f
WHERE COALESCE(f.estado, 'emitida') = 'emitida' AND f.fecha_emision IS NOT NULL AND NOT f.en_transporte
  AND NOT EXISTS (SELECT 1 FROM cob c WHERE c.fid = f.id);
GRANT SELECT ON public.v_dashboard_financiero_ingresos TO authenticated, service_role;
