import { describe, expect, it } from "vitest";
import { cabeResumenTabla, elegirResumenTabla, estadoResumenTabla, normalizarResumenTabla } from "./tabla-resumen";

describe("resumen plegable de la zona común de tabla", () => {
  it("sin elección, se pliega solo cuando no caben las cinco filas más la barra", () => {
    expect(estadoResumenTabla({ plegadoElegido: undefined, cabe: true, abiertoAhora: false })).toBe("abierto");
    expect(estadoResumenTabla({ plegadoElegido: undefined, cabe: false, abiertoAhora: false })).toBe("plegado-automatico");
    expect(estadoResumenTabla({ plegadoElegido: false, cabe: false, abiertoAhora: false })).toBe("plegado-automatico");
  });

  it("quien lo plegó lo ve plegado aunque quepa, y quien lo despliega a mano lo ve aunque no quepa", () => {
    expect(estadoResumenTabla({ plegadoElegido: true, cabe: true, abiertoAhora: false })).toBe("plegado");
    expect(estadoResumenTabla({ plegadoElegido: false, cabe: false, abiertoAhora: true })).toBe("abierto");
  });

  it("cabe cuando lo que queda del área alcanza el mínimo de la tabla", () => {
    expect(cabeResumenTabla(535, 271, 264)).toBe(true);
    expect(cabeResumenTabla(535, 337, 264)).toBe(false);
    expect(cabeResumenTabla(535, 271, 264.25)).toBe(true);
    expect(cabeResumenTabla(535, 272, 264.25)).toBe(false);
  });

  it("la elección se fecha y un valor ajeno equivale a no haber elegido", () => {
    expect(elegirResumenTabla(true, new Date("2026-12-14T03:00:00Z"))).toEqual({ plegado: true, actualizadoEn: "2026-12-14T03:00:00.000Z" });
    expect(normalizarResumenTabla({ plegado: "sí" })).toEqual({});
    expect(normalizarResumenTabla(null)).toEqual({});
    expect(normalizarResumenTabla({ plegado: false, actualizadoEn: "x" })).toEqual({ plegado: false });
  });
});
