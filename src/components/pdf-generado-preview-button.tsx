import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { FileText, Info, Loader2, RotateCw } from "lucide-react";
import { Button, type ButtonProps } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { DocumentoGeneradoVistaPrevia } from "@/components/documento-vista-previa";
import {
  copiarBytesPdf,
  mensajeErrorGeneracion,
  type DocumentoPdfGenerado,
} from "@/lib/pdf-generado";
import { programarPrecargaVisorPdf } from "@/components/normativa/visor-pdf";
import { useGeneracionExpedienteGuardada } from "@/components/generacion-expediente-guardada";

export type GenerarDocumentoPdf = () => Promise<DocumentoPdfGenerado>;

export function usePdfGeneradoPreview() {
  useEffect(() => {
    programarPrecargaVisorPdf();
  }, []);
  const [abierto, setAbierto] = useState(false);
  const [generando, setGenerando] = useState(false);
  const [archivo, setArchivo] = useState<DocumentoPdfGenerado | null>(null);
  const [error, setError] = useState<string | null>(null);
  const secuencia = useRef(0);

  const generar = useCallback(async (fn: GenerarDocumentoPdf) => {
    const actual = ++secuencia.current;
    setAbierto(true);
    setGenerando(true);
    setArchivo(null);
    setError(null);
    console.debug("[visor] Generando documento…");
    const inicio = performance.now();
    try {
      const generado = await fn();
      if (!generado.bytes.byteLength) throw new Error("El generador produjo un PDF vacío.");
      if (actual !== secuencia.current) return;
      setArchivo(generado);
      console.debug("[visor] Documento generado", {
        ms: Math.round(performance.now() - inicio),
        bytes: generado.bytes.byteLength,
      });
    } catch (motivo) {
      if (actual !== secuencia.current) return;
      setError(`Generación del documento: ${mensajeErrorGeneracion(motivo)}`);
    } finally {
      if (actual === secuencia.current) setGenerando(false);
    }
  }, []);

  const cerrar = useCallback(() => {
    secuencia.current += 1;
    setAbierto(false);
    setGenerando(false);
    setArchivo(null);
    setError(null);
  }, []);

  return { abierto, generando, archivo, error, generar, cerrar };
}

export function PdfGeneradoDialog({
  estado,
  titulo,
  onReintentar,
}: {
  estado: ReturnType<typeof usePdfGeneradoPreview>;
  titulo: string;
  onReintentar: () => void;
}) {
  const { abierto, generando, archivo, error, cerrar } = estado;
  return (
    <Dialog
      open={abierto}
      onOpenChange={(open) => {
        if (!open) cerrar();
      }}
    >
      <DialogContent
        className="flex h-[90vh] w-[95vw] max-w-5xl flex-col gap-0 p-0"
        aria-describedby={undefined}
      >
        <DialogHeader className="shrink-0 border-b px-5 py-3 pr-10">
          <DialogTitle className="break-words text-[14px]">{archivo?.titulo ?? titulo}</DialogTitle>
        </DialogHeader>
        {archivo?.avisos?.length ? (
          <div
            className="shrink-0 border-b bg-muted/40 px-5 py-2.5 text-[12px] text-muted-foreground"
            role="status"
          >
            <div className="flex items-start gap-2">
              <Info className="mt-0.5 h-4 w-4 shrink-0" />
              <div>
                <p className="font-medium text-foreground">
                  Revisa estos datos antes de usar la portada:
                </p>
                <p>
                  {archivo.avisos.join(" · ")}. Puedes previsualizar y descargar de todos modos.
                </p>
              </div>
            </div>
          </div>
        ) : null}
        <div className="flex min-h-0 min-w-0 flex-1 flex-col bg-muted/30">
          {generando && (
            <div
              className="flex min-h-0 flex-1 items-center justify-center gap-2 px-5 text-center text-[13px] text-muted-foreground"
              role="status"
            >
              <Loader2 className="h-4 w-4 animate-spin" />
              Generando documento…
            </div>
          )}
          {!generando && error && (
            <div
              className="flex min-h-0 flex-1 flex-col items-center justify-center gap-4 px-5 py-6 text-center text-[13px]"
              role="alert"
            >
              <p className="max-w-2xl">{error}</p>
              <Button type="button" variant="outline" size="sm" onClick={onReintentar}>
                <RotateCw className="mr-1 h-4 w-4" />
                Reintentar
              </Button>
            </div>
          )}
          {!generando && !error && archivo && (
            <DocumentoGeneradoVistaPrevia
              key={`${archivo.nombre}-${archivo.bytes.byteLength}`}
              nombre={archivo.nombre}
              titulo={archivo.titulo}
              obtenerBytes={async () => copiarBytesPdf(archivo.bytes)}
              visorInterno
              {...(archivo.expedienteId ? { expedienteId: archivo.expedienteId } : {})}
            />
          )}
        </div>
        <DialogFooter className="shrink-0 border-t px-5 py-2">
          <Button size="sm" onClick={cerrar}>
            Cerrar
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function PdfGeneradoPreviewButton({
  generar,
  etiqueta,
  titulo,
  icon,
  variant = "outline",
  size = "sm",
  className,
  disabled = false,
  title,
  confirmarCambiosExpediente = false,
}: {
  generar: GenerarDocumentoPdf;
  etiqueta: string;
  titulo: string;
  icon?: ReactNode;
  variant?: ButtonProps["variant"];
  size?: ButtonProps["size"];
  className?: string;
  disabled?: boolean;
  title?: string;
  /** Solo para documentos del Expediente que dependen de productos o Valores CIF. */
  confirmarCambiosExpediente?: boolean;
}) {
  const estado = usePdfGeneradoPreview();
  const guardado = useGeneracionExpedienteGuardada();
  const generarRef = useRef(generar);
  generarRef.current = generar;
  const ejecutar = () => {
    const iniciar = () => estado.generar(() => generarRef.current());
    if (confirmarCambiosExpediente) guardado.solicitar(iniciar);
    else void iniciar();
  };
  return (
    <>
      <Button
        type="button"
        variant={variant}
        size={size}
        className={className}
        disabled={disabled || estado.generando || guardado.guardando}
        onClick={ejecutar}
        title={title}
      >
        {estado.generando ? (
          <Loader2 className="mr-1 h-4 w-4 animate-spin" />
        ) : (
          (icon ?? <FileText className="mr-1 h-4 w-4" />)
        )}
        {estado.generando ? "Generando documento…" : etiqueta}
      </Button>
      <PdfGeneradoDialog estado={estado} titulo={titulo} onReintentar={ejecutar} />
      {guardado.confirmacion}
    </>
  );
}
