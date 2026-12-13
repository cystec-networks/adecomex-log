import { describe, expect, it } from "vitest";
import {
  AVISO_SEGUNDOS, INACTIVIDAD_MINUTOS, conTareaLarga, esPeticionArchivo, evaluarInactividad, formatoCuentaRegresiva,
  esHostVistaPrevia, hayPeticionLarga, hayTareaLarga, iniciarTareaLarga, minutosLimite, minutosSinActividad, textoAvisoInactividad,
} from "./sesion-inactividad";

const MIN = 60_000;

describe("cierre por inactividad", () => {
  it("usa 60 minutos y avisa 2 minutos antes", () => {
    expect(INACTIVIDAD_MINUTOS).toBe(60);
    expect(AVISO_SEGUNDOS).toBe(120);
  });

  it("sigue activa hasta el minuto 58", () => {
    expect(evaluarInactividad(57 * MIN + 59_000, 0).fase).toBe("activa");
  });

  it("avisa desde el minuto 58 con la cuenta regresiva", () => {
    const e = evaluarInactividad(58 * MIN, 0);
    expect(e.fase).toBe("aviso");
    expect(formatoCuentaRegresiva(e.restanteMs)).toBe("2:00");
    expect(formatoCuentaRegresiva(evaluarInactividad(59 * MIN + 55_000, 0).restanteMs)).toBe("0:05");
  });

  it("vence al cumplir 60 minutos, también tras despertar el equipo horas después", () => {
    expect(evaluarInactividad(60 * MIN, 0).fase).toBe("vencida");
    expect(evaluarInactividad(14 * 60 * MIN, 0).fase).toBe("vencida");
  });

  it("no tiene tope fijo: con actividad reciente sigue activa a las 9 horas de haber entrado", () => {
    const ahora = 9 * 60 * MIN;
    expect(evaluarInactividad(ahora, ahora - 5 * MIN).fase).toBe("activa");
  });
});

describe("tareas largas cuentan como actividad", () => {
  it("una tarea en marcha se detecta hasta que termina, aunque falle", async () => {
    expect(hayTareaLarga()).toBe(false);
    const terminar = iniciarTareaLarga();
    expect(hayTareaLarga()).toBe(true);
    terminar();
    terminar();
    expect(hayTareaLarga()).toBe(false);
    await expect(conTareaLarga(async () => { expect(hayTareaLarga()).toBe(true); throw new Error("fallo"); })).rejects.toThrow("fallo");
    expect(hayTareaLarga()).toBe(false);
  });

  it("una petición en curso de más de 3 segundos cuenta; las consultas breves no", () => {
    expect(hayPeticionLarga(10_000, [9_000])).toBe(false);
    expect(hayPeticionLarga(10_000, [6_000])).toBe(true);
    expect(hayPeticionLarga(10_000, [])).toBe(false);
  });

  it("subidas y descargas de archivos cuentan siempre", () => {
    expect(esPeticionArchivo("https://x.supabase.co/storage/v1/object/documentos/a.pdf")).toBe(true);
    expect(esPeticionArchivo("https://x.supabase.co/storage/v1/object/sign/documentos/a.pdf")).toBe(true);
    expect(esPeticionArchivo("https://x.supabase.co/rest/v1/expedientes")).toBe(false);
  });
});

describe("aviso y valor de prueba", () => {
  it("el aviso dice los minutos reales sin actividad", () => {
    expect(textoAvisoInactividad(minutosSinActividad(58 * MIN + 30_000, 0))).toBe("Llevas 58 minutos sin actividad.");
    expect(textoAvisoInactividad(minutosSinActividad(1 * MIN + 10_000, 0))).toBe("Llevas 1 minuto sin actividad.");
  });

  it("la prueba usa 3 minutos (aviso al minuto 1) y el valor normal sigue en 60", () => {
    expect(minutosLimite(true)).toBe(3);
    expect(minutosLimite(false)).toBe(60);
    expect(evaluarInactividad(59_000, 0, 3 * MIN).fase).toBe("activa");
    expect(evaluarInactividad(1 * MIN, 0, 3 * MIN).fase).toBe("aviso");
    expect(evaluarInactividad(3 * MIN, 0, 3 * MIN).fase).toBe("vencida");
  });

  it("la prueba solo existe en la vista previa, nunca en la aplicación publicada", () => {
    expect(esHostVistaPrevia("id-preview--33a2b6b2-a2ff-451a-8af4-9234ea38fd74.lovable.app")).toBe(true);
    expect(esHostVistaPrevia("id-preview-6--33a2b6b2-a2ff-451a-8af4-9234ea38fd74.lovable.app")).toBe(true);
    expect(esHostVistaPrevia("localhost")).toBe(true);
    expect(esHostVistaPrevia("app.adecomex.com")).toBe(false);
    expect(esHostVistaPrevia("adecomex.lovable.app")).toBe(false);
    expect(esHostVistaPrevia("project--33a2b6b2-a2ff-451a-8af4-9234ea38fd74.lovable.app")).toBe(false);
  });
});
