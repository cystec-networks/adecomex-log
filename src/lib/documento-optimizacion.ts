import { PDFDocument, PDFDict, PDFName, PDFNumber, PDFRawStream, PDFArray, PDFRef, decodePDFRawStream } from "@cantoo/pdf-lib";
import jpeg from "jpeg-js";
import { decode as decodePng, encode as encodePng } from "fast-png";

export const DPI_DOCUMENTO = 200;
const CALIDAD_JPEG = 92;
const MAX_PIXELES = 16_000_000;
const MAX_BYTES = 20 * 1024 * 1024;
type Motivo = "optimizado" | "firmado" | "sin_ahorro" | "no_admitido" | "fallo" | "lectura";
export type OptimizacionDocumento = { bytes: Uint8Array; original: Uint8Array; motivo: Motivo; ahorro: number };
/** `fotosSinComprimir`: recodifica como JPEG las fotos guardadas sin compresión con pérdida dentro de un PDF de solo imagen. */
export type OpcionesOptimizacion = { fotosSinComprimir?: boolean };
const nombre = (s: string) => PDFName.of(s);

/** Never rewrite even empty signature fields, certification/usage rights or encrypted inputs. */
export async function pdfProtegido(bytes: Uint8Array): Promise<boolean> {
  const raw = new TextDecoder("latin1").decode(bytes);
  if (/\/(?:ByteRange|DocMDP|Sig|Perms|Encrypt)\b/.test(raw)) return true;
  const pdf = await PDFDocument.load(bytes, { updateMetadata: false });
  if (pdf.isEncrypted) return true;
  return pdf.context.enumerateIndirectObjects().some(([, obj]) => obj instanceof PDFDict &&
    (obj.has(nombre("ByteRange")) || obj.get(nombre("FT"))?.toString() === "/Sig" || obj.get(nombre("Type"))?.toString() === "/Sig"));
}

/** Area averaging (not nearest-neighbour): preserves fine strokes and never upscales. */
export function reducirImagen(data: Uint8Array, width: number, height: number, w: number, h: number): Uint8Array {
  const out = new Uint8Array(w * h * 4);
  const sx = width / w, sy = height / h;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const left = x * sx, right = (x + 1) * sx, top = y * sy, bottom = (y + 1) * sy;
    const sums = [0, 0, 0, 0]; let weight = 0;
    for (let iy = Math.floor(top); iy < Math.ceil(bottom); iy++) for (let ix = Math.floor(left); ix < Math.ceil(right); ix++) {
      const a = (Math.min(right, ix + 1) - Math.max(left, ix)) * (Math.min(bottom, iy + 1) - Math.max(top, iy));
      const p = (iy * width + ix) * 4;
      for (let c = 0; c < 4; c++) sums[c] += data[p + c] * a;
      weight += a;
    }
    for (let c = 0; c < 4; c++) out[(y * w + x) * 4 + c] = Math.round(sums[c] / weight);
  }
  return out;
}

export function dimensiones200Dpi(width: number, height: number, anchoPuntos: number, altoPuntos: number) {
  const scale = Math.min(1, anchoPuntos / 72 * DPI_DOCUMENTO / width, altoPuntos / 72 * DPI_DOCUMENTO / height);
  return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) };
}

function jpegSeguro(bytes: Uint8Array) {
  let rgb = false;
  // Only ordinary 8-bit RGB/YCbCr JPEGs. Skip CMYK, ICC and EXIF orientation rather than change colors/rotation.
  for (let i = 2; i + 8 < bytes.length;) {
    if (bytes[i] !== 255) return false;
    const marker = bytes[i + 1];
    if (marker === 0xda) return rgb;
    const len = bytes[i + 2] * 256 + bytes[i + 3];
    if (len < 2) return false;
    if (marker === 0xe1 || marker === 0xe2) return false;
    if ([0xc0, 0xc1, 0xc2].includes(marker)) rgb = bytes[i + 4] === 8 && bytes[i + 9] === 3;
    i += 2 + len;
  }
  return false;
}

