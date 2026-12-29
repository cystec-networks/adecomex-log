ALTER TABLE public.documentos
  ADD COLUMN IF NOT EXISTS referencia text,
  ADD COLUMN IF NOT EXISTS emitido_por text,
  ADD COLUMN IF NOT EXISTS orden_id uuid REFERENCES public.ordenes(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS documentos_orden_id_idx ON public.documentos (orden_id) WHERE orden_id IS NOT NULL;

COMMENT ON COLUMN public.documentos.referencia IS 'Número o referencia del documento (N.º de factura en las facturas comerciales); se emite como RequiredDocumentNo en el XML de la DGA.';
COMMENT ON COLUMN public.documentos.emitido_por IS 'Emisor del documento (suplidor de la factura comercial); se emite como BizDocIssuerName en el XML de la DGA.';
COMMENT ON COLUMN public.documentos.orden_id IS 'Orden de Compras a la que corresponde el documento (opcional, informativo).';