import { describe, expect, it, vi } from "vitest";

vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));
vi.mock("sonner", () => ({ toast: { loading: vi.fn(), success: vi.fn(), warning: vi.fn(), dismiss: vi.fn() } }));

import { clasificarErrorSesion, verificarSesion } from "./sesion-verificacion";

const usuario = { id: "u1" } as any;
const red = Object.assign(new Error("Failed to fetch"), { name: "AuthRetryableFetchError", status: 0 });
const sinSesion = Object.assign(new Error("Auth session missing!"), { name: "AuthSessionMissingError", status: 400 });
const noEsperar = async () => {};

describe("verificación de sesión", () => {
  it("distingue fallo de red de sesión inválida", () => {
    expect(clasificarErrorSesion(red)).toBe("red");
    expect(clasificarErrorSesion({ name: "AuthApiError", status: 503 })).toBe("red");
    expect(clasificarErrorSesion(new TypeError("Failed to fetch"))).toBe("red");
    expect(clasificarErrorSesion(sinSesion)).toBe("sesion");
    expect(clasificarErrorSesion({ name: "AuthApiError", status: 403, message: "session_not_found" })).toBe("sesion");
  });

  it("reintenta ante fallos de red y continúa cuando vuelve la conexión", async () => {
    const getUser = vi.fn()
      .mockResolvedValueOnce({ data: { user: null }, error: red })
      .mockResolvedValueOnce({ data: { user: null }, error: red })
      .mockResolvedValueOnce({ data: { user: usuario }, error: null });
    const alReintentar = vi.fn();
    const r = await verificarSesion({ getUser, getSession: vi.fn() }, { esperar: noEsperar, alReintentar });
    expect(r).toEqual({ estado: "ok", user: usuario, sinConexion: false });
    expect(getUser).toHaveBeenCalledTimes(3);
    expect(alReintentar).toHaveBeenCalledTimes(1);
  });

  it("sin red persistente no expulsa: conserva la sesión guardada", async () => {
    const getUser = vi.fn().mockResolvedValue({ data: { user: null }, error: red });
    const getSession = vi.fn().mockResolvedValue({ data: { session: { user: usuario } }, error: null });
    const r = await verificarSesion({ getUser, getSession }, { esperar: noEsperar });
    expect(r).toEqual({ estado: "ok", user: usuario, sinConexion: true });
    expect(getUser).toHaveBeenCalledTimes(4);
  });

  it("sin red y sin poder leer la sesión, mantiene al usuario ya verificado en la pestaña", async () => {
    const getUser = vi.fn().mockRejectedValue(new TypeError("Failed to fetch"));
    const getSession = vi.fn().mockResolvedValue({ data: { session: null }, error: red });
    expect(await verificarSesion({ getUser, getSession }, { esperar: noEsperar, usuarioPrevio: usuario }))
      .toEqual({ estado: "ok", user: usuario, sinConexion: true });
    expect(await verificarSesion({ getUser, getSession }, { esperar: noEsperar }))
      .toEqual({ estado: "sin-conexion" });
  });

  it("una sesión realmente inválida va al ingreso sin reintentos", async () => {
    const getUser = vi.fn().mockResolvedValue({ data: { user: null }, error: sinSesion });
    const r = await verificarSesion({ getUser, getSession: vi.fn() }, { esperar: noEsperar });
    expect(r).toMatchObject({ estado: "sin-sesion", detalle: { nombre: "AuthSessionMissingError" } });
    expect(getUser).toHaveBeenCalledTimes(1);
  });
});
