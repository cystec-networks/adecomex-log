import { afterEach, describe, expect, it } from "vitest";
import {
  activarBloqueo, bloqueoActual, decisionReingreso, esperarReingreso, liberarBloqueo, motivoPorError, puedeBloquear,
  registrarInterfazSesion, textoMotivoCierre,
} from "./sesion-reingreso";
import {
  MINUTOS_MAXIMO, MINUTOS_MINIMO, TEXTO_AVISO_REINGRESO, normalizarMinutosInactividad, textoMotivoIngreso,
} from "./sesion-inactividad";

const bloqueo = { userId: "u1", email: "a@b.com", motivo: "inactividad" as const, en: 1, minutos: 60 };
afterEach(() => liberarBloqueo());

describe("entrar de nuevo sobre la misma pantalla", () => {
  it("solo el mismo usuario continúa; otro recibe la pantalla recargada", () => {
    expect(decisionReingreso("u1", "u1")).toBe("continuar");
    expect(decisionReingreso("u1", "u2")).toBe("recargar");
  });

  it("sin una pantalla del área interna abierta no hay bloqueo (se va al ingreso)", () => {
    expect(puedeBloquear()).toBe(false);
    expect(activarBloqueo(bloqueo)).toBe(false);
    expect(bloqueoActual()).toBeNull();
  });

  it("con pantalla abierta bloquea, hace esperar a las comprobaciones y las suelta al reingresar", async () => {
    const quitar = registrarInterfazSesion();
    expect(activarBloqueo(bloqueo)).toBe(true);
    let continuo = false;
    const espera = esperarReingreso().then(() => { continuo = true; });
    await Promise.resolve();
    expect(continuo).toBe(false);
    liberarBloqueo();
    await espera;
    expect(continuo).toBe(true);
    expect(bloqueoActual()).toBeNull();
    quitar();
  });

  it("un segundo cierre no cambia el motivo ya mostrado", () => {
    const quitar = registrarInterfazSesion();
    activarBloqueo(bloqueo);
    activarBloqueo({ ...bloqueo, motivo: "caducada" });
    expect(bloqueoActual()?.motivo).toBe("inactividad");
    quitar();
  });

  it("muestra el motivo del cierre", () => {
    expect(textoMotivoCierre("inactividad", 60)).toBe("Tu sesión se cerró tras 60 minutos sin actividad.");
    expect(textoMotivoCierre("caducada")).toContain("caducó");
    expect(textoMotivoCierre("error_renovacion")).toContain("renovar");
    expect(textoMotivoIngreso("caducada", 60)).toContain("caducó");
  });

  it("distingue sesión caducada de renovación rechazada", () => {
    expect(motivoPorError({ nombre: "AuthSessionMissingError", mensaje: "Auth session missing!" })).toBe("caducada");
    expect(motivoPorError({ nombre: "AuthApiError", mensaje: "session_not_found (403)" })).toBe("caducada");
    expect(motivoPorError({ nombre: "AuthApiError", mensaje: "Invalid Refresh Token: Already Used" })).toBe("error_renovacion");
    expect(motivoPorError({ nombre: "AuthSessionMissingError" }, true)).toBe("error_renovacion");
  });
});

describe("aviso y tiempo configurable", () => {
  it("el aviso ya no dice que se pierde lo no guardado", () => {
    expect(TEXTO_AVISO_REINGRESO).toBe("Podrás volver a entrar sin perder tu pantalla.");
  });

  it("valor inicial 60 y solo enteros dentro del rango", () => {
    expect(normalizarMinutosInactividad(null)).toBe(60);
    expect(normalizarMinutosInactividad("")).toBe(60);
    expect(normalizarMinutosInactividad("45")).toBe(45);
    expect(normalizarMinutosInactividad(String(MINUTOS_MINIMO))).toBe(MINUTOS_MINIMO);
    expect(normalizarMinutosInactividad(String(MINUTOS_MAXIMO))).toBe(MINUTOS_MAXIMO);
    expect(normalizarMinutosInactividad("2")).toBe(60);
    expect(normalizarMinutosInactividad("9999")).toBe(60);
    expect(normalizarMinutosInactividad("abc")).toBe(60);
  });
});
