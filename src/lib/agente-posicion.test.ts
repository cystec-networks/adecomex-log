import { describe, expect, it } from "vitest";
import { AGENTE_INICIAL, guardarCoordenadasAgente, limitarAgente, normalizarPosicionAgente, superaUmbralArrastre, ubicarAgente } from "./agente-posicion";
describe("posición del Agente", () => {
  const ventana = { ancho: 1093, alto: 504 };
  it("impide salir por cualquiera de los bordes", () => {
    expect(limitarAgente(-100, -50, 400, 472, ventana)).toEqual({ x: 8, y: 8 });
    expect(limitarAgente(2000, 1000, 400, 472, ventana)).toEqual({ x: 685, y: 24 });
  });
  it("restablece a la esquina original sin reducir la reserva de las tablas", () => {
    expect(ubicarAgente(AGENTE_INICIAL, 96, 64, ventana)).toEqual({ x: 981, y: 424 });
  });
  it("conserva la posición al guardar y adapta otra ventana", () => {
    const coordenadas = guardarCoordenadasAgente(200, 150, 96, 64, ventana);
    expect(ubicarAgente({ ...AGENTE_INICIAL, ...coordenadas }, 96, 64, ventana)).toEqual({ x: 200, y: 150 });
    const p = ubicarAgente({ ...AGENTE_INICIAL, ...coordenadas }, 96, 64, { ancho: 390, alto: 630 });
    expect(p.x).toBeGreaterThanOrEqual(8);
    expect(p.x + 96).toBeLessThanOrEqual(382);
  });
  it("normaliza preferencias corruptas y conserva el icono pequeño", () => {
    expect(normalizarPosicionAgente({ x: -2, y: Infinity, pequeno: true })).toEqual({ x: 0, y: null, pequeno: true });
  });
  it("distingue un clic de un arrastre a partir de 5 px", () => {
    expect(superaUmbralArrastre(3, 4)).toBe(false);
    expect(superaUmbralArrastre(5, 0)).toBe(false);
    expect(superaUmbralArrastre(6, 0)).toBe(true);
    expect(superaUmbralArrastre(4, 4)).toBe(true);
  });
});