async function codificarJpeg(bytes: Uint8Array, w: number, h: number) {
  if (!jpegSeguro(bytes)) return null;
  if (typeof document !== "undefined" && typeof createImageBitmap === "function") {
    const bitmap = await createImageBitmap(new Blob([bytes as BlobPart], { type: "image/jpeg" }));
    try {
      if (w >= bitmap.width || h >= bitmap.height) return null;
      const canvas = document.createElement("canvas"); canvas.width = w; canvas.height = h;
      const ctx = canvas.getContext("2d"); if (!ctx) return null;
      ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = "high";
      ctx.drawImage(bitmap, 0, 0, w, h);
      const before = ctx.getImageData(0,0,w,h).data;
      const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve,"image/jpeg",CALIDAD_JPEG/100));
      if (!blob || blob.size >= bytes.length) return null;
      const check = await createImageBitmap(blob);
      try {
        ctx.drawImage(check,0,0); const after = ctx.getImageData(0,0,w,h).data; let error=0;
        for(let i=0;i<before.length;i+=4) for(let c=0;c<3;c++) error+=(before[i+c]-after[i+c])**2;
        return check.width===w && check.height===h && error/(w*h*3)<=36 ? new Uint8Array(await blob.arrayBuffer()) : null;
      } finally { check.close(); }
    } finally { bitmap.close(); }
  }
  const image = jpeg.decode(bytes, { useTArray: true, maxResolutionInMP: 6, maxMemoryUsageInMB: 96, tolerantDecoding: false });
  if (w >= image.width || h >= image.height) return null;
  const rgba = reducirImagen(image.data, image.width, image.height, w, h);
  const encoded = new Uint8Array(jpeg.encode({ data: rgba, width: w, height: h }, CALIDAD_JPEG).data);
  // Verify the codec roundtrip. Excessive visual deviation automatically rejects the candidate.
  const check = jpeg.decode(encoded, { useTArray: true, maxResolutionInMP: 6, maxMemoryUsageInMB: 96 });
  let error = 0;
  for (let i = 0; i < rgba.length; i += 4) for (let c = 0; c < 3; c++) error += (rgba[i + c] - check.data[i + c]) ** 2;
  if (check.width !== w || check.height !== h || error / (w * h * 3) > 36) return null;
  return encoded.length < bytes.length ? encoded : null;
}

/** Foto RGB de 8 bits guardada con compresión sin pérdida (FlateDecode), sin máscaras ni predictores. */
function fotoSinComprimir(d: PDFDict): boolean {
  if (d.get(nombre("Filter"))?.toString() !== "/FlateDecode") return false;
  if (["SMask", "Mask", "Decode", "DecodeParms", "ImageMask"].some((k) => d.has(nombre(k)))) return false;
  const bits = d.lookup(nombre("BitsPerComponent"));
  if (!(bits instanceof PDFNumber) || bits.asNumber() !== 8) return false;
  const cs = d.lookup(nombre("ColorSpace"));
  if (cs instanceof PDFName) return cs.toString() === "/DeviceRGB";
  if (cs instanceof PDFArray && cs.size() === 2 && cs.lookup(0)?.toString() === "/ICCBased") {
    const perfil = cs.lookup(1);
    const n = perfil instanceof PDFRawStream ? perfil.dict.lookup(nombre("N")) : undefined;
    return n instanceof PDFNumber && n.asNumber() === 3;
  }
  return false;
}

