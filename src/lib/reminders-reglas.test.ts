import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { construirRecordatorios, ESTADOS_ABIERTOS, severidadPinDga, severidadPlazoPresentacion, type DatosRecordatorios, type ExpedienteRecordatorio } from "./reminders-reglas";
import { claveLeido, estaLeido, mapaLeidos } from "./reminders-leidos";
import { hoyRD } from "./dates";

// Lunes 14/12/2026, 11:00 en Santo Domingo.
const AHORA = new Date("2026-12-14T15:00:00Z");
const PLAZOS = [{ codigo: "1", nombre: "Consumo", dias: 10 }];
const exp = (cambios: Partial<ExpedienteRecordatorio>): ExpedienteRecordatorio => ({
  id: "e1", numero: "202612I001", estado: "en_transito", updated_at: "2026-12-14T12:00:00Z", fecha_compromiso: null, fecha_llegada_real: null,
  regimen_aduanero: "Consumo", plazo_presentar_override: null, fecha_presentacion_real: null, liq_siga_termino_at: null, liq_siga_fecha_pago: null,
  cliente: { nombre: "Cliente SRL" }, ...cambios,
});
const avisos = (d: DatosRecordatorios) => construirRecordatorios({ plazos: PLAZOS, ...d }, new Date(), hoyRD());

beforeEach(() => { vi.useFakeTimers(); vi.setSystemTime(AHORA); });
afterEach(() => { vi.useRealTimers(); });

describe("estados cerrados", () => {
  it("abiertos son los anteriores a Despachado", () => {
    expect(ESTADOS_ABIERTOS).toEqual(["digitar", "en_transito", "manifestado", "presentar", "verificar"]);
  });
  it("Despachado, Entregado, Facturado y Completado no generan avisos operativos", () => {
    for (const estado of ["despachado", "entregado", "facturar", "completado"]) {
      const r = avisos({
        expedientes: [exp({ estado, fecha_compromiso: "2026-11-01", fecha_llegada_real: "2026-11-02", updated_at: "2026-10-01T00:00:00Z", liq_siga_termino_at: "2026-11-05T12:00:00Z" })],
        hitos: [{ id: "h1", expediente_id: "e1", fecha_programada: "2026-11-10", hito_codigo: "turno_verificacion_puerto", expediente: { estado, numero: "X" } }],
        permisos: [{ id: "p1", numero: "PER-1", estado: "en_tramite", fecha_vencimiento: "2026-11-10", expediente: { estado } }],
      });
      expect(r).toEqual([]);
    }
  });
  it("un transporte «facturado» o «entregado» no avisa de retraso; uno en ruta, sí (alto)", () => {
    const r = avisos({ transportes: [
      { id: "t1", numero_viaje: "TR-1", estado: "facturado", eta: "2026-09-30" },
      { id: "t2", numero_viaje: "TR-2", estado: "entregado", eta: "2026-09-30" },
      { id: "t3", numero_viaje: "TR-3", estado: "en_transito", eta: "2026-12-01" },
    ] });
    expect(r.map((x) => [x.id, x.severity])).toEqual([["transporte_retrasado:t3", "alta"]]);
  });
});

describe("ETA", () => {
  it("ETA vencida sin llegada registrada en En tránsito o Recibido es ALTO", () => {
    for (const estado of ["en_transito", "digitar"]) {
      const r = avisos({ expedientes: [exp({ estado, fecha_compromiso: "2026-12-10" })] });
      expect(r.map((x) => [x.kind, x.severity])).toEqual([["eta_proximo", "alta"]]);
    }
  });
  it("con llegada real registrada la ETA deja de avisar", () => {
    const r = avisos({ expedientes: [exp({ estado: "manifestado", fecha_compromiso: "2026-12-10", fecha_llegada_real: "2026-12-11", regimen_aduanero: null })] });
    expect(r.filter((x) => x.kind === "eta_proximo")).toEqual([]);
  });
});

describe("plazo de presentación con los días del régimen", () => {
  const plazo = (llegada: string, cambios: Partial<ExpedienteRecordatorio> = {}) =>
    avisos({ expedientes: [exp({ estado: "manifestado", fecha_llegada_real: llegada, ...cambios })] }).filter((x) => x.kind === "plazo_presentacion");
  it("usa los 10 días hábiles del régimen, no 5 fijos", () => {
    // Llegada martes 01/12: el día 10 hábil es hoy (con 5 fijos ya estaría vencido).
    const hoy = plazo("2026-12-01");
    expect(hoy[0]?.severity).toBe("critica");
    expect(hoy[0]?.detail).toContain("Vence hoy");
    expect(plazo("2026-12-04")[0]?.severity).toBe("alta"); // quedan 3
    expect(plazo("2026-12-11")[0]?.severity).toBe("media"); // quedan 8
    expect(plazo("2026-11-20")[0]?.severity).toBe("critica"); // vencido
  });
  it("el plazo propio del Expediente manda sobre el del régimen", () => {
    expect(plazo("2026-12-04", { plazo_presentar_override: 20 })[0]?.severity).toBe("media");
  });
  it("sin régimen no inventa un plazo: avisa (alto) de que falta el régimen", () => {
    const r = plazo("2026-12-01", { regimen_aduanero: null });
    expect(r.map((x) => [x.id, x.severity])).toEqual([["plazo_sin_regimen:e1", "alta"]]);
    expect(r[0]?.detail).toContain("Falta el régimen");
    // Ya verificado o sin llegada: no hay plazo pendiente que calcular.
    expect(plazo("2026-12-01", { regimen_aduanero: null, estado: "verificar" })).toEqual([]);
  });
  it("umbrales: 1 día o menos crítico, 2–4 alto, más medio", () => {
    expect([-3, 0, 1, 2, 4, 5].map(severidadPlazoPresentacion)).toEqual(["critica", "critica", "critica", "alta", "alta", "media"]);
  });
});

