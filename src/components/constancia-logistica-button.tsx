import { forwardRef, useImperativeHandle } from "react";
import { FileText, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PdfGeneradoDialog, usePdfGeneradoPreview } from "@/components/pdf-generado-preview-button";
import { buildConstanciaLogisticaPdf, type ConstanciaInput } from "@/lib/pdf-constancia-logistica";
import { documentoPdfGenerado } from "@/lib/pdf-generado";

/** Botón + vista previa PDF.js de la Constancia de Inicio de Gestión Logística. */
export type ConstanciaLogisticaButtonHandle = { generar: () => void };

export const ConstanciaLogisticaButton = forwardRef<ConstanciaLogisticaButtonHandle, { datos: () => ConstanciaInput; showTrigger?: boolean }>(function ConstanciaLogisticaButton({ datos, showTrigger = true }, ref) {
  const estado = usePdfGeneradoPreview();
  const generar = () => void estado.generar(async () => {
    const input = datos();
    const doc = await buildConstanciaLogisticaPdf(input);
    const nombre = `CONSTANCIA DE GESTION LOGISTICA ${input.numero}.pdf`;
    return documentoPdfGenerado(doc, nombre, `Constancia de Inicio de Gestión Logística · ${input.numero}`);
  });
  useImperativeHandle(ref, () => ({ generar }));

  return <>
    {showTrigger && <Button variant="outline" size="sm" disabled={estado.generando} onClick={generar}>
      {estado.generando ? <Loader2 className="mr-1 h-4 w-4 animate-spin" /> : <FileText className="mr-1 h-4 w-4" />}
      {estado.generando ? "Generando…" : "Generar Constancia (PDF)"}
    </Button>}
    <PdfGeneradoDialog estado={estado} titulo="Constancia de Inicio de Gestión Logística" onReintentar={generar} />
  </>;
});

export default ConstanciaLogisticaButton;
