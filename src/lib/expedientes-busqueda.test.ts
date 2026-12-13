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
    for (const texto of ["uuid-tecnico", "deleted_at", "clientes", "hito-codigo-tecnico", "2026-12-13t03"]) expect(indice).not.toContain(texto);
  });
  describe("mismos campos que el listado anterior", () => {
    const completo = {
      ...expediente, estado: "manifestado", naviera: "Maersk Line", clientes: { nombre: "José Cliente", email: "compras@gmail.com", telefono: "809-555-0101" },
      factura_comercial: "FC-7781", numero_certificado_origen: "CEO-22", liq_siga_numero: "LIQ-9001", suplidor: "Berkshire Foods",
      tipo_operacion: "Importación", solicitudes: { tipo_operacion: "Consolidada" }, tipo_carga: "FCL", regimen_aduanero: "Consumo", medio_transporte: "Marítimo", incoterm: "CIF",
      pais_origen: "Canadá", pais_procedencia: "Panamá", puerto_salida: "Vancouver", puerto_arribo: "Caucedo", puerto_arribo_codigo: "DOCAU",
      observaciones: "Entregar en almacén norte", fecha_compromiso: "2026-12-20", fecha_llegada_real: "2026-12-18", fecha_presentacion_real: "2026-12-19",
      liq_siga_termino_at: "2026-12-21T14:00:00Z", liq_siga_fecha_pago: "2026-12-22", total_fob: 15230.5, total_cif: 16900,
      created_at: "2026-12-13T03:00:00Z", expediente_hitos: [{ hito_codigo: "hito-codigo-tecnico", fecha_programada: "2026-12-24", fecha_cumplimiento: null }],
    };
    const indice = indiceBusquedaExpediente(completo);
    for (const texto of ["manifestado", "maersk", "gmail", "809-555", "fc-7781", "ceo-22", "liq-9001", "berkshire", "importacion", "consolidada", "fcl", "consumo", "maritimo", "cif",
      "canada", "panama", "vancouver", "caucedo", "docau", "almacen norte", "2026-12-20", "2026-12-18", "2026-12-19", "2026-12-21", "2026-12-22", "2026-12-24", "15230.5", "16900"]) {
      it(`incluye ${texto}`, () => expect(indice).toContain(texto));
    }
    it("encuentra el estado también por su nombre visible", () => expect(indiceBusquedaExpediente({ estado: "facturar" })).toContain("facturado"));
    it("no mezcla sellos técnicos de hora", () => expect(indice).not.toContain("t14:00"));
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
  it("el equipo con sesión usa el listado nuevo", () => {
    expect(listadoPrevioActivo(USUARIO_VISTA_PREVIA_BARRA, null)).toBe(true);
    expect(listadoPrevioActivo("otro-usuario", null)).toBe(true);
    expect(listadoPrevioActivo("otro-usuario", "anterior")).toBe(false);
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