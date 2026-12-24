import { describe, expect, it } from "vitest";
import { baseTransporteLegado, sumarCargosActivos, ventaDelViaje, type TarifaCliente } from "./transporte-tarifa";
import { facturacionTransporte } from "./transporte-facturacion";
import { gananciaPorTransporte } from "./transporte-ganancia";
const tarifa: TarifaCliente = { id: "normal", cliente_id: "pinturas", origen: "CAUCEDO", destino: "PINTURAS", desde: "2026-07-06", precio: 16037.74, precio_comprobante: 16000, activo: true, tipo_servicio: "normal" };
const viaje = { cliente_id: "pinturas", origen: "CAUCEDO", destino: "PINTURAS", fecha_salida: "2026-12-09", cantidad_viajes: 9, precio_viaje: 16000 };
describe("tarifa de venta por ruta y fecha, sin cambiar el comprobante", () => {
  it("TR-000083 completo sin el cargo retirado", () => {
    const venta = ventaDelViaje(viaje, [tarifa]);
    expect(venta.total).toBe(144339.66);
    expect(facturacionTransporte({ totalBase: venta.total, facturado: 64150.96 + 80188.70 }).saldo).toBe(0);
    expect(viaje.precio_viaje).toBe(16000);
  });
  it("conserva el cargo original retirado sin duplicar la tarifa", () => {
    const original = { monto: 339.66, retirado_en: "2026-12-24T20:15:28Z" };
    expect(sumarCargosActivos([original])).toBe(0);
    expect(sumarCargosActivos([original, { monto: 50, retirado_en: null }])).toBe(50);
    expect(original.monto).toBe(339.66);
  });
  it("rige desde el 06/07/2026, nunca antes", () => {
    expect(ventaDelViaje({ ...viaje, fecha_salida: "2026-07-05" }, [tarifa]).total).toBe(144000);
    expect(ventaDelViaje({ ...viaje, fecha_salida: "2026-07-06" }, [tarifa]).total).toBe(144339.66);
  });
  it("otra ruta, otro cliente o sin fecha conserva el comprobante", () => {
    for (const cambio of [{ destino: "OTRO" }, { cliente_id: "otro" }, { fecha_salida: null }])
      expect(ventaDelViaje({ ...viaje, ...cambio }, [tarifa]).total).toBe(144000);
  });
  it("TR-000077 exportación con medio viaje conserva RD$ 24,000", () => {
    const venta = ventaDelViaje({ ...viaje, precio_viaje: 24000, cantidad_viajes: 1, observaciones: "Exportación 16,000 más 8,000 de medio viaje" }, [tarifa]);
    expect(venta.total).toBe(24000);
    expect(venta.servicio).toBe("medio_viaje");
    expect(venta.aviso).toBe("Sin tarifa ajustada");
  });
  it("precio desconocido conserva el comprobante con aviso, nunca ajusta en silencio", () => {
    const venta = ventaDelViaje({ ...viaje, precio_viaje: 18000 }, [tarifa]);
    expect(venta.total).toBe(162000);
    expect(venta.aviso).toBe("Sin tarifa ajustada");
  });
  it("un servicio exportación no toma la tarifa normal aunque el precio sea igual", () => {
    const venta = ventaDelViaje({ ...viaje, tipo_servicio_venta: "exportacion" }, [tarifa]);
    expect(venta.total).toBe(144000);
    expect(venta.aviso).toBe("Sin tarifa ajustada");
  });
  it("elige la vigencia más reciente sin cambiar una fecha anterior", () => {
    const futura = { ...tarifa, id: "futura", desde: "2027-01-01", precio: 17000 };
    expect(ventaDelViaje(viaje, [futura, tarifa]).precio).toBe(16037.74);
    expect(ventaDelViaje({ ...viaje, fecha_salida: "2027-01-01" }, [tarifa, futura]).precio).toBe(17000);
  });
  it("79 viajes: venta y ganancia suben RD$ 2,981.46 sin cambiar el costo", () => {
    const venta = ventaDelViaje({ ...viaje, cantidad_viajes: 79 }, [tarifa]).total!;
    const costo = 1264000 * 0.92;
    expect(venta).toBe(1266981.46);
    expect(Math.round((venta - 1264000) * 100) / 100).toBe(2981.46);
    expect(Math.round((venta - costo) * 100) / 100).toBe(104101.46);
    expect(((venta - costo) / venta * 100).toFixed(2)).toBe("8.22");
  });
  it("Flete/Ganancia del listado cambian, neto del transportista no", () => {
    const trs = [{ ...viaje, id: "83" }];
    const solicitudes = [{ id: "s", transporte_id: "83", cantidad_viajes: 9, precio_viaje: 16000, porcentaje_margen: 8, descuento_cxc: 4500, moneda: "DOP" }];
    const antes = gananciaPorTransporte(trs, solicitudes).get("83")!;
    const despues = gananciaPorTransporte(trs, solicitudes, [tarifa]).get("83")!;
    expect(antes.montoFacturar).toBe(144000);
    expect(despues.montoFacturar).toBe(144339.66);
    expect(despues.ganancia).toBe(11859.66);
    expect(despues.netoPagar).toBe(antes.netoPagar);
    expect(despues.descuentoCxc).toBe(antes.descuentoCxc);
  });
  it("no inventa un total si faltan viajes", () => {
    expect(ventaDelViaje({ ...viaje, cantidad_viajes: null }, [tarifa]).total).toBeNull();
  });
});
describe("factura antigua: base del transporte sin gestión ni ITBIS", () => {
  it("TR-000035 cuenta 16,000, no 26,030", () => {
    expect(baseTransporteLegado([{ tipo_concepto: "gestion_aduanal", valor: 8500 }, { tipo_concepto: "otros", valor: 16000 }])).toBe(16000);
  });
  it("reconoce gestión por descripción si falta el tipo", () => {
    expect(baseTransporteLegado([{ descripcion: "Servicios de gestión aduanal (gravado)", valor: 8500 }, { descripcion: "Transporte", valor: 14000 }])).toBe(14000);
  });
  it("sin renglones mantiene explícitamente la falta de evidencia", () => {
    expect(baseTransporteLegado([])).toBeNull();
  });
});