/** RGB crudo → JPEG verificado: el resultado se decodifica y se compara con el original antes de aceptarlo. */
async function rgbAJpeg(rgb: Uint8Array, width: number, height: number, w: number, h: number): Promise<Uint8Array | null> {
  let rgba: Uint8Array = new Uint8Array(width * height * 4);
  for (let i = 0, j = 0; i < width * height; i++, j += 3) {
    rgba[i * 4] = rgb[j] ?? 0; rgba[i * 4 + 1] = rgb[j + 1] ?? 0; rgba[i * 4 + 2] = rgb[j + 2] ?? 0; rgba[i * 4 + 3] = 255;
  }
  if (w !== width || h !== height) rgba = reducirImagen(rgba, width, height, w, h);
  const desviacion = (otro: ArrayLike<number>) => {
    let error = 0;
    for (let i = 0; i < rgba.length; i += 4) for (let c = 0; c < 3; c++) error += ((rgba[i + c] ?? 0) - (otro[i + c] ?? 0)) ** 2;
    return error / (w * h * 3);
  };
  if (typeof document !== "undefined" && typeof createImageBitmap === "function") {
    const canvas = document.createElement("canvas"); canvas.width = w; canvas.height = h;
    const ctx = canvas.getContext("2d", { willReadFrequently: true }); if (!ctx) return null;
    ctx.putImageData(new ImageData(new Uint8ClampedArray(rgba), w, h), 0, 0);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", CALIDAD_JPEG / 100));
    if (!blob) return null;
    const check = await createImageBitmap(blob);
    try {
      if (check.width !== w || check.height !== h) return null;
      ctx.drawImage(check, 0, 0);
      return desviacion(ctx.getImageData(0, 0, w, h).data) <= 36 ? new Uint8Array(await blob.arrayBuffer()) : null;
    } finally { check.close(); }
  }
  const encoded = new Uint8Array(jpeg.encode({ data: rgba, width: w, height: h }, CALIDAD_JPEG).data);
  const check = jpeg.decode(encoded, { useTArray: true, maxResolutionInMP: 20, maxMemoryUsageInMB: 512 });
  return check.width === w && check.height === h && desviacion(check.data) <= 36 ? encoded : null;
}

function colocacionesImagen(text: string, permitirIntencion = false): Map<string, { width: number; height: number }> | null {
  const tokens = text.replace(/%[^\r\n]*/g, "").trim().split(/\s+/);
  let matrix = [1, 0, 0, 1, 0, 0];
  const stack: number[][] = [], args: string[] = [];
  const result = new Map<string, { width: number; height: number }>();
  for (const token of tokens) {
    if (/^-?(?:\d+(?:\.\d*)?|\.\d+)$/.test(token) || /^\/[A-Za-z0-9_-]+$/.test(token)) { args.push(token); continue; }
    if (token === "q" && !args.length) { stack.push([...matrix]); continue; }
    if (token === "Q" && !args.length) { const old = stack.pop(); if (!old) return null; matrix = old; continue; }
    if (token === "cm" && args.length === 6) {
      const [a,b,c,d,e,f] = args.map(Number), [A,B,C,D,E,F] = matrix;
      matrix = [A*a+C*b,B*a+D*b,A*c+C*d,B*c+D*d,A*e+C*f+E,B*e+D*f+F];
      args.length = 0; continue;
    }
    // «/Perceptual ri» (intención de color de los PDF hechos en iPhone/Mac) no cambia la colocación de la imagen.
    if (permitirIntencion && token === "ri" && args.length === 1 && args[0]?.startsWith("/")) { args.length = 0; continue; }
    if (token === "Do" && args.length === 1 && args[0].startsWith("/")) {
      const [a,b,c,d] = matrix;
      if (b !== 0 || c !== 0 || a <= 0 || d <= 0) return null;
      const key = args[0], old = result.get(key);
      result.set(key, { width: Math.max(old?.width ?? 0, a), height: Math.max(old?.height ?? 0, d) });
      args.length = 0; continue;
    }
    return null; // Text, clipping, patterns, inline images and unknown operators: never guess.
  }
  return args.length || stack.length ? null : result;
}

