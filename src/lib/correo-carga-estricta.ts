/**
 * Carga estricta de documentos por correo (ajuste de Administración, apagado por defecto).
 * Encendido: al confirmar un correo nuevo no entran en «Otros» ni el PDF original ya separado ni las
 * piezas de un documento unido; siguen guardados en la carpeta del correo y se consultan con «Ver partes».
 * Apagado: comportamiento anterior, sin diferencias. El plan lo usan la confirmación y la simulación.
 */
import { agruparAdjuntosCorreo, type AdjuntoCorreoBase } from "./correo-adjuntos-union";

export const CARGA_ESTRICTA_CORREO_KEY = "correo_carga_estricta";
export const CARGA_ESTRICTA_CORREO_DESCRIPCION = "Carga estricta de documentos por correo: sin copias de respaldo en «Otros» al confirmar correos nuevos.";

/** Solo el valor exacto «true» enciende la regla; cualquier otro (o un error de lectura) deja el comportamiento actual. */
export const cargaEstrictaActiva = (valor: unknown) => String(valor ?? "").trim() === "true";

export type AdjuntoCarga = AdjuntoCorreoBase & { respaldo?: string | null; procesando?: boolean | null };

/** PDF original que ya se separó en partes (lo marca la separación en segundo plano). */
export const esOriginalSeparado = (a: AdjuntoCarga) => !!String(a.respaldo ?? "").trim();
/** PDF original cuya separación sigue en curso al confirmar. */
export const esOriginalEnProceso = (a: AdjuntoCarga) => a.procesando === true;

/** Adjuntos que se convierten en documentos del Expediente al confirmar. */
export function adjuntosACargar<T extends AdjuntoCarga>(adjuntos: T[], estricta: boolean): T[] {
  return estricta ? adjuntos.filter((a) => !esOriginalSeparado(a) && !esOriginalEnProceso(a)) : adjuntos;
}

export type ClaseDocumentoPlan = "unido" | "simple" | "no_reconocido" | "respaldo_pieza" | "respaldo_original";
export type DocumentoPlan = { tipo: string; clase: ClaseDocumentoPlan; nombres: string[] };

const esOtro = (tipo: string | null | undefined) => !tipo || tipo === "Otro" || tipo.startsWith("Otros");

/** Documentos que crea la confirmación, en el mismo orden y con las mismas reglas que el guardado real. */
export function planCargaCorreo(adjuntos: AdjuntoCarga[], estricta: boolean): DocumentoPlan[] {
  const plan: DocumentoPlan[] = [];
  for (const grupo of agruparAdjuntosCorreo(adjuntosACargar(adjuntos, estricta))) {
    const a = grupo[0];
    if (!a) continue;
    if (grupo.length > 1) {
      plan.push({ tipo: a.tipo, clase: "unido", nombres: grupo.map((x) => x.nombre) });
      if (!estricta) for (const x of grupo) plan.push({ tipo: "Otro", clase: "respaldo_pieza", nombres: [x.nombre] });
      continue;
    }
    if (esOriginalSeparado(a) || esOriginalEnProceso(a)) plan.push({ tipo: "Otro", clase: "respaldo_original", nombres: [a.nombre] });
    else if (esOtro(a.tipo)) plan.push({ tipo: "Otro", clase: "no_reconocido", nombres: [a.nombre] });
    else plan.push({ tipo: a.tipo, clase: "simple", nombres: [a.nombre] });
  }
  return plan;
}

/** Documento creado al unir varios adjuntos de un correo (lo indica su observación de origen). */
export const esDocumentoUnidoCorreo = (observaciones: string | null | undefined) => /^Adjuntos de correo unidos \(\d+\)/.test(String(observaciones ?? ""));

const sinExtension = (n: string) => n.replace(/\.[a-z0-9]{2,5}$/i, "");

/** Piezas que forman un documento unido y el PDF original del que salieron; todo sigue en la carpeta del correo. */
export function partesDocumentoUnido<T extends AdjuntoCarga>(adjuntos: T[], tipo: string): { piezas: T[]; originales: T[] } {
  const piezas = adjuntos.filter((a) => a.tipo === tipo && !a.firmado && !esOriginalSeparado(a) && !esOriginalEnProceso(a));
  const originales = adjuntos.filter((a) => (esOriginalSeparado(a) || esOriginalEnProceso(a))
    && piezas.some((p) => p.nombre.startsWith(`${sinExtension(a.nombre)} · `)));
  return { piezas, originales };
}

/** Respaldo en «Otros» de un correo (pieza de un documento unido o PDF original ya separado): su archivo es el mismo del correo de origen. */
export type RespaldoCorreo = { codigos: string[]; nombre: string | null };
export function respaldoDeCorreo(observaciones: string | null | undefined): RespaldoCorreo | null {
  const m = /^Original — ya incluido en ([\s\S]+)$/.exec(String(observaciones ?? "").trim());
  if (!m) return null;
  const [destino = "", ...resto] = (m[1] ?? "").split(" · ");
  const codigos = destino.split(",").map((c) => c.trim()).filter((c) => /^[A-Z]{2,4}-\d+$/.test(c));
  return { codigos, nombre: resto.join(" · ").trim() || null };
}

export type DestinoRespaldo = { tipo: string; codigo_siga: string | null; observaciones?: string | null };
const CONSECUENCIA_RESPALDO = "Borrarlo lo elimina también del correo de origen";

/**
 * Advertencia antes de borrar definitivamente un respaldo de correo. `destinos` son los documentos vigentes del
 * Expediente con los códigos citados: si falta alguno, el contenido ya no está garantizado en otro documento.
 */
export function avisoBorrarRespaldo(r: RespaldoCorreo, destinos: DestinoRespaldo[]): { texto: string; sinDestino: boolean } {
  const vigentes = r.codigos.map((c) => destinos.find((d) => d.codigo_siga === c));
  const faltan = !r.codigos.length || vigentes.some((d) => !d);
  if (faltan) {
    const cita = r.codigos.length ? `incluido en ${r.codigos.join(", ")}` : "ya separado en otros documentos";
    return { sinDestino: true, texto: `Este archivo es un respaldo del correo de origen (${cita}), pero ese documento ya no está completo en el Expediente. ${CONSECUENCIA_RESPALDO} y podría ser la única copia de su contenido.` };
  }
  const nombres = vigentes.map((d) => `«${d!.tipo} (${d!.codigo_siga})»`);
  const unico = vigentes[0];
  if (vigentes.length === 1 && unico && esDocumentoUnidoCorreo(unico.observaciones)) {
    return { sinDestino: false, texto: `Este archivo es una pieza del documento unido ${nombres[0]}. ${CONSECUENCIA_RESPALDO}; el contenido sigue dentro del documento unido.` };
  }
  return { sinDestino: false, texto: `Este archivo es el PDF original del correo, ya repartido en ${nombres.join(", ")}. ${CONSECUENCIA_RESPALDO}; el contenido sigue dentro de ${vigentes.length === 1 ? "ese documento" : "esos documentos"}.` };
}
