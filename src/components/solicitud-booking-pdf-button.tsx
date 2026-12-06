import { forwardRef, useImperativeHandle } from "react";
import { FileText, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PdfGeneradoDialog, usePdfGeneradoPreview } from "@/components/pdf-generado-preview-button";
import { buildSolicitudBookingPdf, type SolicitudBookingInput } from "@/lib/pdf-solicitud-booking";
import { documentoPdfGenerado } from "@/lib/pdf-generado";

/** Genera y previsualiza con PDF.js la solicitud de booking de una operación logística. */
export type SolicitudBookingPdfButtonHandle = { generar: () => void };

export const SolicitudBookingPdfButton = forwardRef<SolicitudBookingPdfButtonHandle, { datos: () => Promise<SolicitudBookingInput>; showTrigger?: boolean }>(function SolicitudBookingPdfButton({ datos, showTrigger = true }, ref) {
  const estado = usePdfGeneradoPreview();
  const generar = () => void estado.generar(async () => {
    const input = await datos();
    const doc = await buildSolicitudBookingPdf(input);
    const nombre = `SOLICITUD BOOKING ${input.numeroOperacion || "SIN REFERENCIA"}.pdf`;
    return documentoPdfGenerado(doc, nombre, `Solicitud de Booking · ${input.numeroOperacion || "Sin referencia"}`);
  });
  useImperativeHandle(ref, () => ({ generar }));

  return <>
    {showTrigger && <Button variant="outline" size="sm" disabled={estado.generando} onClick={generar}>
      {estado.generando ? <Loader2 className="mr-1 h-4 w-4 animate-spin" /> : <FileText className="mr-1 h-4 w-4" />}
      {estado.generando ? "Generando…" : "Generar Solicitud de Booking (PDF)"}
    </Button>}
    <PdfGeneradoDialog estado={estado} titulo="Solicitud de Booking" onReintentar={generar} />
  </>;
});

export default SolicitudBookingPdfButton;
