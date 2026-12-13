import { describe, expect, it } from "vitest";
import { COLUMNAS_CXP, alternarColumnaCxp, columnasVisiblesCxp, normalizarColumnasCxp } from "./cxp-columnas";

describe("columnas de Cuentas por Pagar", () => {
  it("quien nunca eligió ve ocultas RNC, Categoría y Pagado, y el resto visible", () => {
    const pref = normalizarColumnasCxp(null);
    expect(pref.ocultas).toEqual(["rnc", "categoria", "pagado"]);
    expect(columnasVisiblesCxp(pref)).toEqual(["numero_factura", "ncf", "total", "saldo", "fecha", "vencimiento", "estado"]);
    expect(pref.actualizadoEn).toBeUndefined();
  });

  it("respeta la elección guardada, incluso mostrar todas, y descarta columnas desconocidas", () => {
    expect(columnasVisiblesCxp(normalizarColumnasCxp({ ocultas: [] }))).toEqual([...COLUMNAS_CXP]);
    expect(normalizarColumnasCxp({ ocultas: ["saldo", "inventada", 3] }).ocultas).toEqual(["saldo"]);
  });

  it("mostrar u ocultar una columna cambia solo esa y fecha la elección", () => {
    const ahora = new Date("2026-12-13T18:00:00Z");
    const con = alternarColumnaCxp(normalizarColumnasCxp(null), "rnc", true, ahora);
    expect(con.ocultas).toEqual(["categoria", "pagado"]);
    expect(con.actualizadoEn).toBe("2026-12-13T18:00:00.000Z");
    expect(alternarColumnaCxp(con, "estado", false, ahora).ocultas).toEqual(["categoria", "pagado", "estado"]);
  });
});
