import { describe, expect, it } from "vitest";
import { elegirPreferenciaSincronizada } from "./preferencias-cuenta";

type PreferenciaPrueba = { valor: string; actualizadoEn?: string };
const normalizar = (valor: unknown): PreferenciaPrueba => {
  const registro = valor && typeof valor === "object" ? valor as Partial<PreferenciaPrueba> : {};
  return { valor: typeof registro.valor === "string" ? registro.valor : "inicial", ...(typeof registro.actualizadoEn === "string" ? { actualizadoEn: registro.actualizadoEn } : {}) };
};

describe("Sincronización de preferencias", () => {
  it("migra la configuración local cuando la cuenta todavía no tiene una", () => {
    const local: PreferenciaPrueba = { valor: "local" };
    expect(elegirPreferenciaSincronizada(local, null, normalizar)).toEqual({ valor: local, subir: true });
  });
  it("conserva y vuelve a subir una copia local más reciente guardada sin conexión", () => {
    const local = { valor: "local", actualizadoEn: "2026-12-06T10:00:00.000Z" };
    const remota = { valor: "cuenta", actualizadoEn: "2026-12-06T09:00:00.000Z" };
    expect(elegirPreferenciaSincronizada(local, remota, normalizar)).toEqual({ valor: local, subir: true });
  });
  it("usa la configuración de la cuenta cuando es la más reciente", () => {
    const local = { valor: "local", actualizadoEn: "2026-12-06T09:00:00.000Z" };
    const remota = { valor: "cuenta", actualizadoEn: "2026-12-06T10:00:00.000Z" };
    expect(elegirPreferenciaSincronizada(local, remota, normalizar)).toEqual({ valor: remota, subir: false });
  });
});
