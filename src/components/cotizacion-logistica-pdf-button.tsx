import { forwardRef, useImperativeHandle } from "react";
import { FileText, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PdfGeneradoDialog, usePdfGeneradoPreview } from "@/components/pdf-generado-preview-button";
import {
  buildCotizacionLogisticaPdf,
  type CotizacionLogisticaInput,
} from "@/lib/pdf-cotizacion-logistica";
import { documentoPdfGenerado } from "@/lib/pdf-generado";

/** Genera, previsualiza y descarga la cotización de servicio logístico de una operación. */
export type CotizacionLogisticaPdfButtonHandle = { generar: () => void };

export const CotizacionLogisticaPdfButton = forwardRef<
  CotizacionLogisticaPdfButtonHandle,
  { datos: () => Promise<CotizacionLogisticaInput>; showTrigger?: boolean }
>(function CotizacionLogisticaPdfButton({ datos, showTrigger = true }, ref) {
  const estado = usePdfGeneradoPreview();
  const generar = () =>
    void estado.generar(async () => {
      const input = await datos();
      const doc = await buildCotizacionLogisticaPdf(input);
      const nombre = `COTIZACION LOGISTICA ${input.numeroOperacion || "SIN REFERENCIA"}.pdf`;
      return documentoPdfGenerado(
        doc,
        nombre,
        `Cotización de Servicio Logístico · ${input.numeroOperacion || "Sin referencia"} · ${nombre}`,
      );
    });

  useImperativeHandle(ref, () => ({ generar }));

  return (
    <>
      {showTrigger && (
        <Button variant="outline" size="sm" disabled={estado.generando} onClick={generar}>
          {estado.generando ? (
            <Loader2 className="mr-1 h-4 w-4 animate-spin" />
          ) : (
            <FileText className="mr-1 h-4 w-4" />
          )}
          {estado.generando ? "Generando documento…" : "Generar Cotización (PDF)"}
        </Button>
      )}
      <PdfGeneradoDialog
        estado={estado}
        titulo="Cotización de Servicio Logístico"
        onReintentar={generar}
      />
    </>
  );
});

export default CotizacionLogisticaPdfButton;
