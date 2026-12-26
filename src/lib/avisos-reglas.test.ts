import { describe, expect, it } from "vitest";
import { debeCerrarErrorAlCambiarPantalla, duracionAviso, textoAvisoAgrupado } from "./avisos-reglas";

describe("reglas comunes de avisos", () => {
  it("usa la duración solicitada para cada tipo", () => {
    expect(duracionAviso("success")).toBe(3000);
    expect(duracionAviso("info")).toBe(4000);
    expect(duracionAviso("warning")).toBe(6000);
    expect(duracionAviso("error")).toBe(10000);
    expect(duracionAviso("error", true)).toBe(Infinity);
  });
  it("cierra errores ordinarios al navegar y conserva solo los críticos", () => {
    expect(debeCerrarErrorAlCambiarPantalla(false)).toBe(true);
    expect(debeCerrarErrorAlCambiarPantalla(true)).toBe(false);
  });
  it("mantiene los avisos de carga hasta reemplazarlos o cerrarlos", () => expect(duracionAviso("loading")).toBe(Infinity));
  it("no añade contador al primer aviso", () => expect(textoAvisoAgrupado("Guardado", 1)).toBe("Guardado"));
  it("agrupa repeticiones con el contador visible", () => {
    expect(textoAvisoAgrupado("Guardado", 2)).toBe("Guardado ×2");
    expect(textoAvisoAgrupado("Guardado", 4)).toBe("Guardado ×4");
  });
});
