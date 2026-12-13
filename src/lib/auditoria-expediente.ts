export type FilaAuditoriaExpediente = {
  id: string;
  accion: string;
  entidad: string;
  entidad_id: string | null;
  usuario_id: string | null;
  created_at: string;
  cambios: unknown;
};

function cambiosObjeto(cambios: unknown): Record<string, unknown> {
  return cambios && typeof cambios === "object" ? cambios as Record<string, unknown> : {};
}

/** Une la actividad directa y las restauraciones de archivos cuyas rutas pertenecen al Expediente. */
export function combinarAuditoriasExpediente<T extends { id: string; created_at: string }>(directas: T[], almacenamiento: T[], limite = 100): T[] {
  const unicas = new Map<string, T>();
  for (const fila of [...directas, ...almacenamiento]) unicas.set(fila.id, fila);
  return [...unicas.values()].sort((a, b) => b.created_at.localeCompare(a.created_at)).slice(0, limite);
}

/** Propaga la etiqueta de una prueba a las auditorías que su línea complementaria enumera. */
export function etiquetaPruebaAuditoria(fila: Pick<FilaAuditoriaExpediente, "id" | "cambios">, todas: Pick<FilaAuditoriaExpediente, "id" | "cambios">[]): string | null {
  const propia = cambiosObjeto(fila.cambios).prueba;
  if (typeof propia === "string" && propia.trim()) return propia;
  for (const candidata of todas) {
    const c = cambiosObjeto(candidata.cambios);
    if (typeof c.prueba !== "string" || !c.prueba.trim() || !Array.isArray(c.auditorias_relacionadas)) continue;
    if (c.auditorias_relacionadas.includes(fila.id)) return c.prueba;
  }
  return null;
}
