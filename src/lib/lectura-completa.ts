// Lectura completa por páginas: la API de datos devuelve como máximo 1.000 filas por respuesta, así que
// una lista leída de una sola vez se corta en silencio al crecer. Todo lo que lee una tabla entera pasa por aquí.

export const TAMANO_PAGINA_LECTURA = 1000;

/** Una página no se pudo leer: la pantalla debe mostrar el error, nunca un total parcial. */
export class ErrorLecturaIncompleta extends Error {
  constructor(public origen: string) {
    super(`No se pudieron leer todos los datos de ${origen}. Intenta de nuevo.`);
    this.name = "ErrorLecturaIncompleta";
  }
}

type Pagina<T> = PromiseLike<{ data: T[] | null; error: unknown }>;

/**
 * Lee todas las filas de una consulta, página a página y sin tope. La consulta debe llevar un orden
 * estable (terminar en `.order("id")` o una columna única) y `.range(desde, hasta)`.
 */
export async function leerTodasLasFilas<T>(pagina: (desde: number, hasta: number) => Pagina<T>, origen = "la lista"): Promise<T[]> {
  const filas: T[] = [];
  for (let desde = 0; ; desde += TAMANO_PAGINA_LECTURA) {
    const { data, error } = await pagina(desde, desde + TAMANO_PAGINA_LECTURA - 1);
    if (error) throw new ErrorLecturaIncompleta(origen);
    filas.push(...(data ?? []));
    if ((data?.length ?? 0) < TAMANO_PAGINA_LECTURA) return filas;
  }
}

/**
 * Red de seguridad: una respuesta de lista que llega con exactamente el máximo de filas y sin tope
 * pedido por la pantalla está, casi seguro, cortada. Devuelve la tabla afectada o null.
 */
export function tablaPosiblementeTruncada(url: string, metodo: string, contentRange: string | null): string | null {
  if (metodo.toUpperCase() !== "GET" || !contentRange) return null;
  const m = /\/rest\/v1\/([a-z0-9_]+)(?:\?(.*))?$/i.exec(url);
  if (!m || !m[1]) return null;
  const params = new URLSearchParams(m[2] ?? "");
  if (params.has("limit") || params.has("offset")) return null;
  return new RegExp(`^0-${TAMANO_PAGINA_LECTURA - 1}/`).test(contentRange) ? m[1] : null;
}

type ConsultaPaginable<R> = { order(columna: string): { range(desde: number, hasta: number): Pagina<R> } };

/**
 * Igual que `leerTodasLasFilas`, para envolver una consulta ya escrita sin cambiar cómo se usa su
 * resultado: añade el orden estable y las páginas, y devuelve `{ data, error: null }` con todas las filas.
 * Si una página falla lanza `ErrorLecturaIncompleta` (visible en pantalla), nunca devuelve una parte.
 */
export async function leerPaginado<R>(consulta: () => ConsultaPaginable<R>, origen: string, ordenEstable = "id"): Promise<{ data: R[]; error: null }> {
  return { data: await leerTodasLasFilas<R>((desde, hasta) => consulta().order(ordenEstable).range(desde, hasta), origen), error: null };
}
