/** Only business fields approved for the expediente list search. */
export type ExpedienteBuscable = {
  numero?: string | null;
  bl_awb?: string | null;
  numero_dua?: string | null;
  numero_vuce?: string | null;
  numero_igra?: string | null;
  descripcion_mercancia?: string | null;
  numeros_contenedores?: string | null;
  clientes?: { nombre?: string | null } | null;
  expediente_endosos?: Array<{ activo?: boolean | null; endosado?: { nombre?: string | null } | null }> | null;
  mercancia_items?: Array<{ detalle_producto?: string | null; deleted_at?: string | null }> | null;
};

export function normalizarBusqueda(texto: string) {
  return texto.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
}

export function camposBuscablesExpediente(e: ExpedienteBuscable): string[] {
  return [e.numero, e.bl_awb, e.clientes?.nombre,
    ...(e.expediente_endosos ?? []).filter(end => end.activo).map(end => end.endosado?.nombre),
    e.numero_dua, e.numero_vuce, e.numero_igra, e.descripcion_mercancia,
    ...(e.mercancia_items ?? []).filter(item => item.deleted_at == null).map(item => item.detalle_producto),
    e.numeros_contenedores,
  ].filter((valor): valor is string => typeof valor === "string" && valor.trim().length > 0);
}

export function indiceBusquedaExpediente(e: ExpedienteBuscable) {
  // A separator prevents matches accidentally spanning two unrelated fields.
  return camposBuscablesExpediente(e).map(normalizarBusqueda).join("\n");
}

export const TAMANO_PAGINA_EXPEDIENTES = 500;

/** Read every RLS-visible page, never return a silently truncated collection. */
export async function leerExpedientesCompletos<T>(
  leerPagina: (desde: number, hasta: number) => PromiseLike<{ data: T[] | null; error: { message: string } | null; count: number | null }>,
) {
  const filas: T[] = [];
  let total: number | null = null;
  for (let desde = 0; ; desde += TAMANO_PAGINA_EXPEDIENTES) {
    const pagina = await leerPagina(desde, desde + TAMANO_PAGINA_EXPEDIENTES - 1);
    if (pagina.error) throw new Error(pagina.error.message);
    if (desde === 0) total = pagina.count;
    const nuevas = pagina.data ?? [];
    filas.push(...nuevas);
    if (total !== null && filas.length >= total) return filas;
    if (nuevas.length < TAMANO_PAGINA_EXPEDIENTES) {
      if (total !== null && filas.length < total) throw new Error("No se pudieron cargar todos los expedientes. Reintenta la búsqueda.");
      return filas;
    }
  }
}

export function compactacionListado(ancho: number, base: number, dga: number, rastreos: number) {
  if (ancho >= base + dga + rastreos + 8) return { ocultarRastreos: false, ocultarDga: false, dosLineas: false };
  if (ancho >= base + dga + 4) return { ocultarRastreos: true, ocultarDga: false, dosLineas: false };
  return { ocultarRastreos: true, ocultarDga: true, dosLineas: ancho < base };
}