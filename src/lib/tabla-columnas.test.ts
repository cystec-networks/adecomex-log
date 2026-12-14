import { describe, expect, it } from "vitest";
import { alternarColumnaTabla, columnasVisiblesTabla, normalizarColumnasTabla, restablecerColumnasTabla, type ColumnaTabla } from "./tabla-columnas";

const COLS = [
  { id: "secuencia", etiqueta: "Secuencia", fija: true },
  { id: "fecha", etiqueta: "Fecha" },
  { id: "categoria", etiqueta: "Categoría", ocultaInicio: true },
  { id: "monto", etiqueta: "Monto" },
  { id: "acciones", etiqueta: "Acciones", fija: true },
] as const satisfies readonly ColumnaTabla[];
const ahora = new Date("2026-12-14T03:00:00Z");

describe("columnas de la zona común de tabla", () => {
  it("quien nunca eligió ve las columnas iniciales y no queda fechado", () => {
    const pref = normalizarColumnasTabla(COLS, null);
    expect(pref).toEqual({ ocultas: ["categoria"] });
    expect(columnasVisiblesTabla(COLS, pref)).toEqual(["secuencia", "fecha", "monto", "acciones"]);
  });

  it("las columnas fijas no se pueden ocultar, ni al guardar ni al leer", () => {
    const pref = alternarColumnaTabla(COLS, normalizarColumnasTabla(COLS, null), "acciones", false, ahora);
    expect(pref.ocultas).toEqual(["categoria"]);
    expect(normalizarColumnasTabla(COLS, { ocultas: ["secuencia", "acciones", "monto", "inventada", 3] }).ocultas).toEqual(["monto"]);
    expect(columnasVisiblesTabla(COLS, { ocultas: ["secuencia" as never, "monto"] })).toEqual(["secuencia", "fecha", "categoria", "acciones"]);
  });

  it("ocultar o mostrar cambia solo esa columna y fecha la elección", () => {
    const sin = alternarColumnaTabla(COLS, normalizarColumnasTabla(COLS, null), "fecha", false, ahora);
    expect(sin).toEqual({ ocultas: ["fecha", "categoria"], actualizadoEn: "2026-12-14T03:00:00.000Z" });
    expect(alternarColumnaTabla(COLS, sin, "categoria", true, ahora).ocultas).toEqual(["fecha"]);
  });

  it("una elección guardada de mostrar todas se respeta y restablecer vuelve a las iniciales", () => {
    expect(normalizarColumnasTabla(COLS, { ocultas: [], actualizadoEn: "2026-12-14T03:00:00.000Z" }).ocultas).toEqual([]);
    expect(restablecerColumnasTabla(COLS, ahora)).toEqual({ ocultas: ["categoria"], actualizadoEn: "2026-12-14T03:00:00.000Z" });
  });
});
