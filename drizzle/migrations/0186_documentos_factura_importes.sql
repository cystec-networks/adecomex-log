ALTER TABLE public.documentos
  ADD COLUMN IF NOT EXISTS incoterm text,
  ADD COLUMN IF NOT EXISTS valor_fob numeric,
  ADD COLUMN IF NOT EXISTS valor_flete numeric,
  ADD COLUMN IF NOT EXISTS valor_seguro numeric,
  ADD COLUMN IF NOT EXISTS valor_total numeric;

COMMENT ON COLUMN public.documentos.incoterm IS 'Incoterm impreso en la factura comercial (informativo, para el Cuadre).';
COMMENT ON COLUMN public.documentos.valor_fob IS 'Valor FOB de la factura comercial (US$), leído o escrito a mano; solo para el Cuadre, no alimenta Valores CIF.';
COMMENT ON COLUMN public.documentos.valor_flete IS 'Flete de la factura comercial (US$); solo para el Cuadre.';
COMMENT ON COLUMN public.documentos.valor_seguro IS 'Seguro de la factura comercial (US$); solo para el Cuadre.';
COMMENT ON COLUMN public.documentos.valor_total IS 'Total de la factura comercial según su Incoterm (US$); solo para el Cuadre.';