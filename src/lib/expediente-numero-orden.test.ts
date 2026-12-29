import { describe, expect, it } from "vitest";
import { decidirNumeroDeOrden, describirOrdenVinculada, puedeVincularOrdenExistente } from "./expediente-numero-orden";
import { causaGuardadoExpediente, mensajeDuplicadoExpediente, GUARDADO_SIN_CAUSA } from "./expediente-duplicados";

const orden = { id: "o1", numero: "202612I461", estado: "abierta", cliente_id: "c1" };
const exp = { id: "e1", cliente_id: "c1" };

describe("número de Expediente que coincide con una Orden", () => {
  it("sin Orden con ese número no pregunta nada", () => {
    expect(decidirNumeroDeOrden(null, null, exp)).toEqual({ tipo: "libre" });
  });
  it("Orden abierta sin Expediente: ofrece vincular con el texto acordado", () => {
    const d = decidirNumeroDeOrden(orden, null, exp);
    expect(d).toMatchObject({ tipo: "vincular", avisoCliente: null });
    expect(d.tipo === "vincular" && d.pregunta).toBe("Este número pertenece a la Orden 202612I461 (abierta, sin Expediente). ¿Vincular?");
  });
  it("Orden con otro Expediente vinculado: bloquea y dice cuál", () => {
    const d = decidirNumeroDeOrden(orden, { id: "e9", numero: "202612I470" }, exp);
    expect(d.tipo).toBe("bloqueado");
    expect(d.tipo === "bloqueado" && d.mensaje).toContain("ya tiene vinculado el Expediente 202612I470");
  });
  it("avisa si la Orden es de otro cliente", () => {
    const d = decidirNumeroDeOrden({ ...orden, cliente_id: "c2" }, null, exp);
    expect(d.tipo === "vincular" && d.avisoCliente).toBeTruthy();
  });
  it("describe la línea de Auditoría", () => {
    expect(describirOrdenVinculada({ orden_numero: "202612I461", numero_anterior: "202612I477", numero: "202612I461" }))
      .toBe("Expediente vinculado a la Orden 202612I461 · número 202612I477 → 202612I461");
  });
});

describe("Vincular a Orden desde el menú Más", () => {
  it("solo Administrador y solo con un Expediente que aún no tiene Orden", () => {
    expect(puedeVincularOrdenExistente(["admin"], { id: "e1", orden_id: null })).toBe(true);
    expect(puedeVincularOrdenExistente(["operaciones"], { id: "e1", orden_id: null })).toBe(false);
    expect(puedeVincularOrdenExistente(["admin"], { id: "e1", orden_id: "o1" })).toBe(false);
    expect(puedeVincularOrdenExistente(["admin"], null)).toBe(false);
  });
});

describe("causa real al fallar el guardado", () => {
  it("nombra la Orden cuando el número pertenece a otra operación", async () => {
    const m = await mensajeDuplicadoExpediente({ code: "23505", message: "El número 202612I461 ya pertenece a otra operación." }, {}, async () => null, async () => "la Orden 202612I461 (abierta)");
    expect(m).toContain("ya existe en la Orden 202612I461 (abierta)");
  });
  it("muestra el mensaje de las reglas de la base de datos", () => {
    expect(causaGuardadoExpediente({ code: "23514", message: "La Orden 202612I461 ya tiene vinculado el Expediente 202612I470." })).toBe("La Orden 202612I461 ya tiene vinculado el Expediente 202612I470.");
  });
  it("explica la falta de conexión y de permiso", () => {
    expect(causaGuardadoExpediente(new TypeError("Failed to fetch"))).toContain("sin conexión");
    expect(causaGuardadoExpediente({ code: "42501", message: "new row violates row-level security policy" })).toContain("permiso");
  });
  it("sin causa conocida conserva el aviso general con el detalle", () => {
    expect(causaGuardadoExpediente({})).toBe(GUARDADO_SIN_CAUSA);
    expect(causaGuardadoExpediente({ code: "XX000", message: "boom" })).toBe(`${GUARDADO_SIN_CAUSA} (detalle: boom)`);
  });
});
