import { describe, expect, it } from "vitest";
import { claveGrupoExpediente, normalizarFilasPorPagina, numerosPaginador, paginarExpedientes } from "./expedientes-paginacion";

const filas = Array.from({ length: 30 }, (_, indice) => indice + 1);

describe("Paginación por grupo del listado", () => {
  it("muestra diez por defecto y conserva el total completo del grupo", () => {
    const pagina = paginarExpedientes(filas, 1, normalizarFilasPorPagina(undefined));
    expect(pagina.filas).toEqual(filas.slice(0, 10));
    expect(pagina.total).toBe(30);
    expect(pagina.totalPaginas).toBe(3);
    expect([pagina.desde, pagina.hasta]).toEqual([1, 10]);
  });

  it("corta la segunda página después de haber ordenado todo el grupo", () => {
    const ordenadas = [...filas].reverse();
    const pagina = paginarExpedientes(ordenadas, 2, 10);
    expect(pagina.filas).toEqual(ordenadas.slice(10, 20));
    expect([pagina.desde, pagina.hasta]).toEqual([11, 20]);
  });

  it("ajusta una página que quedó fuera de rango tras filtrar", () => {
    const pagina = paginarExpedientes(filas.slice(0, 12), 9, 10);
    expect(pagina.pagina).toBe(2);
    expect(pagina.filas).toEqual([11, 12]);
  });

  it("muestra todos solo cuando la opción explícita es cero", () => {
    expect(paginarExpedientes(filas, 3, 0).filas).toEqual(filas);
    expect(normalizarFilasPorPagina("50")).toBe(50);
    expect(normalizarFilasPorPagina(500)).toBe(10);
  });

  it("no mezcla grupos con el mismo nombre en importación y exportación", () => {
    expect(claveGrupoExpediente("importacion", "por_procesar")).not.toBe(claveGrupoExpediente("exportacion", "por_procesar"));
  });

  it("abrevia paginadores largos sin omitir primera, actual y última", () => {
    const numeros = numerosPaginador(10, 30);
    expect(numeros[0]).toBe(1);
    expect(numeros).toContain(10);
    expect(numeros.at(-1)).toBe(30);
    expect(numeros).toContain("…");
  });
});
