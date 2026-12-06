export const FILAS_POR_PAGINA_EXPEDIENTES = [10, 25, 50, 0] as const;
export type FilasPorPaginaExpedientes = typeof FILAS_POR_PAGINA_EXPEDIENTES[number];
export const FILAS_POR_PAGINA_INICIAL: FilasPorPaginaExpedientes = 10;

export function normalizarFilasPorPagina(valor: unknown): FilasPorPaginaExpedientes {
  const numero = typeof valor === "string" && valor.trim() !== "" ? Number(valor) : valor;
  return FILAS_POR_PAGINA_EXPEDIENTES.includes(numero as FilasPorPaginaExpedientes)
    ? numero as FilasPorPaginaExpedientes
    : FILAS_POR_PAGINA_INICIAL;
}

export function claveGrupoExpediente(tipo: string, grupo: string) {
  return `${tipo}:${grupo}`;
}

export type PaginacionExpedientes<T> = {
  filas: T[];
  pagina: number;
  totalPaginas: number;
  desde: number;
  hasta: number;
  total: number;
};

/** Pagina después de filtrar y ordenar; 0 representa la elección explícita «Todos». */
export function paginarExpedientes<T>(filas: T[], paginaSolicitada: number, filasPorPagina: FilasPorPaginaExpedientes): PaginacionExpedientes<T> {
  const total = filas.length;
  if (filasPorPagina === 0) {
    return { filas, pagina: 1, totalPaginas: 1, desde: total ? 1 : 0, hasta: total, total };
  }
  const totalPaginas = Math.max(1, Math.ceil(total / filasPorPagina));
  const pagina = Math.min(totalPaginas, Math.max(1, Math.trunc(paginaSolicitada) || 1));
  const inicio = (pagina - 1) * filasPorPagina;
  return {
    filas: filas.slice(inicio, inicio + filasPorPagina),
    pagina,
    totalPaginas,
    desde: total ? inicio + 1 : 0,
    hasta: Math.min(total, inicio + filasPorPagina),
    total,
  };
}

export function numerosPaginador(actual: number, total: number): Array<number | "…"> {
  if (total <= 7) return Array.from({ length: total }, (_, indice) => indice + 1);
  const candidatas = new Set([1, 2, total - 1, total, actual - 1, actual, actual + 1]);
  const paginas = [...candidatas].filter(pagina => pagina >= 1 && pagina <= total).sort((a, b) => a - b);
  const resultado: Array<number | "…"> = [];
  paginas.forEach((pagina, indice) => {
    const anterior = paginas[indice - 1];
    if (anterior !== undefined && pagina - anterior > 1) resultado.push("…");
    resultado.push(pagina);
  });
  return resultado;
}
