import { describe, expect, it } from "vitest";
import { enVersionAnterior, migrarPresentacionLocal, normalizarPresentacion, PRESENTACION_ANTERIOR, PRESENTACION_INICIAL, PRESENTACION_NUEVA_PARA_EQUIPO, puedeVerPresentacionNueva, USUARIOS_PRESENTACION_NUEVA } from "./presentacion-vistas";
import { elegirPreferenciaSincronizada } from "./preferencias-cuenta";

describe("presentación nueva por persona", () => {
  it("está activada para todo el equipo, nunca sin sesión", () => {
    expect(PRESENTACION_NUEVA_PARA_EQUIPO).toBe(true);
    expect(puedeVerPresentacionNueva(USUARIOS_PRESENTACION_NUEVA[0])).toBe(true);
    expect(puedeVerPresentacionNueva("f608218e-9855-4f7f-93c0-d35a1a59f161")).toBe(true);
    expect(puedeVerPresentacionNueva(null)).toBe(false);
  });
  it("sin elección guardada, todo lo nuevo queda encendido", () => {
    expect(normalizarPresentacion(null)).toEqual(PRESENTACION_INICIAL);
    expect(normalizarPresentacion({ listado: false, marco: "x" })).toEqual({ listado: false, barra: true, panel: true, marco: true });
  });
  it("traslada a la cuenta lo que el navegador tenía elegido", () => {
    expect(migrarPresentacionLocal({ listado: "anterior", barra: "activa", panel: null, marco: "false" })).toEqual({ listado: false, barra: true, panel: true, marco: false });
    expect(migrarPresentacionLocal({ listado: null, barra: "anterior", panel: "anterior", marco: null })).toEqual({ listado: true, barra: false, panel: false, marco: true });
  });
  it("la elección fechada de la cuenta gana al traslado sin fecha de otro navegador", () => {
    const local = migrarPresentacionLocal({ listado: null, barra: null, panel: null, marco: null });
    const cuenta = { ...PRESENTACION_ANTERIOR, actualizadoEn: "2026-12-13T03:00:00.000Z" };
    expect(elegirPreferenciaSincronizada(local, cuenta, normalizarPresentacion)).toEqual({ valor: cuenta, subir: false });
  });
  it("Volver a la versión anterior apaga todo y se reconoce como tal", () => {
    expect(enVersionAnterior({ ...PRESENTACION_ANTERIOR }, false)).toBe(true);
    expect(enVersionAnterior({ ...PRESENTACION_ANTERIOR }, true)).toBe(false);
    expect(enVersionAnterior({ ...PRESENTACION_ANTERIOR, listado: true }, false)).toBe(false);
  });
});
