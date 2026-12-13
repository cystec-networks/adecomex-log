import { describe, expect, it } from "vitest";
import { resumenGlobo } from "./globo-notificaciones";

const avisos = (c: number, a: number, m: number) => [
  ...Array.from({ length: c }, () => ({ severity: "critica" as const })),
  ...Array.from({ length: a }, () => ({ severity: "alta" as const })),
  ...Array.from({ length: m }, () => ({ severity: "media" as const })),
];

describe("globo de notificaciones", () => {
  it("suma solo críticos y altos sin leer", () => {
    expect(resumenGlobo(avisos(2, 3, 40)).contador).toBe(5);
  });
  it("con solo medios el contador es 0 (sin globo)", () => {
    expect(resumenGlobo(avisos(0, 0, 7)).contador).toBe(0);
    expect(resumenGlobo([]).contador).toBe(0);
  });
  it("el desglose nombra las tres gravedades", () => {
    expect(resumenGlobo(avisos(2, 1, 40)).desglose).toBe("2 críticos · 1 alto · 40 medios sin leer");
    expect(resumenGlobo(avisos(1, 0, 1)).desglose).toBe("1 crítico · 0 altos · 1 medio sin leer");
  });
});
