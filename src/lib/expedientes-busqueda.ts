import { ESTADO_LABEL } from "./estados-expediente";

type Texto = string | null | undefined;
type Importe = number | string | null | undefined;
/**
 * Every business value the previous serialized-row search could match, read from explicit fields.
 * Left out on purpose: ids, column names, created/updated stamps, milestone codes, deleted products and inactive endorsements.
 */
export type ExpedienteBuscable = {
  numero?: Texto; bl_awb?: Texto; factura_comercial?: Texto;
  numero_dua?: Texto; numero_vuce?: Texto; numero_igra?: Texto; numero_certificado_origen?: Texto; liq_siga_numero?: Texto;
  descripcion_mercancia?: Texto; numeros_contenedores?: Texto; observaciones?: Texto;
  estado?: Texto; tipo_operacion?: Texto; tipo_carga?: Texto; regimen_aduanero?: Texto;
  medio_transporte?: Texto; naviera?: Texto; suplidor?: Texto; incoterm?: Texto;
  pais_origen?: Texto; pais_procedencia?: Texto; puerto_salida?: Texto; puerto_arribo?: Texto; puerto_arribo_codigo?: Texto;
  fecha_compromiso?: Texto; fecha_llegada_real?: Texto; fecha_presentacion_real?: Texto; liq_siga_termino_at?: Texto; liq_siga_fecha_pago?: Texto;
  total_fob?: Importe; total_cif?: Importe;
  clientes?: { nombre?: Texto; telefono?: Texto; email?: Texto } | null;
  solicitudes?: { tipo_operacion?: Texto } | Array<{ tipo_operacion?: Texto }> | null;
  expediente_endosos?: Array<{ activo?: boolean | null; endosado?: { nombre?: Texto } | null }> | null;
  expediente_hitos?: Array<{ fecha_programada?: Texto; fecha_cumplimiento?: Texto }> | null;
  mercancia_items?: Array<{ detalle_producto?: Texto; deleted_at?: Texto }> | null;
};

export function normalizarBusqueda(texto: string) {
  return texto.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
}

/** Calendar part only, as stored (year-month-day), so a time stamp never adds noise. */
const dia = (valor: Texto) => typeof valor === "string" ? valor.slice(0, 10) : null;
const importe = (valor: Importe) => valor == null || valor === "" ? null : String(valor);

export function camposBuscablesExpediente(e: ExpedienteBuscable): string[] {
  const solicitudes = Array.isArray(e.solicitudes) ? e.solicitudes : e.solicitudes ? [e.solicitudes] : [];
  return [e.numero, e.bl_awb, e.clientes?.nombre,
    ...(e.expediente_endosos ?? []).filter(end => end.activo).map(end => end.endosado?.nombre),
    e.numero_dua, e.numero_vuce, e.numero_igra, e.descripcion_mercancia,
    ...(e.mercancia_items ?? []).filter(item => item.deleted_at == null).map(item => item.detalle_producto),
    e.numeros_contenedores,
    // Fields the previous list also matched.
    e.estado, e.estado ? ESTADO_LABEL[e.estado] : null,
    e.naviera, e.clientes?.email, e.clientes?.telefono,
    e.factura_comercial, e.numero_certificado_origen, e.liq_siga_numero, e.suplidor,
    e.tipo_operacion, ...solicitudes.map(sol => sol.tipo_operacion), e.tipo_carga, e.regimen_aduanero, e.medio_transporte, e.incoterm,
    e.pais_origen, e.pais_procedencia, e.puerto_salida, e.puerto_arribo, e.puerto_arribo_codigo,
    e.observaciones,
    dia(e.fecha_compromiso), dia(e.fecha_llegada_real), dia(e.fecha_presentacion_real), dia(e.liq_siga_termino_at), dia(e.liq_siga_fecha_pago),
    ...(e.expediente_hitos ?? []).flatMap(hito => [dia(hito.fecha_programada), dia(hito.fecha_cumplimiento)]),
    importe(e.total_fob), importe(e.total_cif),
  ].filter((valor): valor is string => typeof valor === "string" && valor.trim().length > 0);
}

/** Códigos que se comparan sin espacios, guiones, puntos ni barras (ver `busqueda-identificadores`). */
export function identificadoresExpediente(e: ExpedienteBuscable & { bl_hijo?: Texto; clientes?: { rnc?: Texto } | null }): Texto[] {
  return [e.numero, e.bl_awb, e.bl_hijo, e.numero_dua, e.numero_vuce, e.numero_igra, e.numeros_contenedores,
    e.factura_comercial, e.numero_certificado_origen, e.liq_siga_numero, e.clientes?.rnc];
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