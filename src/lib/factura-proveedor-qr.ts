/**
 * Lectura del código QR de una factura en el navegador (sin IA ni servidor).
 * Devuelve el contenido de cada QR encontrado; `leerQrFactura` decide cuál es el de la DGII.
 */
const ANCHO_OBJETIVO = 2000;
const MAX_PAGINAS = 3;

let motor: Promise<typeof import("zxing-wasm/reader")> | null = null;
function cargarMotor() {
  motor ??= (async () => {
    const [mod, wasm] = await Promise.all([import("zxing-wasm/reader"), import("zxing-wasm/reader/zxing_reader.wasm?url")]);
    mod.prepareZXingModule({ overrides: { locateFile: (ruta: string, prefijo: string) => (ruta.endsWith(".wasm") ? wasm.default : prefijo + ruta) } });
    return mod;
  })().catch((e) => { motor = null; throw e; });
  return motor;
}

type Motor = typeof import("zxing-wasm/reader");
const OPCIONES = { formats: ["QRCode"], tryHarder: true, tryRotate: true, tryInvert: true, tryDownscale: true, maxNumberOfSymbols: 4 } as const;
const buscar = async (mod: Motor, imagen: ImageData): Promise<string[]> =>
  (await mod.readBarcodes(imagen, { ...OPCIONES, formats: [...OPCIONES.formats] })).map((h) => h.text).filter(Boolean);

/**
 * PDF: cada página se pinta a varias escalas hasta encontrar un QR. Una foto dentro de un PDF se prueba
 * primero a su tamaño real (escala 1), porque reducirla puede borrar un QR pequeño o torcido.
 */
async function qrEnPdf(mod: Motor, file: File): Promise<string[]> {
  const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
  const workerUrl = (await import("pdfjs-dist/legacy/build/pdf.worker.min.mjs?url")).default;
  // Trabajador propio y explícito: otra librería de lectura de PDF de la página deja un sustituto global
  // de otra versión, y sin esto pdf.js lo tomaría y fallaría al abrir el archivo.
  const puerto = new Worker(workerUrl, { type: "module" });
  const trabajador = new pdfjs.PDFWorker({ port: puerto as unknown as null });
  const tarea = pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()), worker: trabajador });
  const pdf = await tarea.promise.catch((e) => { trabajador.destroy(); puerto.terminate(); throw e; });
  const textos: string[] = [];
  try {
    for (let n = 1; n <= Math.min(pdf.numPages, MAX_PAGINAS); n++) {
      const pagina = await pdf.getPage(n);
      const base = pagina.getViewport({ scale: 1 });
      const limitar = (e: number) => Math.min(4, Math.max(0.5, e));
      const escalas = [...new Set([...(base.width >= 1500 ? [1] : []), limitar(ANCHO_OBJETIVO / base.width), limitar(3200 / base.width)].map((e) => Math.round(e * 100) / 100))];
      for (const escala of escalas) {
        const viewport = pagina.getViewport({ scale: escala });
        const canvas = document.createElement("canvas");
        canvas.width = Math.round(viewport.width); canvas.height = Math.round(viewport.height);
        const ctx = canvas.getContext("2d", { willReadFrequently: true });
        if (!ctx) break;
        ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, canvas.width, canvas.height);
        await pagina.render({ canvas, canvasContext: ctx, viewport }).promise;
        const hallados = await buscar(mod, ctx.getImageData(0, 0, canvas.width, canvas.height));
        canvas.width = 0; canvas.height = 0;
        if (hallados.length) { textos.push(...hallados); break; }
      }
    }
  } finally { await tarea.destroy(); trabajador.destroy(); puerto.terminate(); }
  return textos;
}

async function imagenComoDatos(file: File): Promise<ImageData[]> {
  const bitmap = await createImageBitmap(file);
  try {
    const escala = Math.min(1, 3000 / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * escala); canvas.height = Math.round(bitmap.height * escala);
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) return [];
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    return [ctx.getImageData(0, 0, canvas.width, canvas.height)];
  } finally { bitmap.close(); }
}

/** Contenido de los QR del archivo (PDF: primeras páginas; imagen: completa). Nunca lanza: sin QR devuelve []. */
export async function leerQrDeArchivo(file: File): Promise<string[]> {
  try {
    const mod = await cargarMotor();
    if (file.type === "application/pdf" || /\.pdf$/i.test(file.name)) return await qrEnPdf(mod, file);
    const textos: string[] = [];
    for (const imagen of await imagenComoDatos(file)) textos.push(...(await buscar(mod, imagen)));
    return textos;
  } catch (e) {
    console.warn("No se pudo leer el QR de la factura", e);
    return [];
  }
}