/** Only an unambiguous image-only page is resized. Complex graphics, masks, forms and text stay untouched. */
async function optimizarPdf(bytes: Uint8Array, opciones: OpcionesOptimizacion = {}): Promise<Uint8Array | null> {
  if (await pdfProtegido(bytes)) return null;
  const pdf = await PDFDocument.load(bytes, { updateMetadata: false });
  const plans = new Map<PDFRawStream, { width: number; height: number }>();
  const fotos = new Map<PDFRawStream, { width: number; height: number }>();
  const blocked = new Set<PDFRawStream>();
  const hasForms = pdf.context.enumerateIndirectObjects().some(([,obj]) => obj instanceof PDFRawStream && obj.dict.get(nombre("Subtype"))?.toString() === "/Form");
  for (const page of pdf.getPages()) {
    const resources = page.node.Resources();
    const xobjects = resources?.lookupMaybe(nombre("XObject"), PDFDict);
    if (!xobjects) continue;
    const contents = page.node.Contents();
    const streams = contents instanceof PDFArray ? contents.asArray().map((r) => pdf.context.lookup(r)) : [contents];
    let text = "";
    for (const stream of streams) {
      if (!(stream instanceof PDFRawStream)) { text = "unsupported"; break; }
      text += new TextDecoder("latin1").decode(decodePDFRawStream(stream).decode()) + "\n";
    }
    const placements = colocacionesImagen(text, opciones.fotosSinComprimir === true);
    for (const [key, ref] of xobjects.entries()) {
      const image = pdf.context.lookup(ref);
      if (!(image instanceof PDFRawStream) || image.dict.get(nombre("Subtype"))?.toString() !== "/Image") continue;
      const placement = placements?.get(key.toString());
      if (!placement || hasForms) { blocked.add(image); continue; }
      const d = image.dict;
      if (opciones.fotosSinComprimir && fotoSinComprimir(d)) {
        const fw = d.lookup(nombre("Width"), PDFNumber).asNumber(), fh = d.lookup(nombre("Height"), PDFNumber).asNumber();
        if (fw * fh <= MAX_PIXELES) {
          const denso = fw * 72 / placement.width > 220 && fh * 72 / placement.height > 220;
          const destino = denso ? dimensiones200Dpi(fw, fh, placement.width, placement.height) : { width: fw, height: fh };
          const previo = fotos.get(image);
          fotos.set(image, { width: Math.max(previo?.width ?? 0, destino.width), height: Math.max(previo?.height ?? 0, destino.height) });
        }
        continue;
      }
      if (d.get(nombre("Filter"))?.toString() !== "/DCTDecode" || d.get(nombre("ColorSpace"))?.toString() !== "/DeviceRGB" || ["SMask", "Mask", "Decode", "DecodeParms", "ImageMask"].some((k) => d.has(nombre(k)))) continue;
      const w = d.lookup(nombre("Width"), PDFNumber).asNumber(), h = d.lookup(nombre("Height"), PDFNumber).asNumber();
      if (w * h > MAX_PIXELES || w * 72 / placement.width <= 220 || h * 72 / placement.height <= 220) continue;
      const target = dimensiones200Dpi(w, h, placement.width, placement.height);
      const old = plans.get(image);
      plans.set(image, { width: Math.max(old?.width ?? 0, target.width), height: Math.max(old?.height ?? 0, target.height) });
    }
  }
  for (const [image, target] of plans) {
    if (blocked.has(image)) continue;
    let optimized: Uint8Array | null = null;
    try { optimized = await codificarJpeg(image.contents, target.width, target.height); }
    catch { continue; } // Codec/memory limitation leaves the image intact; lossless optimization may still help.
    if (!optimized) continue;
    image.updateContents(optimized);
    image.dict.set(nombre("Width"), PDFNumber.of(target.width));
    image.dict.set(nombre("Height"), PDFNumber.of(target.height));
  }
  for (const [image, target] of fotos) {
    if (blocked.has(image)) continue;
    try {
      const w = image.dict.lookup(nombre("Width"), PDFNumber).asNumber(), h = image.dict.lookup(nombre("Height"), PDFNumber).asNumber();
      const rgb = decodePDFRawStream(image).decode();
      if (rgb.length !== w * h * 3) continue;
      const jpg = await rgbAJpeg(rgb, w, h, target.width, target.height);
      if (!jpg || jpg.length >= image.contents.length) continue;
      image.updateContents(jpg);
      image.dict.set(nombre("Filter"), nombre("DCTDecode"));
      image.dict.set(nombre("Width"), PDFNumber.of(target.width));
      image.dict.set(nombre("Height"), PDFNumber.of(target.height));
    } catch { continue; } // Any decoding/codec doubt leaves the photo exactly as it arrived.
  }
  // No page copying/rasterization: bookmarks, links, text, annotations and page geometry are retained.
  const info = pdf.context.trailerInfo.Info;
  if (info instanceof PDFRef) pdf.context.delete(info);
  pdf.context.trailerInfo.Info = undefined;
  // PDF/A output intents and embedded provenance metadata are not considered disposable.
  if (!pdf.catalog.has(nombre("OutputIntents"))) {
    const metadata = pdf.catalog.get(nombre("Metadata"));
    if (metadata instanceof PDFRef) pdf.context.delete(metadata);
    pdf.catalog.delete(nombre("Metadata"));
  }
  const out = await pdf.save({ useObjectStreams: true, addDefaultPage: false });
  if (out.length >= bytes.length) return bytes;
  const check = await PDFDocument.load(out, { updateMetadata: false });
  if (check.getPageCount() !== pdf.getPageCount()) throw new Error("Páginas distintas");
  const original = await textoPorPagina(bytes.slice()), candidate = await textoPorPagina(out.slice());
  if (JSON.stringify(original) !== JSON.stringify(candidate)) throw new Error("Texto distinto");
  return out;
}

