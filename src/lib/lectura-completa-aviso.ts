import { toast } from "@/lib/avisos";
import { ErrorLecturaIncompleta, tablaPosiblementeTruncada } from "./lectura-completa";

/** Error visible cuando una página de una lectura completa falla (se registra en la caché de consultas). */
export function avisarLecturaIncompleta(error: unknown): void {
  if (error instanceof ErrorLecturaIncompleta) toast.error(error.message, { id: `lectura-incompleta:${error.origen}` });
}

/** Aviso claro si una lista sin páginas llega cortada por el máximo de filas de la API. */
export function avisarSiListaTruncada(url: string, metodo: string, respuesta: Response): void {
  try {
    const tabla = tablaPosiblementeTruncada(url, metodo, respuesta.headers.get("content-range"));
    if (!tabla) return;
    console.error(`[lectura] lista posiblemente incompleta: ${tabla} devolvió el máximo de filas sin páginas`);
    toast.error("Esta lista puede estar incompleta: hay más registros de los que se pudieron leer de una vez. Avisa al administrador.", { id: `lista-truncada:${tabla}`, duration: 15_000 });
  } catch { /* nunca interferir con la petición */ }
}
