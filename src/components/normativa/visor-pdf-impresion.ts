import type { PDFDocumentProxy } from "pdfjs-dist";

/** Imprime todas las páginas desde canvas PDF.js, sin iframe ni plugin de PDF. */
export async function imprimirDocumentoPdf(
  pdf: PDFDocumentProxy,
  onProgreso?: (actual: number, total: number) => void,
): Promise<void> {
  const contenedor = document.createElement("div");
  contenedor.className = "pdf-print-root";
  contenedor.setAttribute("aria-hidden", "true");
  try {
    for (let numero = 1; numero <= pdf.numPages; numero += 1) {
      onProgreso?.(numero, pdf.numPages);
      const pagina = await pdf.getPage(numero);
      const base = pagina.getViewport({ scale: 1 });
      const viewport = pagina.getViewport({ scale: 1.5 });
      const canvas = document.createElement("canvas");
      canvas.className = "pdf-print-page";
      canvas.width = Math.ceil(viewport.width);
      canvas.height = Math.ceil(viewport.height);
      canvas.style.width = `${base.width}pt`;
      canvas.style.height = `${base.height}pt`;
      const contexto = canvas.getContext("2d", { alpha: false });
      if (!contexto) throw new Error("El navegador no pudo preparar la página para imprimir.");
      contexto.fillStyle = "#ffffff";
      contexto.fillRect(0, 0, canvas.width, canvas.height);
      await pagina.render({ canvas, canvasContext: contexto, viewport }).promise;
      contenedor.appendChild(canvas);
      pagina.cleanup();
    }
    document.body.appendChild(contenedor);
    const limpiar = () => {
      window.removeEventListener("afterprint", limpiar);
      contenedor.remove();
    };
    window.addEventListener("afterprint", limpiar, { once: true });
    window.setTimeout(limpiar, 5 * 60_000);
    window.print();
  } catch (error) {
    contenedor.remove();
    throw error;
  }
}
