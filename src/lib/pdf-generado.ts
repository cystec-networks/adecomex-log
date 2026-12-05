export function mensajeErrorGeneracion(motivo: unknown): string {
  if (motivo instanceof Error) return motivo.message;
  if (
    motivo &&
    typeof motivo === "object" &&
    "message" in motivo &&
    typeof motivo.message === "string"
  )
    return motivo.message;
  return "error desconocido";
}

export type DocumentoPdfGenerado = {
  bytes: Uint8Array;
  nombre: string;
  titulo: string;
  avisos?: string[];
  expedienteId?: string;
};

type PdfConSalida = { output: (tipo: "arraybuffer") => ArrayBuffer };

/** Captura una sola vez el archivo que se mostrará, abrirá y descargará. */
export function documentoPdfGenerado(
  doc: PdfConSalida,
  nombre: string,
  titulo: string,
  opciones: { avisos?: string[]; expedienteId?: string } = {},
): DocumentoPdfGenerado {
  return {
    bytes: new Uint8Array(doc.output("arraybuffer")),
    nombre,
    titulo,
    ...(opciones.avisos?.length ? { avisos: opciones.avisos } : {}),
    ...(opciones.expedienteId ? { expedienteId: opciones.expedienteId } : {}),
  };
}

/** PDF.js transfiere los bytes a su worker; cada consumidor recibe una copia. */
export function copiarBytesPdf(bytes: Uint8Array): Uint8Array {
  const copia = new Uint8Array(bytes.byteLength);
  copia.set(bytes);
  return copia;
}
