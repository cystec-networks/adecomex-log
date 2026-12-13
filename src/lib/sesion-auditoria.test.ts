import { describe, expect, it, vi } from "vitest";
import {
  describirNavegador, encolarCierre, enviarCierresPendientes, filaDeCierre, leerPendientes, registrarCierre,
  type RegistroCierre,
} from "./sesion-auditoria";

function almacen() {
  const datos = new Map<string, string>();
  return {
    getItem: (k: string) => datos.get(k) ?? null,
    setItem: (k: string, v: string) => { datos.set(k, v); },
    removeItem: (k: string) => { datos.delete(k); },
  };
}
const registro = (extra: Partial<RegistroCierre> = {}): RegistroCierre => ({
  usuarioId: "u1", en: "2026-12-13T02:00:00.000Z", motivo: "caducada", navegador: "Chrome 158 en Windows",
  pantalla: "/expedientes", alcance: "navegador", version: "commit:abc1234", ...extra,
});

describe("registro de cierres de sesión", () => {
  it("describe navegador y equipo", () => {
    expect(describirNavegador("Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36")).toBe("Chrome 158 en Windows");
    expect(describirNavegador("Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Mobile Safari/537.36")).toBe("Chrome 158 en Android");
    expect(describirNavegador("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Safari/605.1.15")).toBe("Safari 17 en macOS");
    expect(describirNavegador("Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36 Edg/130.0.0.0")).toBe("Edge 130 en Windows");
  });

  it("el renglón lleva usuario, hora, motivo, navegador y versión, sin contenido de la pantalla", () => {
    const fila = filaDeCierre(registro({ motivo: "inactividad", minutos_sin_actividad: 60 }), false);
    expect(fila).toMatchObject({ entidad: "sesion", accion: "cierre_sesion", usuario_id: "u1", entidad_id: null });
    expect(fila.cambios).toEqual({
      motivo: "inactividad", en: "2026-12-13T02:00:00.000Z", navegador: "Chrome 158 en Windows", pantalla: "/expedientes",
      alcance: "navegador", version: "commit:abc1234", registrado_despues: false, minutos_sin_actividad: 60,
    });
  });

  it("si no se puede escribir, queda pendiente en el navegador", async () => {
    const a = almacen();
    const insertar = vi.fn().mockResolvedValue({ error: new Error("401") });
    expect(await registrarCierre(registro(), insertar, { almacen: a })).toBe("pendiente");
    expect(leerPendientes(a)).toHaveLength(1);
    const ok = vi.fn().mockResolvedValue({ error: null });
    expect(await registrarCierre(registro(), ok, { almacen: a })).toBe("registrado");
    expect(leerPendientes(a)).toHaveLength(1);
  });

  it("una escritura lenta que al final llega no deja el cierre pendiente (no se anota dos veces)", async () => {
    const a = almacen();
    let terminar: (v: { error: unknown }) => void = () => {};
    const lenta = vi.fn(() => new Promise<{ error: unknown }>((r) => { terminar = r; }));
    expect(await registrarCierre(registro(), lenta, { almacen: a, plazoMs: 5 })).toBe("pendiente");
    expect(leerPendientes(a)).toHaveLength(1);
    terminar({ error: null });
    await new Promise((r) => setTimeout(r, 0));
    expect(leerPendientes(a)).toHaveLength(0);
  });

  it("al volver a entrar se anotan solo los cierres de ese usuario, con su hora original", async () => {
    const a = almacen();
    encolarCierre(registro(), a);
    encolarCierre(registro({ usuarioId: "u2" }), a);
    const insertar = vi.fn().mockResolvedValue({ error: null });
    expect(await enviarCierresPendientes("u1", insertar, a)).toBe(1);
    expect(insertar.mock.calls[0]?.[0]).toMatchObject({ usuario_id: "u1", cambios: { en: "2026-12-13T02:00:00.000Z", registrado_despues: true } });
    expect(leerPendientes(a).map((r) => r.usuarioId)).toEqual(["u2"]);
  });

  it("si el envío falla, el cierre sigue pendiente", async () => {
    const a = almacen();
    encolarCierre(registro(), a);
    expect(await enviarCierresPendientes("u1", vi.fn().mockResolvedValue({ error: new Error("red") }), a)).toBe(0);
    expect(leerPendientes(a)).toHaveLength(1);
  });
});
