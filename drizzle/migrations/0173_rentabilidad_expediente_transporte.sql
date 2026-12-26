CREATE VIEW public.v_rentabilidad_expediente_transporte WITH (security_invoker = true) AS
WITH links AS (
  SELECT transporte_id AS tid, factura_ecf_id AS fid FROM public.transporte_facturas_ecf
  UNION SELECT id, factura_ecf_id FROM public.transportes WHERE factura_ecf_id IS NOT NULL
  UNION SELECT transporte_id, factura_id FROM public.facturas_ecf_asignaciones WHERE transporte_id IS NOT NULL
  UNION SELECT transporte_id, factura_id FROM public.facturas_ecf_lineas WHERE transporte_id IS NOT NULL
), fact AS (
  SELECT e.id, e.encf, e.vinculo_por_linea,
    EXISTS (SELECT 1 FROM public.facturas_ecf_asignaciones a WHERE a.factura_id = e.id) AS con_reparto,
    (SELECT count(DISTINCT k.tid) FROM links k JOIN public.transportes t2 ON t2.id = k.tid AND t2.eliminado_en IS NULL WHERE k.fid = e.id) AS n_tr
  FROM public.facturas_ecf e
  WHERE e.eliminado_en IS NULL
), partes AS (
  -- Renglones de factura cuyo dueño es un Transporte, sin ITBIS.
  SELECT t.id AS tid, t.numero_viaje, t.expediente_id AS destino, f.id AS fid, f.encf, l.id AS lid, l.valor,
    CASE WHEN f.con_reparto THEN
      (SELECT sum(a.monto) FROM public.facturas_ecf_asignaciones a WHERE a.linea_id = l.id AND a.transporte_id = t.id)
        * l.valor / NULLIF(l.valor + COALESCE(l.itbis, 0), 0)
    ELSE l.valor END AS ingreso
  FROM links k
  JOIN public.transportes t ON t.id = k.tid AND t.eliminado_en IS NULL AND t.expediente_id IS NOT NULL
  JOIN public.expedientes ed ON ed.id = t.expediente_id AND ed.eliminado_en IS NULL
  JOIN fact f ON f.id = k.fid
  JOIN public.facturas_ecf_lineas l ON l.factura_id = f.id
  WHERE CASE
    WHEN f.con_reparto THEN EXISTS (SELECT 1 FROM public.facturas_ecf_asignaciones a WHERE a.linea_id = l.id AND a.transporte_id = t.id)
    WHEN f.vinculo_por_linea THEN l.transporte_id = t.id
    -- Factura antigua sin reparto: solo si pertenece a un único Transporte, y nunca gestión aduanal ni reembolsos.
    ELSE f.n_tr = 1 AND l.tipo_concepto NOT IN ('gestion_aduanal', 'reembolso')
  END
), cobros AS (
  -- Lo que ya figura como cobro de ese mismo renglón, por Expediente.
  SELECT p.tid, p.lid, c.expediente_id AS origen, sum(c.monto) AS cobrado
  FROM partes p
  JOIN public.facturas c ON c.deleted_at IS NULL
    AND (c.factura_ecf_id = p.fid OR (c.factura_ecf_id IS NULL AND c.referencia = p.encf))
    AND (c.ecf_linea_id = p.lid OR (c.ecf_linea_id IS NULL AND c.monto = p.valor))
  GROUP BY p.tid, p.lid, c.expediente_id
), por_tr AS (
  SELECT p.destino AS eid, p.tid, p.numero_viaje,
    sum(COALESCE(p.ingreso, 0)) AS bruto,
    sum(LEAST(COALESCE(p.ingreso, 0), COALESCE((SELECT c.cobrado FROM cobros c WHERE c.tid = p.tid AND c.lid = p.lid AND c.origen = p.destino), 0))) AS ya_cobrado
  FROM partes p
  GROUP BY p.destino, p.tid, p.numero_viaje
), via AS (
  SELECT eid, sum(bruto - ya_cobrado) AS neto,
    jsonb_agg(jsonb_build_object('transporte', numero_viaje, 'ingreso', round(bruto, 2), 'ya_en_cobros', round(ya_cobrado, 2), 'neto', round(bruto - ya_cobrado, 2)) ORDER BY numero_viaje) AS detalle
  FROM por_tr
  GROUP BY eid
), ced_tr AS (
  SELECT c.origen AS eid, p.tid, p.numero_viaje, p.destino, sum(LEAST(COALESCE(p.ingreso, 0), c.cobrado)) AS monto
  FROM cobros c
  JOIN partes p ON p.tid = c.tid AND p.lid = c.lid
  WHERE c.origen <> p.destino
  GROUP BY c.origen, p.tid, p.numero_viaje, p.destino
), ced AS (
  SELECT x.eid, sum(x.monto) AS cedido,
    jsonb_agg(jsonb_build_object('transporte', x.numero_viaje, 'expediente', ed.numero, 'expediente_id', x.destino, 'monto', round(x.monto, 2)) ORDER BY x.numero_viaje) AS detalle
  FROM ced_tr x
  JOIN public.expedientes ed ON ed.id = x.destino
  GROUP BY x.eid
)
SELECT r.expediente_id, r.numero, r.estado, r.cliente_id,
  r.total_facturado, r.total_costos_reales, r.total_gastos, r.total_costos_usd,
  r.margen_real AS margen_sin_transporte,
  COALESCE(v.neto, 0)::numeric(14,2) AS ingreso_transporte,
  COALESCE(c.cedido, 0)::numeric(14,2) AS ingreso_cedido,
  (r.total_facturado + COALESCE(v.neto, 0) - COALESCE(c.cedido, 0))::numeric(14,2) AS ingreso_total,
  (r.margen_real + COALESCE(v.neto, 0) - COALESCE(c.cedido, 0))::numeric(14,2) AS margen_real,
  CASE WHEN r.total_facturado + COALESCE(v.neto, 0) - COALESCE(c.cedido, 0) > 0
    THEN round((r.margen_real + COALESCE(v.neto, 0) - COALESCE(c.cedido, 0)) / (r.total_facturado + COALESCE(v.neto, 0) - COALESCE(c.cedido, 0)) * 100, 2)
    ELSE NULL END AS margen_pct,
  COALESCE(v.detalle, '[]'::jsonb) AS transportes_via,
  COALESCE(c.detalle, '[]'::jsonb) AS transportes_compartidos
FROM public.v_rentabilidad_expediente r
LEFT JOIN via v ON v.eid = r.expediente_id
LEFT JOIN ced c ON c.eid = r.expediente_id;

GRANT SELECT ON public.v_rentabilidad_expediente_transporte TO authenticated;
GRANT SELECT ON public.v_rentabilidad_expediente_transporte TO service_role;

COMMENT ON VIEW public.v_rentabilidad_expediente_transporte IS 'Rentabilidad del Expediente con el ingreso de sus Transportes en línea aparte. Cada renglón de factura se cuenta una sola vez: se descuenta lo que ya figura como cobro en el mismo Expediente y se cede lo cobrado en otro Expediente al Expediente del Transporte.';