import { describe, expect, it } from "vitest";
import { combinarAuditoriasExpediente, etiquetaPruebaAuditoria } from "./auditoria-expediente";

const fila = (id: string, created_at: string, cambios: unknown = null) => ({ id, created_at, cambios });

describe("Bitácora del Expediente", () => {
  it("incluye la restauración de almacenamiento sin duplicar las seis líneas directas", () => {
    const directas = Array.from({ length: 6 }, (_, i) => fila(`directa-${i}`, `2026-12-06T01:2${i}:00Z`));
    const restaurada = fila("restaurada", "2026-12-06T01:24:11Z", { rutas: ["exp/1796497139830_Paquete.pdf"] });
    const resultado = combinarAuditoriasExpediente(directas, [restaurada, directas[0]!]);
    expect(resultado).toHaveLength(7);
    expect(resultado.some((f) => f.id === "restaurada")).toBe(true);
  });

  it("muestra la etiqueta de la prueba en sus cinco auditorías relacionadas", () => {
    const relacionadas = ["11f3db18-8a5f-43ef-9797-05110c62f866", "61a13cdc-dd98-4b18-aa24-facfd17ac78a", "e2aa9d45-fd70-415d-8ced-27632d2991f0", "06eb2384-49ec-4c4e-ab7c-bd3e7e248c58", "53477c6a-1a49-4f07-9e4e-f025c7545301"];
    const etiqueta = "Prueba de guardado de paquetes (05/12/2026)";
    const complementaria = fila("complementaria", "2026-12-06T01:24:33Z", { prueba: etiqueta, auditorias_relacionadas: relacionadas });
    for (const id of relacionadas) expect(etiquetaPruebaAuditoria(fila(id, "", null), [complementaria])).toBe(etiqueta);
    expect(etiquetaPruebaAuditoria(fila("otra", "", null), [complementaria])).toBeNull();
    expect(etiquetaPruebaAuditoria(complementaria, [complementaria])).toBe(etiqueta);
  });
});
