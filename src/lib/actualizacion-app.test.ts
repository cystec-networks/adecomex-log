import { describe, expect, it, vi } from "vitest";
import { hayNuevaVersion, identificadorVersionHtml, recargarAplicacion, registrarPreparacionRecarga } from "./actualizacion-app";

describe("detección de una publicación nueva", () => {
  it("usa el commit presente en el HTML publicado", () => {
    const html = '<html><head><script data-commit-sha="2ed782443e3153ae83b523a7ca318e79c492858a"></script></head></html>';
    expect(identificadorVersionHtml(html)).toBe("commit:2ed782443e3153ae83b523a7ca318e79c492858a");
  });
  it("conserva el bundle principal como alternativa y solo avisa ante un cambio real", () => {
    const actual = identificadorVersionHtml('<script type="module" src="/assets/index-CA6Q3cZu.js"></script>');
    const nueva = identificadorVersionHtml('<script type="module" src="/assets/index-Nuevo123.js"></script>');
    expect(actual).toBe("bundle:/assets/index-CA6Q3cZu.js");
    expect(hayNuevaVersion(actual, nueva)).toBe(true);
    expect(hayNuevaVersion(actual, actual)).toBe(false);
    expect(hayNuevaVersion(null, nueva)).toBe(false);
  });
  it("una recarga manual usa el destino preparado por el visor local", async () => {
    const assign = vi.fn();
    const reload = vi.fn();
    vi.stubGlobal("window", { location: { assign, reload } });
    const limpiar = registrarPreparacionRecarga(async () => "/visor?modo=local&id=nuevo");
    try {
      await recargarAplicacion();
      expect(assign).toHaveBeenCalledWith("/visor?modo=local&id=nuevo");
      expect(reload).not.toHaveBeenCalled();
    } finally {
      limpiar();
      vi.unstubAllGlobals();
    }
  });
});
