import { describe, expect, it } from "vitest";
import { normalizarPestanaCorreos, pestanaCorreos } from "./correos-pestana";

const base = { elegidaAhora: null, enlaceARegistro: false, cargando: false, pendientes: 0, recordada: undefined } as const;

describe("pestaña inicial de Correos", () => {
  it("con pendientes abre en Solicitudes aunque la última elegida fuera Registro", () => {
    expect(pestanaCorreos({ ...base, pendientes: 3, recordada: "registro" })).toBe("solicitudes");
  });
  it("sin pendientes y sin elección previa abre en Registro de correos", () => {
    expect(pestanaCorreos(base)).toBe("registro");
  });
  it("sin pendientes recuerda la última pestaña elegida", () => {
    expect(pestanaCorreos({ ...base, recordada: "solicitudes" })).toBe("solicitudes");
    expect(pestanaCorreos({ ...base, recordada: "registro" })).toBe("registro");
  });
  it("la pestaña pulsada en la visita manda, también con pendientes", () => {
    expect(pestanaCorreos({ ...base, pendientes: 2, elegidaAhora: "registro" })).toBe("registro");
  });
  it("un enlace a un correo del Registro abre Registro aunque haya pendientes", () => {
    expect(pestanaCorreos({ ...base, pendientes: 2, enlaceARegistro: true })).toBe("registro");
  });
  it("ignora valores guardados que no son una pestaña", () => {
    expect(normalizarPestanaCorreos({ pestana: "otra" })).toEqual({});
    expect(normalizarPestanaCorreos(null)).toEqual({});
    expect(normalizarPestanaCorreos({ pestana: "solicitudes", actualizadoEn: "2026-12-14T05:00:00.000Z" })).toEqual({ pestana: "solicitudes", actualizadoEn: "2026-12-14T05:00:00.000Z" });
  });
});