describe("PIN de pago DGA", () => {
  const pin = (termino: string, pago: string | null = null) =>
    avisos({ expedientes: [exp({ estado: "verificar", liq_siga_termino_at: termino, liq_siga_fecha_pago: pago })] }).filter((x) => x.kind === "expediente_pin");
  it("vencido o a 3 días o menos es crítico; hasta 15 días, alto", () => {
    expect(pin("2026-12-13T15:00:00Z")[0]?.severity).toBe("critica");
    expect(pin("2026-12-16T15:00:00Z")[0]?.severity).toBe("critica");
    expect(pin("2026-12-24T15:00:00Z")[0]?.severity).toBe("alta");
    expect(pin("2027-01-10T15:00:00Z")[0]?.severity).toBe("media");
    expect([-1, 3, 3.5, 15, 15.5].map(severidadPinDga)).toEqual(["critica", "critica", "alta", "alta", "media"]);
  });
  it("un PIN ya pagado no avisa", () => {
    expect(pin("2026-12-13T15:00:00Z", "2026-12-12")).toEqual([]);
  });
});

describe("hitos, permisos y solicitudes", () => {
  it("la verificación en puerto usa el hito vigente del Checklist: crítico hoy o vencido; otros hitos atrasados, alto", () => {
    const abierto = { estado: "manifestado", numero: "202612I001" };
    const r = avisos({ hitos: [
      { id: "h1", expediente_id: "e1", fecha_programada: "2026-12-14", hito_codigo: "turno_verificacion_puerto", expediente: abierto },
      { id: "h2", expediente_id: "e1", fecha_programada: "2026-12-10", hito_codigo: "solicitud_oficio_dga", expediente: abierto },
      { id: "h3", expediente_id: "e1", fecha_programada: "2026-12-14", hito_codigo: "solicitud_oficio_dga", expediente: abierto },
    ] });
    expect(r.map((x) => [x.id, x.severity])).toEqual([["hito_atrasado:h1", "critica"], ["hito_atrasado:h2", "alta"]]);
  });
  it("permiso VUCE vencido sin Expediente o con Expediente abierto es crítico", () => {
    const r = avisos({ permisos: [
      { id: "p1", numero: "PER-1", estado: "en_tramite", fecha_vencimiento: "2026-12-01", expediente: null },
      { id: "p2", numero: "PER-2", estado: "en_tramite", fecha_vencimiento: "2026-12-01", expediente: { estado: "presentar" } },
    ] });
    expect(r.map((x) => x.severity)).toEqual(["critica", "critica"]);
  });
  it("una solicitud vieja sin convertir es informativa", () => {
    const r = avisos({ solicitudes: [{ id: "s1", numero: "S-1", estado: "recibida", created_at: "2026-08-01T00:00:00Z" }] });
    expect(r[0]?.severity).toBe("media");
  });
});

describe("leído por gravedad", () => {
  const aviso = (severity: "critica" | "alta" | "media") => ({ id: "plazo_presentacion:e1", severity });
  it("un aviso leído que sube de gravedad vuelve a aparecer como no leído", () => {
    const leidos = mapaLeidos([claveLeido("plazo_presentacion:e1", "alta")]);
    expect(estaLeido(leidos, aviso("alta"))).toBe(true);
    expect(estaLeido(leidos, aviso("media"))).toBe(true);
    expect(estaLeido(leidos, aviso("critica"))).toBe(false);
  });
  it("tras leerlo como crítico queda leído; las marcas antiguas sin gravedad siguen leídas", () => {
    expect(estaLeido(mapaLeidos([claveLeido("plazo_presentacion:e1", "alta"), claveLeido("plazo_presentacion:e1", "critica")]), aviso("critica"))).toBe(true);
    expect(estaLeido(mapaLeidos(["plazo_presentacion:e1"]), aviso("critica"))).toBe(true);
    expect(estaLeido(mapaLeidos([]), aviso("media"))).toBe(false);
  });
});
