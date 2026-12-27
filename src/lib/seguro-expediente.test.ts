import { describe, expect, it } from "vitest";
import {
  describirCambioSeguro, modoSeguroVisible, montoSeguroPorTasa, normalizarTasaSeguro, seguroDefinido, seguroEfectivo, TASA_SEGURO_INICIAL,
} from "./seguro-expediente";
import { calcImpuestosLinea } from "./impuestos";

describe("seguro del Expediente en tres modos", () => {
  it("% del FOB: el monto sigue al Total FOB con la tasa del Expediente", () => {
    const exp = { seguro_modo: "porcentaje", seguro_tasa: 0.3, seguro: 999 };
    expect(seguroEfectivo(exp, 10000)).toBe(30);
    expect(seguroEfectivo(exp, 25000)).toBe(75);
    expect(montoSeguroPorTasa(77946.6, 2)).toBe(1558.93);
  });
  it("la tasa inicial es 2 % y solo se aceptan tasas entre 0 y 100", () => {
    expect(TASA_SEGURO_INICIAL).toBe(2);
    expect(normalizarTasaSeguro("0.30")).toBe(0.3);
    expect(normalizarTasaSeguro("")).toBe(2);
    expect(normalizarTasaSeguro("150")).toBe(2);
    expect(normalizarTasaSeguro("-1")).toBe(2);
  });
  it("monto fijo: no se recalcula aunque cambie el FOB", () => {
    const exp = { seguro_modo: "fijo", seguro_tasa: 2, seguro: "303.40" };
    expect(seguroEfectivo(exp, 10000)).toBe(303.4);
    expect(seguroEfectivo(exp, 90000)).toBe(303.4);
  });
  it("sin seguro: cero explícito y definido, distinto de «no calculado»", () => {
    expect(seguroEfectivo({ seguro_modo: "sin_seguro", seguro: 500, seguro_tasa: 2 }, 10000)).toBe(0);
    expect(seguroDefinido({ seguro_modo: "sin_seguro" })).toBe(true);
    expect(seguroDefinido({ seguro_modo: null, seguro: null })).toBe(false);
    expect(modoSeguroVisible({ seguro_modo: null, seguro: null })).toBeNull();
  });
  it("Expedientes anteriores sin modo conservan su monto guardado", () => {
    expect(seguroEfectivo({ seguro: 151.7 }, 38973.3)).toBe(151.7);
    expect(modoSeguroVisible({ seguro: 151.7 })).toBe("fijo");
    expect(seguroEfectivo({ seguro: null }, 38973.3)).toBe(0);
  });
  it("el mismo seguro da el mismo CIF e impuestos en cualquier pantalla", () => {
    const exp = { seguro_modo: "porcentaje", seguro_tasa: 2 };
    const seguro = seguroEfectivo(exp, 10000);
    const linea = calcImpuestosLinea(10000, 10000, seguro, 500, 0, 20, false, 0, 18, false);
    expect(seguro).toBe(200);
    expect(linea.cifLinea).toBe(10700);
    expect(linea.gravamen).toBeCloseTo(2140, 2);
  });
  it("la Auditoría describe el cambio de modo y de tasa", () => {
    expect(describirCambioSeguro({ modo_anterior: "porcentaje", tasa_anterior: 2, monto_anterior: 200, modo: "porcentaje", tasa: 0.3, monto: 30 }))
      .toBe("Seguro: % del FOB (2 %) → % del FOB (0.3 %)");
    expect(describirCambioSeguro({ modo_anterior: null, monto_anterior: 151.7, modo: "sin_seguro", monto: 0 }))
      .toBe("Seguro: monto guardado (US$ 151.70) → Sin seguro");
  });
});
