import { describe, expect, it, vi } from "vitest";
import { esFalloModuloDinamico, importarModuloConReintento } from "./modulos-dinamicos";

describe("módulos dinámicos tras una publicación", () => {
  it("reconoce el chunk antiguo sin confundir un PDF o una red cualquiera", () => {
    expect(esFalloModuloDinamico(new Error("Failed to fetch dynamically imported module: /assets/pdf_viewer-old.js"))).toBe(true);
    expect(esFalloModuloDinamico(new Error("Importing a module script failed."))).toBe(true);
    expect(esFalloModuloDinamico(new Error("Invalid PDF structure"))).toBe(false);
    expect(esFalloModuloDinamico(new Error("Failed to fetch document"))).toBe(false);
  });

  it("reintenta una vez y entrega el módulo si la segunda carga funciona", async () => {
    const cargar = vi.fn()
      .mockRejectedValueOnce(new Error("Failed to fetch dynamically imported module: visor.js"))
      .mockResolvedValueOnce({ default: "visor" });
    await expect(importarModuloConReintento(cargar, 0)).resolves.toEqual({ default: "visor" });
    expect(cargar).toHaveBeenCalledTimes(2);
  });

  it("no repite errores ajenos a módulos y propaga el segundo fallo para reanudar tras recargar", async () => {
    const otro = vi.fn().mockRejectedValue(new Error("Invalid PDF structure"));
    await expect(importarModuloConReintento(otro, 0)).rejects.toThrow("Invalid PDF");
    expect(otro).toHaveBeenCalledTimes(1);
    const obsoleto = vi.fn().mockRejectedValue(new Error("Failed to fetch dynamically imported module: visor.js"));
    await expect(importarModuloConReintento(obsoleto, 0)).rejects.toThrow("dynamically imported");
    expect(obsoleto).toHaveBeenCalledTimes(2);
  });
});
