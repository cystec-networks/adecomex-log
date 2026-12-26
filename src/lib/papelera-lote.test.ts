import { describe, expect, it } from "vitest";
import { alternarSeleccionarTodo, auditoriaLote, estadoSeleccionarTodo, puedeConfirmarLote, resumenLote } from "./papelera-lote";

const filas = [
  { id: "a", etiqueta: "Gasto A", monto: 1000.1 },
  { id: "b", etiqueta: "Gasto B", monto: 250.25 },
  { id: "c", etiqueta: "Gasto C", monto: 10 },
];

describe("Papelera por lote", () => {
  it("«Seleccionar todo» marca solo lo visible y, si ya está todo, lo desmarca", () => {
    const visibles = ["a", "b"];
    expect([...alternarSeleccionarTodo(visibles, new Set(["c"]))]).toEqual(["a", "b"]);
    expect(alternarSeleccionarTodo(visibles, new Set(["a", "b"])).size).toBe(0);
    expect(estadoSeleccionarTodo(visibles, new Set(["a"]))).toBe("indeterminate");
    expect(estadoSeleccionarTodo(visibles, new Set(["a", "b"]))).toBe(true);
  });

  it("la confirmación cuenta y suma solo las filas elegidas que siguen a la vista", () => {
    const r = resumenLote(filas.slice(0, 2), new Set(["a", "b", "c"]));
    expect(r.cantidad).toBe(2);
    expect(r.suma).toBe(1250.35);
    expect(resumenLote([{ id: "x", etiqueta: "EXP-1" }], new Set(["x"])).suma).toBeNull();
  });

  it("el borrado definitivo exige escribir ELIMINAR; restaurar no", () => {
    expect(puedeConfirmarLote("eliminar", 2, "eliminar")).toBe(false);
    expect(puedeConfirmarLote("eliminar", 2, "ELIMINAR ")).toBe(false);
    expect(puedeConfirmarLote("eliminar", 2, "ELIMINAR")).toBe(true);
    expect(puedeConfirmarLote("eliminar", 0, "ELIMINAR")).toBe(false);
    expect(puedeConfirmarLote("restaurar", 1, "")).toBe(true);
  });

  it("deja una sola línea de Auditoría por lote con cantidad, suma y registros", () => {
    const linea = auditoriaLote({ accion: "eliminar", pestana: "Gastos", hechos: filas.slice(0, 2), fallidos: filas.slice(2) });
    expect(linea.accion).toBe("papelera_lote_eliminado");
    expect(linea.cambios.cantidad).toBe(2);
    expect(linea.cambios.suma_montos).toBe(1250.35);
    expect(linea.cambios.registros).toHaveLength(2);
    expect(linea.cambios.no_procesados).toEqual([{ id: "c", registro: "Gasto C", monto: 10 }]);
    expect(auditoriaLote({ accion: "restaurar", pestana: "Expedientes", hechos: [{ id: "x", etiqueta: "EXP-1" }], fallidos: [] }).accion).toBe("papelera_lote_restaurado");
  });
});
