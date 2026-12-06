import { describe, expect, it, vi } from "vitest";
import { QueryClient } from "@tanstack/react-query";
const auth = vi.hoisted(() => ({ callback: null as null | ((event: string, session: { user: { id: string } } | null) => void) }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { auth: {
  onAuthStateChange: (callback: typeof auth.callback) => {
    auth.callback = callback;
    return { data: { subscription: { unsubscribe: () => undefined } } };
  },
} } }));
import { crearControlSesionCache, esConsultaArchivo, instalarLimpiezaCachePdf } from "./pdf-cache-sesion";

describe("PDF session and file lifecycle", () => {
  it("file query invalidations actually clear cache, including a restored identical file", async () => {
    const borrar = vi.fn(async () => true);
    vi.stubGlobal("window", { caches: { delete: borrar }, addEventListener: () => undefined, removeEventListener: () => undefined });
    vi.stubGlobal("localStorage", { getItem: () => "a", setItem: () => undefined, removeItem: () => undefined });
    const qc = new QueryClient();
    const detener = instalarLimpiezaCachePdf(qc);
    try {
      for (const clave of ["documentos", "documentos-papelera", "archivos-papelera"]) {
        qc.setQueryData([clave], ["existing"]);
        await qc.invalidateQueries({ queryKey: [clave] });
        await vi.waitFor(() => expect(borrar).toHaveBeenCalled());
      }
      await vi.waitFor(() => expect(borrar).toHaveBeenCalledTimes(3));
      auth.callback?.("SIGNED_IN", { user: { id: "b" } });
      await vi.waitFor(() => expect(borrar).toHaveBeenCalledTimes(4));
    } finally { detener(); qc.clear(); vi.unstubAllGlobals(); }
  });
  it("clears on logout", async () => {
    const limpiar = vi.fn(async () => undefined);
    await crearControlSesionCache(limpiar, "a")(null, "SIGNED_OUT");
    expect(limpiar).toHaveBeenCalledTimes(1);
  });
  it("clears when the authenticated user changes", async () => {
    const limpiar = vi.fn(async () => undefined);
    const cambiar = crearControlSesionCache(limpiar, "a");
    await cambiar("a", "TOKEN_REFRESHED");
    expect(limpiar).not.toHaveBeenCalled();
    await cambiar("b", "SIGNED_IN");
    expect(limpiar).toHaveBeenCalledTimes(1);
  });
  it("clears persisted bytes when starting without a session", async () => {
    const limpiar = vi.fn(async () => undefined);
    await crearControlSesionCache(limpiar, "old")(null, "INITIAL_SESSION");
    expect(limpiar).toHaveBeenCalledTimes(1);
  });
  it("invalidates for replacement, document trash and restored storage files", () => {
    expect(esConsultaArchivo(["documentos", "exp"])).toBe(true);
    expect(esConsultaArchivo(["documentos-papelera", "exp"])).toBe(true);
    expect(esConsultaArchivo(["archivos-papelera"])).toBe(true);
    expect(esConsultaArchivo(["archivos-sin-uso"])).toBe(true);
    expect(esConsultaArchivo(["my-roles"])).toBe(false);
  });
});