import { describe, it, expect } from "vitest";
import { avisoVigente, colocarBurbuja, elegirAvisoAgente, mensajesAgenteActivos, puedeAnimarAgente, puedeMostrarAviso, seSolapan } from "./agente-aviso";
import type { Reminder } from "./reminders-reglas";

const aviso: Reminder = { id: "correo:1", kind: "solicitud_correo_pendiente", severity: "critica", title: "Solicitud pendiente en Correos", detail: "", href: "/expedientes/correo", createdAt: "2026-12-26" };
describe("avisos discretos del Agente", () => {
  it("permite el saludo solo con pestaña activa e interruptor encendido", () => {
    expect(puedeAnimarAgente(true, false, true)).toBe(true);
    expect(puedeAnimarAgente(true, false, false)).toBe(false);
    expect(puedeAnimarAgente(false, false, true)).toBe(false);
  });
  it("reducir movimiento impide el saludo incluso con avisos", () => {
    expect(puedeAnimarAgente(true, true, true)).toBe(false);
  });
  it("sin avisos reales no muestra nada", () => expect(elegirAvisoAgente([], [])).toBeNull());
  it("reutiliza texto y destino del aviso existente", () => expect(elegirAvisoAgente([aviso], [])).toEqual({ id: aviso.id, texto: aviso.title, href: aviso.href }));
  it("reutiliza la regla de viaje entregado y parcialmente facturado", () => {
    expect(elegirAvisoAgente([], [{ transporte_id: "tr1", numero_viaje: "TR-1", estado: "entregado", total_pedido: 100, facturado_transporte: 50 }])?.texto).toBe("Posible viaje sin facturar: TR-1");
    expect(elegirAvisoAgente([], [{ transporte_id: "tr1", numero_viaje: "TR-1", estado: "entregado", total_pedido: 100, facturado_transporte: 100 }])).toBeNull();
  });
  it("prioriza críticos sobre medios", () => expect(elegirAvisoAgente([{ ...aviso, id: "medio", severity: "media" }, aviso], [])?.id).toBe(aviso.id));
  it("activado por defecto y apagado solo por decisión expresa", () => { expect(mensajesAgenteActivos(null)).toBe(true); expect(mensajesAgenteActivos(false)).toBe(false); });
  it("una sola vez por sesión, incluso después de cerrar", () => { const a = elegirAvisoAgente([aviso], []); expect(puedeMostrarAviso(true, false, a)).toBe(true); expect(puedeMostrarAviso(true, true, a)).toBe(false); });
  it("apagado no muestra mensajes", () => expect(puedeMostrarAviso(false, false, elegirAvisoAgente([aviso], []))).toBe(false));
  it("caduca exactamente a los ocho segundos con tiempo simulado", () => { expect(avisoVigente(1000, 8999)).toBe(true); expect(avisoVigente(1000, 9000)).toBe(false); });
  it("se coloca al lado del icono sin invadir botones", () => {
    const b = { x: 700, y: 440, width: 200, height: 30 };
    const r = colocarBurbuja({ x: 997, y: 440, width: 48, height: 48 }, { ancho: 1093, alto: 504 }, [b]);
    expect(r).not.toBeNull(); expect(seSolapan(r!, b)).toBe(false);
  });
  it("no aparece si no hay lugar seguro, sin crear espacio en la tabla", () => expect(colocarBurbuja({ x: 100, y: 100, width: 48, height: 48 }, { ancho: 390, alto: 630 }, [{ x: 0, y: 0, width: 390, height: 630 }])).toBeNull());
});