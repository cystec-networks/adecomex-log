import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from "react";
import { pdfjs, prepararPdfjs, recursosPdfjs } from "@/lib/pdfjs-navegador";
import type { PDFDocumentProxy } from "pdfjs-dist";
import { pedirArchivoVistaPrevia, mensajeErrorPdf, type FaseVisorPdf } from "@/lib/documento-vista-previa";
import type { MotorPdfApi } from "./visor-pdf-motor";
import { dimensionesLienzoPdf } from "@/lib/pdf-render-nitido";
import { imprimirDocumentoPdf } from "./visor-pdf-impresion";

export type MotorPdfSimpleProps = {
  obtenerUrl: (renovar: boolean) => Promise<string>;
  obtenerBytes?: () => Promise<Uint8Array>;
  onZoom?: (escala: number | "ancho") => void;
  onPaginas: (total: number) => void;
  onPagina: (n: number) => void;
  onError: (mensaje: string) => void;
  onListo: () => void;
  onFase?: (fase: FaseVisorPdf) => void;
};

/** Respaldo PDF.js sin PDFViewer: una página canvas por vez y navegación propia. */
export const MotorPdfSimple = forwardRef<MotorPdfApi, MotorPdfSimpleProps>(function MotorPdfSimple(props, ref) {
  const contenedor = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const pdf = useRef<PDFDocumentProxy | null>(null);
  const renderizar = useRef<((pagina: number) => Promise<void>) | null>(null);
  const escala = useRef<number | "ancho">("ancho");
  const actual = useRef(1);
  const cb = useRef(props);
  cb.current = props;
  const [cargando, setCargando] = useState(true);

  useImperativeHandle(ref, () => ({
    irAPagina: (n) => { void renderizar.current?.(n); },
    buscar: () => cb.current.onError("La búsqueda no está disponible en el modo simplificado. Reintenta con el visor completo."),
    limpiarBusqueda: () => undefined,
    establecerZoom: (n) => { escala.current = Math.min(4, Math.max(0.4, n)); void renderizar.current?.(actual.current); },
    zoom: (accion) => {
      if (accion === "ancho") escala.current = "ancho";
      else escala.current = Math.min(4, Math.max(0.4, (typeof escala.current === "number" ? escala.current : 1) * (accion === "mas" ? 1.2 : 1 / 1.2)));
      void renderizar.current?.(actual.current);
    },
    imprimir: async (progreso) => {
      if (!pdf.current) throw new Error("El documento todavía no está listo para imprimir.");
      await imprimirDocumentoPdf(pdf.current, progreso);
    },
  }), []);

  useEffect(() => {
    let cancelado = false;
    let secuencia = 0;
    let tarea: ReturnType<typeof pdfjs.getDocument> | null = null;
    const abortar = new AbortController();
    (async () => {
      try {
        const bytes = cb.current.obtenerBytes
          ? await cb.current.obtenerBytes()
          : new Uint8Array(await (await pedirArchivoVistaPrevia(cb.current.obtenerUrl, { signal: abortar.signal })).arrayBuffer());
        if (cancelado) return;
        prepararPdfjs();
        const comun = recursosPdfjs();
        cb.current.onFase?.("lectura");
        tarea = pdfjs.getDocument({ ...comun, data: bytes });
        const documento = await tarea.promise;
        if (cancelado) { void documento.destroy(); return; }
        pdf.current = documento;
        cb.current.onPaginas(documento.numPages);
        cb.current.onFase?.("pintado");
        renderizar.current = async (numero) => {
          const documentoActual = pdf.current;
          if (!documentoActual) return;
          const destino = Math.min(documentoActual.numPages, Math.max(1, Math.round(numero)));
          const miSecuencia = ++secuencia;
          try {
            const pagina = await documentoActual.getPage(destino);
            const base = pagina.getViewport({ scale: 1 });
            const anchoDisponible = Math.max(280, (contenedor.current?.clientWidth ?? 800) - 32);
            const factor = escala.current === "ancho" ? anchoDisponible / base.width : escala.current * 96 / 72;
            const viewport = pagina.getViewport({ scale: factor });
            const lienzo = canvas.current;
            const contexto = lienzo?.getContext("2d", { alpha: false });
            if (!lienzo || !contexto) throw new Error("No se pudo preparar el área de dibujo de la página.");
            const dibujo = dimensionesLienzoPdf(viewport.width, viewport.height, window.devicePixelRatio);
            lienzo.width = dibujo.ancho;
            lienzo.height = dibujo.alto;
            lienzo.style.width = `${Math.ceil(viewport.width)}px`;
            lienzo.style.height = `${Math.ceil(viewport.height)}px`;
            contexto.fillStyle = "#ffffff";
            contexto.fillRect(0, 0, lienzo.width, lienzo.height);
            await pagina.render({ canvas: lienzo, canvasContext: contexto, viewport, transform: [dibujo.densidad, 0, 0, dibujo.densidad, 0, 0] }).promise;
            if (cancelado || miSecuencia !== secuencia) return;
            actual.current = destino;
            cb.current.onZoom?.(escala.current);
            cb.current.onPagina(destino);
            setCargando(false);
            cb.current.onListo();
            pagina.cleanup();
          } catch (error) {
            if (!cancelado && miSecuencia === secuencia) cb.current.onError(mensajeErrorPdf(error));
          }
        };
        await renderizar.current(1);
      } catch (error) {
        if (!cancelado) {
          setCargando(false);
          cb.current.onError(mensajeErrorPdf(error));
        }
      }
    })();
    return () => {
      cancelado = true;
      abortar.abort();
      renderizar.current = null;
      void tarea?.destroy();
      pdf.current = null;
    };
  }, []);

  return <div ref={contenedor} className="relative h-full w-full overflow-auto bg-muted/40 p-4 text-center" aria-label="Página del documento en modo simplificado">
    <canvas ref={canvas} className="mx-auto max-w-none bg-white shadow-sm" />
    {cargando && <div className="pointer-events-none absolute inset-0 flex items-center justify-center text-[13px] text-muted-foreground">Mostrando…</div>}
  </div>;
});

export default MotorPdfSimple;
