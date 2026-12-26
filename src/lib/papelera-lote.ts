// Papelera de Reciclaje: selección por lote. Solo decide qué filas entran en un lote, la suma que se
// muestra al confirmar y la línea única de Auditoría; nunca restaura ni borra por sí misma.

export const TEXTO_ELIMINAR = "ELIMINAR";
export type AccionLote = "restaurar" | "eliminar";
export type FilaLote = { id: string; etiqueta: string; monto?: number | null | undefined };

const r2 = (n: number) => Math.round(n * 100) / 100;

/** Filas elegidas que siguen a la vista, su cantidad y la suma de sus importes (null si la pestaña no tiene importes). */
export function resumenLote(visibles: readonly FilaLote[], seleccion: ReadonlySet<string>) {
  const elegidas = visibles.filter((f) => seleccion.has(f.id));
  const conImporte = visibles.some((f) => typeof f.monto === "number");
  const suma = conImporte ? r2(elegidas.reduce((s, f) => s + (Number(f.monto) || 0), 0)) : null;
  return { elegidas, cantidad: elegidas.length, suma };
}

/** Casilla del encabezado: marcada, a medias o vacía, contando solo lo visible. */
export function estadoSeleccionarTodo(visibles: readonly string[], seleccion: ReadonlySet<string>): boolean | "indeterminate" {
  const n = visibles.filter((id) => seleccion.has(id)).length;
  return n === 0 ? false : n === visibles.length ? true : "indeterminate";
}

/** «Seleccionar todo» actúa solo sobre lo visible: si todo lo visible está marcado lo desmarca; si no, lo marca. */
export function alternarSeleccionarTodo(visibles: readonly string[], seleccion: ReadonlySet<string>): Set<string> {
  const todas = visibles.length > 0 && visibles.every((id) => seleccion.has(id));
  return todas ? new Set() : new Set(visibles);
}

export function alternarFila(seleccion: ReadonlySet<string>, id: string): Set<string> {
  const n = new Set(seleccion);
  if (n.has(id)) n.delete(id); else n.add(id);
  return n;
}

/** El borrado definitivo exige escribir ELIMINAR exactamente; restaurar solo necesita filas. */
export function puedeConfirmarLote(accion: AccionLote, cantidad: number, texto: string): boolean {
  return cantidad > 0 && (accion === "restaurar" || texto === TEXTO_ELIMINAR);
}

export function enLotesPapelera<T>(lista: readonly T[], tamano = 100): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < lista.length; i += tamano) out.push(lista.slice(i, i + tamano));
  return out;
}

/** Una sola línea de Auditoría por lote, con la lista de registros y los que no se pudieron procesar. */
export function auditoriaLote(datos: { accion: AccionLote; pestana: string; hechos: readonly FilaLote[]; fallidos: readonly FilaLote[]; error?: string | null }) {
  const conImporte = [...datos.hechos, ...datos.fallidos].some((f) => typeof f.monto === "number");
  const registro = (f: FilaLote) => (typeof f.monto === "number" ? { id: f.id, registro: f.etiqueta, monto: r2(f.monto) } : { id: f.id, registro: f.etiqueta });
  return {
    entidad: "papelera",
    accion: datos.accion === "restaurar" ? "papelera_lote_restaurado" : "papelera_lote_eliminado",
    cambios: {
      pestana: datos.pestana,
      cantidad: datos.hechos.length,
      suma_montos: conImporte ? r2(datos.hechos.reduce((s, f) => s + (Number(f.monto) || 0), 0)) : null,
      registros: datos.hechos.map(registro),
      no_procesados: datos.fallidos.map(registro),
      ...(datos.error ? { error: datos.error } : {}),
    },
  };
}
