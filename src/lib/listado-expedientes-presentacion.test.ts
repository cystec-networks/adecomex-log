import { describe, expect, it } from "vitest";
import { COLUMNAS_INICIALES, normalizarColumnas, coincidenciasEnCompletados, hayFiltrosListado } from "./listado-expedientes-presentacion";
import { indiceBusquedaExpediente } from "./expedientes-busqueda";

describe("Columnas del listado", () => {
  it("oculta DUA inicialmente sin excluirla de la búsqueda", () => {
    expect(COLUMNAS_INICIALES.includes("dua")).toBe(false);
    expect(indiceBusquedaExpediente({ numero_dua: "DUA-985" })).toContain("dua-985");
  });
  it("oculta VUCE inicialmente sin excluirla de la búsqueda", () => {
    expect(COLUMNAS_INICIALES.includes("vuce")).toBe(false);
    expect(indiceBusquedaExpediente({ numero_vuce: "TRM-1026" })).toContain("trm-1026");
  });
  it("no permite ocultar número, cliente, estado o acciones", () => {
    expect(normalizarColumnas([])).toEqual(["numero", "cliente", "estado", "acciones"]);
  });
  it("restablece las columnas iniciales ante una preferencia inválida", () => {
    expect(normalizarColumnas(null)).toEqual(COLUMNAS_INICIALES);
  });
});
describe("Coincidencias en Completados", () => {
  const filas = [{ numero: "202609I318", estado: "completado", numero_dua: "DUA-985" }, { numero: "202610I318", estado: "presentar", numero_dua: "DUA-985" }, { numero: "202611I999", estado: "completado" }];
  it("cuenta solo los completados que coinciden con la consulta", () => {
    expect(coincidenciasEnCompletados(filas, "dua-985").map(e => e.numero)).toEqual(["202609I318"]);
  });
  it("no muestra aviso sin consulta", () => expect(coincidenciasEnCompletados(filas, " ")).toEqual([]));
});
describe("Filtros adicionales", () => {
  it("identifica urgencia activa y vuelve al total al quitarla", () => {
    expect(hayFiltrosListado("", "todos", "all", true)).toBe(true);
    expect(hayFiltrosListado("", "todos", "all", false)).toBe(false);
  });
  it("identifica búsqueda, Estado y ETA de forma independiente", () => {
    expect(hayFiltrosListado("BL-385", "todos", "all", false)).toBe(true);
    expect(hayFiltrosListado("", "verificar", "all", false)).toBe(true);
    expect(hayFiltrosListado("", "todos", "7", false)).toBe(true);
  });
});