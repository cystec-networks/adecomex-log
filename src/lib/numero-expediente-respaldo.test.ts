import { describe, expect, it } from "vitest";
import { esFalloNumeracionAutomatica, sugerirNumeroExpediente } from "./numero-expediente-respaldo";

describe("Respaldo del número en Nuevo Expediente", () => {
  const existentes = [
    { numero: "202612I453", created_at: "2026-12-07T19:12:00Z" },
    { numero: "202612I454", created_at: "2026-12-07T19:46:00Z" },
    { numero: "202610I384", created_at: "2026-12-06T20:00:00Z" },
  ];
  it("sugiere 202612I455 a partir del último numérico", () => {
    expect(sugerirNumeroExpediente(existentes)).toBe("202612I455");
  });
  it("ignora un número con letra aunque sea el más reciente", () => {
    expect(sugerirNumeroExpediente([...existentes, { numero: "202610I385A", created_at: "2026-12-08T00:10:00Z" }])).toBe("202612I455");
  });
  it("salta números ocupados por Órdenes o Cotizaciones", () => {
    expect(sugerirNumeroExpediente(existentes, ["202612I455", "202612I456"])).toBe("202612I457");
  });
  it("deja el campo vacío si no hay de dónde continuar", () => {
    expect(sugerirNumeroExpediente([{ numero: "ABC", created_at: "2026-01-01" }])).toBe("");
  });
  it("solo reconoce el fallo de numeración, no un duplicado", () => {
    expect(esFalloNumeracionAutomatica({ code: "22023", message: "No se pudo calcular el número automático. Escribe…" })).toBe(true);
    expect(esFalloNumeracionAutomatica({ code: "22023", message: "El último número guardado no termina en una secuencia numérica." })).toBe(true);
    expect(esFalloNumeracionAutomatica({ code: "23505", message: "El número 202612I454 ya pertenece a otra operación." })).toBe(false);
    expect(esFalloNumeracionAutomatica({ code: "22023", message: "Tasa requerida" })).toBe(false);
  });
});
