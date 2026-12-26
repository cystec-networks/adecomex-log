import { describe, expect, it } from "vitest";
import { ANCHOS_COLUMNAS_FIJAS, anchoTablaFija, COLOREAR_FILAS_INICIAL, COLUMNAS_INICIALES, DENSIDAD_INICIAL, normalizarColorearFilas, normalizarColumnas, normalizarDensidad, coincidenciasEnCompletados, hayFiltrosListado, tonoAtrasoEta, normalizarOrdenColumnas, moverColumnaEnOrden, columnasVisiblesEnOrden, normalizarPreferenciasListado, ORDEN_COLUMNAS_INICIAL } from "./listado-expedientes-presentacion";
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
describe("Orden personalizado de columnas", () => {
  it("mantiene Expediente y Cliente al inicio y Acciones última aunque la preferencia sea inválida", () => {
    const orden = normalizarOrdenColumnas(["acciones", "estado", "numero", "cliente", "acciones"]);
    expect(orden.slice(0, 2)).toEqual(["numero", "cliente"]);
    expect(orden.at(-1)).toBe("acciones");
    expect(orden.indexOf("cliente")).toBeLessThan(orden.indexOf("estado"));
    expect(orden.filter(c => c === "acciones")).toHaveLength(1);
  });
  it("permite mover Estado sin alterar las columnas fijas", () => {
    const orden = moverColumnaEnOrden(ORDEN_COLUMNAS_INICIAL, "estado", "eta");
    expect(orden.slice(0, 2)).toEqual(["numero", "cliente"]);
    expect(orden.at(-1)).toBe("acciones");
    expect(orden.indexOf("estado")).toBe(ORDEN_COLUMNAS_INICIAL.indexOf("eta"));
  });
  it("rechaza mover Expediente, Cliente o Acciones", () => {
    expect(moverColumnaEnOrden(ORDEN_COLUMNAS_INICIAL, "numero", "eta")).toEqual(ORDEN_COLUMNAS_INICIAL);
    expect(moverColumnaEnOrden(ORDEN_COLUMNAS_INICIAL, "cliente", "eta")).toEqual(ORDEN_COLUMNAS_INICIAL);
    expect(moverColumnaEnOrden(ORDEN_COLUMNAS_INICIAL, "acciones", "eta")).toEqual(ORDEN_COLUMNAS_INICIAL);
  });
  it("aplica el orden personalizado también a las columnas ocultas al activarlas", () => {
    const orden = normalizarOrdenColumnas(["numero", "dua", "cliente", "estado", "acciones"]);
    expect(columnasVisiblesEnOrden(orden, ["numero", "cliente", "estado", "dua", "acciones"])).toEqual(["numero", "cliente", "dua", "estado", "acciones"]);
  });
  it("conserva visibilidad, densidad y apariencia al normalizar la preferencia de cuenta", () => {
    const preferencias = normalizarPreferenciasListado({ orden: ["estado", "cliente"], visibles: ["numero", "cliente", "estado", "dua", "acciones"], densidad: "comoda", colorearFilas: false, actualizadoEn: "2026-12-06T10:00:00.000Z" });
    expect(preferencias.visibles).toContain("dua");
    expect(preferencias.visibles).not.toContain("vuce");
    expect(preferencias.densidad).toBe("comoda");
    expect(preferencias.colorearFilas).toBe(false);
    expect(preferencias.actualizadoEn).toBe("2026-12-06T10:00:00.000Z");
    expect(preferencias.filasPorPagina).toBe(10);
  });
  it("conserva filas por página y grupos plegados de la cuenta", () => {
    const preferencias = normalizarPreferenciasListado({ filasPorPagina: 25, colapsados: { "importacion:por_procesar": true, "exportacion:por_procesar": false } });
    expect(preferencias.filasPorPagina).toBe(25);
    expect(preferencias.colapsados["importacion:por_procesar"]).toBe(true);
    expect(preferencias.colapsados["exportacion:por_procesar"]).toBe(false);
  });
});
describe("Apariencia recordada del listado", () => {
  it("inicia en densidad Compacta y con filas coloreadas", () => {
    expect(DENSIDAD_INICIAL).toBe("compacta");
    expect(COLOREAR_FILAS_INICIAL).toBe(true);
    expect(normalizarDensidad("desconocida")).toBe("compacta");
    expect(normalizarColorearFilas(null)).toBe(true);
  });
  it("conserva Cómoda y la desactivación del color cuando son preferencias válidas", () => {
    expect(normalizarDensidad("comoda")).toBe("comoda");
    expect(normalizarColorearFilas(false)).toBe(false);
  });
});
describe("Color de atraso de ETA, solo presentación", () => {
  it("usa rojo desde diez días de atraso", () => {
    expect(tonoAtrasoEta(-10)).toBe("rojo");
    expect(tonoAtrasoEta(-25)).toBe("rojo");
  });
  it("usa naranja entre cinco y nueve días de atraso", () => {
    expect(tonoAtrasoEta(-5)).toBe("naranja");
    expect(tonoAtrasoEta(-9)).toBe("naranja");
  });
  it("usa neutro por debajo de cinco días, con ETA futura o sin ETA", () => {
    expect(tonoAtrasoEta(-4)).toBe("neutro");
    expect(tonoAtrasoEta(0)).toBe("neutro");
    expect(tonoAtrasoEta(7)).toBe("neutro");
    expect(tonoAtrasoEta(null)).toBe("neutro");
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
describe("Ancho fijo de escritorio", () => {
  it("la tabla reserva exactamente la suma de sus columnas", () => {
    const suma = COLUMNAS_INICIALES.reduce((t, c) => t + ANCHOS_COLUMNAS_FIJAS[c], 0);
    expect(anchoTablaFija(COLUMNAS_INICIALES)).toBe(suma);
  });
  it("las columnas opcionales amplían solo la tabla", () => {
    expect(anchoTablaFija([...COLUMNAS_INICIALES, "dua", "vuce"])).toBe(anchoTablaFija(COLUMNAS_INICIALES) + ANCHOS_COLUMNAS_FIJAS.dua + ANCHOS_COLUMNAS_FIJAS.vuce);
  });
});
