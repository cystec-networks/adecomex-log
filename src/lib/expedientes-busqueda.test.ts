import { describe, expect, it } from "vitest";
import { compactacionListado, indiceBusquedaExpediente, leerExpedientesCompletos } from "./expedientes-busqueda";
import { listadoPrevioActivo } from "./listado-expedientes-vista-previa";
import { USUARIO_VISTA_PREVIA_BARRA } from "./barra-expediente-vista-previa";
import { esAtajoBusqueda } from "./busqueda-atajos";

describe("Búsqueda explícita del listado", () => {
  const expediente = {
    numero: "202610I385", bl_awb: "BL-385", numero_dua: "DUA-985", numero_vuce: "TRM-1026", numero_igra: "IGRA-543",
    clientes: { nombre: "José Cliente" }, expediente_endosos: [{ activo: true, endosado: { nombre: "Endosado activo" } }, { activo: false, endosado: { nombre: "Endosado anterior" } }],
    descripcion_mercancia: "Leche", numeros_contenedores: "MRKU1234567",
    mercancia_items: [{ detalle_producto: "Queso actual", deleted_at: null }, { detalle_producto: "Producto retirado", deleted_at: "2026-12-01" }],
    id: "uuid-tecnico", observaciones: "texto privado no buscable", estado: "digitar",
  };
  for (const texto of ["202610i385", "bl-385", "jose cliente", "endosado activo", "dua-985", "trm-1026", "igra-543", "leche", "queso actual", "mrku1234567"]) {
    it(`incluye ${texto}`, () => expect(indiceBusquedaExpediente(expediente)).toContain(texto));
  }
  it("excluye mercancía eliminada", () => expect(indiceBusquedaExpediente(expediente)).not.toContain("producto retirado"));
  it("excluye endoso inactivo", () => expect(indiceBusquedaExpediente(expediente)).not.toContain("endosado anterior"));
  it("excluye valores y claves técnicos", () => {
    const indice = indiceBusquedaExpediente(expediente);
    for (const texto of ["uuid-tecnico", "texto privado no buscable", "digitar", "deleted_at", "clientes"]) expect(indice).not.toContain(texto);
  });
  it("no incorpora permisos vinculados", () => expect(indiceBusquedaExpediente({ ...expediente, permisos: [{ numero: "PER-VINCULADO" }] } as typeof expediente)).not.toContain("per-vinculado"));
});

describe("Colección completa", () => {
  it("carga y permite buscar más allá de 1000 expedientes", async () => {
    const origen = Array.from({ length: 1205 }, (_, id) => ({ id, numero: `EXP-${id}` }));
    const rangos: number[][] = [];
    const filas = await leerExpedientesCompletos((desde, hasta) => {
      rangos.push([desde, hasta]);
      return Promise.resolve({ data: origen.slice(desde, hasta + 1), error: null, count: origen.length });
    });
    expect(filas).toHaveLength(1205);
    expect(filas.some(e => indiceBusquedaExpediente(e).includes("exp-1204"))).toBe(true);
    expect(rangos).toEqual([[0, 499], [500, 999], [1000, 1499]]);
  });
  it("no devuelve resultados parciales ante error", async () => {
    await expect(leerExpedientesCompletos(() => Promise.resolve({ data: null, error: { message: "Sin acceso" }, count: null }))).rejects.toThrow("Sin acceso");
  });
  it("detecta truncamiento frente al conteo exacto", async () => {
    await expect(leerExpedientesCompletos(() => Promise.resolve({ data: [1], error: null, count: 1001 }))).rejects.toThrow("todos los expedientes");
  });
});

describe("Vista reversible y compactación", () => {
  it("solo Francisco tiene vista previa por defecto", () => {
    expect(listadoPrevioActivo(USUARIO_VISTA_PREVIA_BARRA, null)).toBe(true);
    expect(listadoPrevioActivo("otro-usuario", "activa")).toBe(false);
    expect(listadoPrevioActivo(null, null)).toBe(false);
  });
  it("permite volver al listado anterior", () => expect(listadoPrevioActivo(USUARIO_VISTA_PREVIA_BARRA, "anterior")).toBe(false));
  it("compacta Rastreos antes de DGA, y usa dos líneas solo al final", () => {
    expect(compactacionListado(1000, 650, 130, 120)).toEqual({ ocultarRastreos: false, ocultarDga: false, dosLineas: false });
    expect(compactacionListado(800, 650, 130, 120)).toEqual({ ocultarRastreos: true, ocultarDga: false, dosLineas: false });
    expect(compactacionListado(735, 650, 130, 120)).toEqual({ ocultarRastreos: true, ocultarDga: true, dosLineas: false });
    expect(compactacionListado(600, 650, 130, 120).dosLineas).toBe(true);
  });
});

describe("Atajos", () => {
  const base = { key: "/", ctrlKey: false, metaKey: false, altKey: false, shiftKey: false, isComposing: false };
  it("/ pertenece al listado", () => expect(esAtajoBusqueda(base, "listado")).toBe(true));
  it("Ctrl+K y Cmd+K pertenecen al global", () => {
    expect(esAtajoBusqueda({ ...base, key: "k", ctrlKey: true }, "global")).toBe(true);
    expect(esAtajoBusqueda({ ...base, key: "K", metaKey: true }, "global")).toBe(true);
  });
  it("ignora composición y combinaciones distintas", () => {
    expect(esAtajoBusqueda({ ...base, isComposing: true }, "listado")).toBe(false);
    expect(esAtajoBusqueda({ ...base, ctrlKey: true }, "listado")).toBe(false);
    expect(esAtajoBusqueda({ ...base, key: "k" }, "global")).toBe(false);
  });
});