/**
 * Texto por página para comprobar que optimizar no perdió nada. En el navegador se usa el PDF.js único
 * de la aplicación; `unpdf` (que trae otra copia de PDF.js) queda solo en el servidor: la condición es
 * una constante de compilación y Vite elimina esa rama del paquete del navegador.
 */
async function textoPorPagina(bytes: Uint8Array): Promise<string[]> {
  if (import.meta.env.SSR !== false) {
    const { extractText, getDocumentProxy } = await import("unpdf");
    const doc = await getDocumentProxy(bytes);
    try { return (await extractText(doc, { mergePages: false })).text; } finally { await doc.cleanup(); }
  }
  return (await import("./pdfjs-navegador")).textoPorPaginaPdf(bytes);
}

/** Returns original bytes on any uncertainty, failure, lost text, signatures or absent savings. */
export async function optimizarDocumento(bytes: Uint8Array, mime: string, opciones: OpcionesOptimizacion = {}): Promise<OptimizacionDocumento> {
  const base = (motivo: Motivo): OptimizacionDocumento => ({ bytes, original: bytes, motivo, ahorro: 0 });
  if (!bytes.length || bytes.length > MAX_BYTES) return base("no_admitido");
  try {
    let candidate: Uint8Array | null = null;
    if (mime === "application/pdf") {
      if (await pdfProtegido(bytes)) return base("firmado");
      candidate = await optimizarPdf(bytes, opciones);
    } else if (mime === "image/png") {
      const png = decodePng(bytes);
      if (png.width * png.height > MAX_PIXELES || png.iccEmbeddedProfile || png.palette || png.transparency || png.depth !== 8) return base("no_admitido");
      // Lossless PNG re-encoding removes text metadata; do not guess physical DPI or discard transparency.
      candidate = encodePng({ width: png.width, height: png.height, channels: png.channels, depth: png.depth, data: png.data });
    } else if (mime === "image/jpeg") {
      // JFIF declares physical density; without it we never guess an image's physical paper size.
      if (!jpegSeguro(bytes) || new TextDecoder().decode(bytes.subarray(6, 11)) !== "JFIF\0") return base("no_admitido");
      const unit = bytes[13], factor = unit === 1 ? 1 : unit === 2 ? 2.54 : 0;
      const dx = (bytes[14] * 256 + bytes[15]) * factor, dy = (bytes[16] * 256 + bytes[17]) * factor;
      if (dx <= 220 || dy <= 220) return base("sin_ahorro");
      const img = jpeg.decode(bytes, { useTArray: true, maxResolutionInMP: 6, maxMemoryUsageInMB: 96 });
      candidate = await codificarJpeg(bytes, Math.round(img.width * DPI_DOCUMENTO / dx), Math.round(img.height * DPI_DOCUMENTO / dy));
    } else return base("no_admitido");
    if (!candidate || candidate.length >= bytes.length) return base("sin_ahorro");
    return { bytes: candidate, original: bytes, motivo: "optimizado", ahorro: bytes.length - candidate.length };
  } catch { return base("fallo"); }
}

/** File name/MIME and the source hash remain stable; every caller reads the same bytes it stores. */
export async function optimizarArchivo(file: File, opciones: OpcionesOptimizacion = {}): Promise<File> {
  const mime = file.type || (/\.pdf$/i.test(file.name) ? "application/pdf" : /\.png$/i.test(file.name) ? "image/png" : /\.jpe?g$/i.test(file.name) ? "image/jpeg" : "");
  const result = await optimizarDocumento(new Uint8Array(await file.arrayBuffer()), mime, opciones);
  return result.ahorro ? new File([result.bytes as BlobPart], file.name, { type: mime, lastModified: file.lastModified }) : file;
}