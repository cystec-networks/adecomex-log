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
