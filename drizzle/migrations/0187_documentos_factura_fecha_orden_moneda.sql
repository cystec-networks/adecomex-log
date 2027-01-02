ALTER TABLE public.documentos
  ADD COLUMN IF NOT EXISTS fecha_emision date,
  ADD COLUMN IF NOT EXISTS orden_compra text,
  ADD COLUMN IF NOT EXISTS moneda text;

COMMENT ON COLUMN public.documentos.fecha_emision IS 'Fecha de emisión impresa en la factura comercial.';
COMMENT ON COLUMN public.documentos.orden_compra IS 'Orden de compra del cliente impresa en la factura comercial (tal como viene); solo sugiere vincular una Orden.';
COMMENT ON COLUMN public.documentos.moneda IS 'Moneda de la factura comercial (USD, EUR, DOP).';