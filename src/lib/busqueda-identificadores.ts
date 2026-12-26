/**
 * Búsqueda tolerante para identificadores (contenedor, BL/AWB, NCF, DUA, RNC, placa, números):
 * compara sin espacios, guiones, puntos, barras ni mayúsculas, tanto lo escrito como lo guardado.
 * Los nombres siguen con la comparación normal de texto. Nunca modifica el valor guardado.
 */
type Valor = unknown;

const SEPARADORES_IDENTIFICADOR = /[\s\-\u2010-\u2015._/\\]+/g;
const SEPARADORES_LISTA = /[,;|\n\r]+/;
export const MAXIMO_TERMINOS_BUSQUEDA = 50;

export function normalizarTextoBusqueda(texto: string) {
  return texto.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
}

/** «HLBU 1404-444» → «hlbu1404444». */
export function compactarIdentificador(texto: string) {
  return normalizarTextoBusqueda(texto).replace(SEPARADORES_IDENTIFICADOR, "");
}

export type TerminoBusqueda = { texto: string; compacto: string };
export type BusquedaPreparada = { terminos: TerminoBusqueda[] };

/** Varios códigos pegados con coma, punto y coma o salto de línea se buscan uno por uno. */
export function prepararBusqueda(escrito: string): BusquedaPreparada {
  const vistos = new Set<string>();
  const terminos: TerminoBusqueda[] = [];
  for (const parte of escrito.split(SEPARADORES_LISTA)) {
    const texto = normalizarTextoBusqueda(parte.trim());
    if (!texto || vistos.has(texto)) continue;
    vistos.add(texto);
    terminos.push({ texto, compacto: compactarIdentificador(texto) });
    if (terminos.length >= MAXIMO_TERMINOS_BUSQUEDA) break;
  }
  return { terminos };
}

const comoTextos = (valores: Valor[]) => valores
  .filter((valor): valor is string | number => (typeof valor === "string" && valor.trim().length > 0) || typeof valor === "number")
  .map(String);

export function indiceTexto(valores: Valor[]) {
  return comoTextos(valores).map(normalizarTextoBusqueda).join("\n");
}

/** Cada código queda en su propia línea para que una coincidencia nunca una dos códigos distintos. */
export function indiceIdentificadores(valores: Valor[]) {
  return comoTextos(valores)
    .flatMap(valor => valor.split(SEPARADORES_LISTA))
    .map(compactarIdentificador)
    .filter(Boolean)
    .join("\n");
}

export function coincideBusqueda(busqueda: BusquedaPreparada, texto: string, identificadores: string) {
  if (busqueda.terminos.length === 0) return true;
  return busqueda.terminos.some(termino =>
    texto.includes(termino.texto) || (termino.compacto.length > 0 && identificadores.includes(termino.compacto)));
}

/** Atajo para listados pequeños: nombres en `textos`, códigos en `identificadores`. */
export function coincideFila(busqueda: BusquedaPreparada, fuente: { textos?: Valor[]; identificadores?: Valor[] }) {
  if (busqueda.terminos.length === 0) return true;
  return coincideBusqueda(busqueda, indiceTexto([...(fuente.textos ?? []), ...(fuente.identificadores ?? [])]), indiceIdentificadores(fuente.identificadores ?? []));
}

/**
 * Patrón para el operador `imatch` de la Data API: admite separadores entre cada carácter del código,
 * así la base compara lo guardado sin reescribirlo. Solo letras y dígitos llegan al patrón.
 */
export function patronIdentificador(compacto: string) {
  const caracteres = Array.from(compacto).filter(c => /[\p{L}\p{N}]/u.test(c));
  return caracteres.length < 2 ? "" : caracteres.join("[ ./_-]*");
}

/** Texto pegado con saltos de línea → lista separada por comas (un campo de una línea los perdería). */
export function textoPegadoEnLinea(pegado: string) {
  return pegado.split(/[\r\n]+/).map(parte => parte.trim()).filter(Boolean).join(", ");
}
