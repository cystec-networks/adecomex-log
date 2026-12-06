import { forwardRef, useImperativeHandle } from "react";
import { FileText, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PdfGeneradoDialog, usePdfGeneradoPreview } from "@/components/pdf-generado-preview-button";
import { buildBlHijoPdf, type BlHijoInput } from "@/lib/pdf-bl-hijo";
import { documentoPdfGenerado } from "@/lib/pdf-generado";

/** Botón + vista previa PDF.js del House Bill of Lading emitido por ADECOMEX. */
export type BlHijoPdfButtonHandle = { generar: () => void };

export const BlHijoPdfButton = forwardRef<BlHijoPdfButtonHandle, { datos: () => Promise<BlHijoInput>; showTrigger?: boolean }>(function BlHijoPdfButton({ datos, showTrigger = true }, ref) {
  const estado = usePdfGeneradoPreview();
  const generar = () => void estado.generar(async () => {
    const input = await datos();
    const doc = await buildBlHijoPdf(input);
    const nombre = `HOUSE BL ${input.numero || "SIN NUMERO"}.pdf`;
    return documentoPdfGenerado(doc, nombre, `House Bill of Lading · ${input.numero || "Sin número"}`);
  });
  useImperativeHandle(ref, () => ({ generar }));

  return <>
    {showTrigger && <Button variant="outline" size="sm" disabled={estado.generando} onClick={generar}>
      {estado.generando ? <Loader2 className="mr-1 h-4 w-4 animate-spin" /> : <FileText className="mr-1 h-4 w-4" />}
      {estado.generando ? "Generando…" : "Generar BL Hijo (PDF)"}
    </Button>}
    <PdfGeneradoDialog estado={estado} titulo="House Bill of Lading" onReintentar={generar} />
  </>;
});

export default BlHijoPdfButton;
