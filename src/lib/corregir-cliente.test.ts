import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { describirClienteCorregido, leerDependenciasCliente, puedeCorregirCliente, razonNoCorregirCliente } from "./corregir-cliente";

const sinVinculos = { bloqueos: [], avisos: [] };
const base = { roles: ["admin"], clienteActualId: "panamericana", clienteNuevoId: "internacional", motivo: "Consignatario del BL", dependencias: sinVinculos };

describe("Corregir cliente del Expediente", () => {
  it("solo el Administrador puede corregir el cliente", () => {
    expect(puedeCorregirCliente(["admin"])).toBe(true);
    for (const rol of ["operaciones", "finanzas", "agente_aduanal", "contabilidad", "ejecutivo"]) expect(puedeCorregirCliente([rol])).toBe(false);
    expect(razonNoCorregirCliente({ ...base, roles: ["operaciones"] })).toMatch(/Administrador/);
  });
  it("el motivo es obligatorio", () => {
    expect(razonNoCorregirCliente({ ...base, motivo: "   " })).toMatch(/motivo/);
    expect(razonNoCorregirCliente({ ...base, motivo: "corto" })).toMatch(/motivo/);
    expect(razonNoCorregirCliente(base)).toBeNull();
  });
  it("exige un cliente nuevo y distinto del actual", () => {
    expect(razonNoCorregirCliente({ ...base, clienteNuevoId: "" })).toMatch(/Elige/);
    expect(razonNoCorregirCliente({ ...base, clienteNuevoId: "panamericana" })).toMatch(/ya tiene/);
  });
  it("un bloqueo impide continuar y un aviso no", () => {
    expect(razonNoCorregirCliente({ ...base, dependencias: { bloqueos: [{ clave: "ecf", texto: "Tiene 1 Factura(s) e-CF vinculada(s): E310000000112." }], avisos: [] } })).toMatch(/impiden/);
    expect(razonNoCorregirCliente({ ...base, dependencias: { bloqueos: [], avisos: [{ clave: "transportes", texto: "1 Transporte(s)…" }] } })).toBeNull();
  });
  it("sin la lista de vínculos no deja continuar", () => {
    expect(leerDependenciasCliente(null)).toBeNull();
    expect(leerDependenciasCliente({ bloqueos: [] })).toBeNull();
    expect(razonNoCorregirCliente({ ...base, dependencias: null })).toMatch(/vínculos/);
    expect(leerDependenciasCliente({ bloqueos: [{ clave: "completado", texto: "x" }], avisos: [] })?.bloqueos).toHaveLength(1);
  });
  it("la línea de Auditoría muestra cliente anterior, nuevo y motivo", () => {
    expect(describirClienteCorregido({ cliente_anterior: "BIOQUIMICA PANAMERICANA DE VP SRL", cliente_anterior_rnc: "130217459", cliente_nuevo: "BIOQUIMICA INTERNACIONAL SRL", cliente_nuevo_rnc: "130177554", motivo: "Consignatario del BL 261206940238" }))
      .toBe("Cliente corregido: BIOQUIMICA PANAMERICANA DE VP SRL (RNC 130217459) → BIOQUIMICA INTERNACIONAL SRL (RNC 130177554) · Motivo: Consignatario del BL 261206940238");
  });
});

describe("la base de datos aplica las mismas reglas", () => {
  const sql = readFileSync("drizzle/migrations/0164_corregir_cliente_expediente.sql", "utf8");
  it("exige Administrador, motivo, ausencia de bloqueos y deja Auditoría", () => {
    expect(sql).toContain("private.has_role(v_uid, 'admin'::app_role)");
    expect(sql).toContain("char_length(v_motivo) < 10");
    expect(sql).toContain("jsonb_array_length(v_dep->'bloqueos') > 0");
    expect(sql).toContain("'cliente_corregido'");
  });
  it("bloquea con Completado, e-CF vinculada y liquidación finalizada", () => {
    for (const clave of ["'completado'", "'ecf'", "'liquidacion_final'"]) expect(sql).toContain(`'clave', ${clave}`);
  });
  it("ningún otro guardado puede reemplazar un cliente ya asignado", () => {
    expect(sql).toContain("BEFORE UPDATE OF cliente_id ON public.expedientes");
    const ruta = readFileSync("src/routes/_authenticated/expedientes.$id.tsx", "utf8");
    expect(ruta).toContain("delete payload.cliente_id; // el cliente solo cambia con «Corregir cliente»");
  });
});
