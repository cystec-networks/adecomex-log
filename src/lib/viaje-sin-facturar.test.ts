import { describe, expect, it } from "vitest";
import { avisoViajeSinFacturar, cierreAvisoValido } from "./viaje-sin-facturar";

const base = { transporte_id: "t1", numero_viaje: "TR-000028", estado: "entregado", cantidad_viajes: 2, total_pedido: 32000, facturado_transporte: 20500, cierre_id: null };

describe("Aviso «Posible viaje sin facturar»", () => {
  it("avisa con el texto acordado cuando lo facturado no llega a viajes × precio", () => {
    const a = avisoViajeSinFacturar(base);
    expect(a?.falta).toBe(11500);
    expect(a?.texto).toBe("Posible viaje sin facturar: TR-000028 facturado RD$ 20,500.00 de RD$ 32,000.00 (2 viajes); faltan RD$ 11,500.00");
  });
  it("tolera hasta RD$ 1.00 y se cierra solo al completarse la facturación", () => {
    expect(avisoViajeSinFacturar({ ...base, facturado_transporte: 31999 })).toBeNull();
    expect(avisoViajeSinFacturar({ ...base, facturado_transporte: 31998.99 })).not.toBeNull();
    expect(avisoViajeSinFacturar({ ...base, total_pedido: 128000, facturado_transporte: 128301.92 })).toBeNull();
  });
  it("solo aplica a Transportes entregados", () => {
    expect(avisoViajeSinFacturar({ ...base, estado: "en_transito" })).toBeNull();
    expect(avisoViajeSinFacturar({ ...base, estado: "programado" })).toBeNull();
    expect(avisoViajeSinFacturar({ ...base, estado: "facturado" })).not.toBeNull();
  });
  it("no avisa sin total del pedido, sin nada facturado o si ya se cerró a mano", () => {
    expect(avisoViajeSinFacturar({ ...base, total_pedido: null })).toBeNull();
    expect(avisoViajeSinFacturar({ ...base, facturado_transporte: 0 })).toBeNull();
    expect(avisoViajeSinFacturar({ ...base, cierre_id: "c1" })).toBeNull();
  });
  it("exige motivo válido y nota cuando el motivo es «Otro»", () => {
    expect(cierreAvisoValido("precio_especial", "")).toBe(true);
    expect(cierreAvisoValido("viaje_cancelado", "")).toBe(true);
    expect(cierreAvisoValido("otro", " ")).toBe(false);
    expect(cierreAvisoValido("otro", "Acuerdo con el cliente")).toBe(true);
    expect(cierreAvisoValido("", "nota")).toBe(false);
  });
});
