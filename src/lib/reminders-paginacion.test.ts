import { describe, expect, it } from "vitest";
import { leerTodasLasFilas } from "./reminders";

describe("sin tope silencioso de avisos", () => {
  it("lee las 2160 filas, incluida la que queda más allá de 300 y 1000", async () => {
    const filas = Array.from({ length: 2160 }, (_, id) => ({ id }));
    const paginas: number[] = [];
    const r = await leerTodasLasFilas((a, b) => { paginas.push(a); return Promise.resolve({ data: filas.slice(a, b + 1), error: null }); });
    expect(r.length).toBe(2160);
    expect(r[2159]?.id).toBe(2159);
    expect(paginas).toEqual([0, 1000, 2000]);
  });
  it("si falla una página no devuelve un contador parcial que parezca completo", async () => {
    const filas = Array.from({ length: 1000 }, (_, id) => ({ id }));
    await expect(leerTodasLasFilas((a) => Promise.resolve(a === 0 ? { data: filas, error: null } : { data: null, error: { message: "falló" } }), "expedientes"))
      .rejects.toThrow("No se pudieron leer todos los avisos de expedientes");
  });
});
