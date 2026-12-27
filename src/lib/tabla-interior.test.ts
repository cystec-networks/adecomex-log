import { describe, expect, it } from "vitest";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

/**
 * Fixed-column standard for tables inside records and forms (`TablaInterior`):
 * every adopter names its scroll region, fixes an identifying column, and never
 * nests a second scroll box or the old sticky header inside the piece.
 */
const RAIZ = join(process.cwd(), "src");
const archivos = (dir: string): string[] => readdirSync(dir).flatMap((n) => {
  const ruta = join(dir, n);
  return statSync(ruta).isDirectory() ? archivos(ruta) : /\.tsx$/.test(n) ? [ruta] : [];
});
const bloques = archivos(RAIZ)
  .filter((ruta) => !ruta.endsWith("tabla-interior.tsx"))
  .flatMap((ruta) => {
    const texto = readFileSync(ruta, "utf8");
    return [...texto.matchAll(/<TablaInterior\b[\s\S]*?<\/TablaInterior>/g)].map((m) => ({ ruta: ruta.slice(RAIZ.length + 1), bloque: m[0] }));
  });

describe("tablas interiores con columnas fijas", () => {
  it("hay tablas que adoptan la pieza, incluida Detalle de mercancía", () => {
    expect(bloques.length).toBeGreaterThanOrEqual(15);
    expect(bloques.some((b) => b.bloque.includes('nombre="Detalle de mercancía"'))).toBe(true);
  });
  it.each(bloques.map((b) => [`${b.ruta} · ${/nombre="([^"]+)"/.exec(b.bloque)?.[1] ?? "sin nombre"}`, b.bloque] as const))("%s", (_nombre, bloque) => {
    expect(bloque).toMatch(/^<TablaInterior nombre="[^"]+"/);
    // Identifying cell in the header and in the rows.
    expect((bloque.match(/data-tabla-id/g) ?? []).length).toBeGreaterThanOrEqual(2);
    expect(bloque).not.toMatch(/sticky-table-header|overflow-(x-)?auto/);
    // Totals in a footer keep their identifying label fixed too.
    const pie = /<tfoot>[\s\S]*?<\/tfoot>/.exec(bloque)?.[0];
    if (pie) expect(pie).toContain("data-tabla-id");
  });
  it("Detalle de mercancía fija producto y acciones, con totales al pie", () => {
    const b = bloques.find((x) => x.bloque.includes('nombre="Detalle de mercancía"'))?.bloque ?? "";
    expect(b).toContain(" alto");
    expect((b.match(/data-tabla-acciones/g) ?? []).length).toBe(3);
    expect(b).toMatch(/<tfoot>[\s\S]*data-tabla-id[^>]*>Totales/);
  });
});
