import { describe, expect, it } from "vitest";
import { ANCHO_MINIMO_ESCRITORIO, claveInterfazEscritorio, normalizarPreferenciasInterfaz, normalizarTamanoInterfaz, puedeVerInterfazEscritorio } from "./interfaz-escritorio-vista-previa";
import { USUARIO_VISTA_PREVIA_BARRA } from "./barra-expediente-vista-previa";

describe("Vista previa de interfaz fija de escritorio", () => {
  it("usa escritorio desde 1.000 px", () => {
    expect(ANCHO_MINIMO_ESCRITORIO).toBe(1000);
  });

  it("está disponible solo para Francisco", () => {
    expect(puedeVerInterfazEscritorio(USUARIO_VISTA_PREVIA_BARRA)).toBe(true);
    expect(puedeVerInterfazEscritorio("otro-usuario")).toBe(false);
    expect(normalizarPreferenciasInterfaz("otro-usuario", null).activa).toBe(false);
  });

  it("inicia activa, Compacta y con el menú lateral cerrado para Francisco", () => {
    expect(normalizarPreferenciasInterfaz(USUARIO_VISTA_PREVIA_BARRA, null)).toEqual({ activa: true, tamano: "compacta", menuAbierto: false, menuFlotante: true });
  });

  it("recuerda Normal, Amplia y el menú abierto", () => {
    expect(normalizarPreferenciasInterfaz(USUARIO_VISTA_PREVIA_BARRA, { tamano: "normal", menuAbierto: true })).toEqual({ activa: true, tamano: "normal", menuAbierto: true, menuFlotante: true });
    expect(normalizarPreferenciasInterfaz(USUARIO_VISTA_PREVIA_BARRA, { tamano: "amplia", menuAbierto: false }).tamano).toBe("amplia");
  });

  it("conserva la vuelta al diseño adaptable", () => {
    expect(normalizarPreferenciasInterfaz(USUARIO_VISTA_PREVIA_BARRA, { activa: false }).activa).toBe(false);
  });

  it("permite volver al menú anterior sin cambiar el resto de la interfaz", () => {
    const preferencias = normalizarPreferenciasInterfaz(USUARIO_VISTA_PREVIA_BARRA, { menuFlotante: false, tamano: "normal" });
    expect(preferencias.menuFlotante).toBe(false);
    expect(preferencias.activa).toBe(true);
    expect(preferencias.tamano).toBe("normal");
  });

  it("restablece valores inválidos sin cambiar el alcance por usuario", () => {
    expect(normalizarTamanoInterfaz("gigante")).toBe("compacta");
    expect(normalizarPreferenciasInterfaz(USUARIO_VISTA_PREVIA_BARRA, { menuAbierto: "sí" }).menuAbierto).toBe(false);
    expect(claveInterfazEscritorio(USUARIO_VISTA_PREVIA_BARRA)).toBe(`adecomex:interfaz-escritorio:v1:${USUARIO_VISTA_PREVIA_BARRA}`);
  });
});
