import { describe, expect, it } from "vitest";
import { ANCHO_MINIMO_ESCRITORIO, claveInterfazEscritorio, inicialesInterfaz, normalizarPreferenciasInterfaz, normalizarTamanoInterfaz, puedeVerInterfazEscritorio } from "./interfaz-escritorio-vista-previa";
import { USUARIO_VISTA_PREVIA_BARRA } from "./barra-expediente-vista-previa";

describe("Vista previa de interfaz fija de escritorio", () => {
  it("usa escritorio desde 1.000 px", () => {
    expect(ANCHO_MINIMO_ESCRITORIO).toBe(1000);
  });

  it("está disponible para el equipo con sesión y queda siempre activa", () => {
    expect(puedeVerInterfazEscritorio(USUARIO_VISTA_PREVIA_BARRA)).toBe(true);
    expect(puedeVerInterfazEscritorio("otro-usuario")).toBe(true);
    expect(puedeVerInterfazEscritorio(null)).toBe(false);
    expect(normalizarPreferenciasInterfaz("otro-usuario", null).activa).toBe(true);
    expect(normalizarPreferenciasInterfaz("otro-usuario", { activa: false }).activa).toBe(true);
  });

  it("inicia activa, Compacta y con el menú lateral cerrado para Francisco", () => {
    expect(normalizarPreferenciasInterfaz(USUARIO_VISTA_PREVIA_BARRA, null)).toEqual({ activa: true, tamano: "compacta", menuAbierto: false, menuFlotante: true });
  });

  it("quien nunca eligió inicia en Normal con el menú abierto", () => {
    expect(inicialesInterfaz("otro-usuario")).toEqual({ tamano: "normal", menuAbierto: true });
    expect(inicialesInterfaz(USUARIO_VISTA_PREVIA_BARRA)).toEqual({ tamano: "compacta", menuAbierto: false });
    const sinElegir = normalizarPreferenciasInterfaz("otro-usuario", null);
    expect([sinElegir.tamano, sinElegir.menuAbierto]).toEqual(["normal", true]);
  });

  it("respeta lo que cada persona ya eligió", () => {
    const elegido = normalizarPreferenciasInterfaz("otro-usuario", { tamano: "compacta", menuAbierto: false });
    expect([elegido.tamano, elegido.menuAbierto]).toEqual(["compacta", false]);
    expect(normalizarPreferenciasInterfaz(USUARIO_VISTA_PREVIA_BARRA, { tamano: "compacta", menuAbierto: true, activa: true }).tamano).toBe("compacta");
  });

  it("recuerda Normal, Amplia y el menú abierto", () => {
    expect(normalizarPreferenciasInterfaz(USUARIO_VISTA_PREVIA_BARRA, { tamano: "normal", menuAbierto: true })).toEqual({ activa: true, tamano: "normal", menuAbierto: true, menuFlotante: true });
    expect(normalizarPreferenciasInterfaz(USUARIO_VISTA_PREVIA_BARRA, { tamano: "amplia", menuAbierto: false }).tamano).toBe("amplia");
  });

  it("ignora la antigua elección de diseño adaptable", () => {
    expect(normalizarPreferenciasInterfaz(USUARIO_VISTA_PREVIA_BARRA, { activa: false }).activa).toBe(true);
  });

  it("permite desactivar los paneles flotantes sin cambiar el resto de la interfaz", () => {
    const preferencias = normalizarPreferenciasInterfaz(USUARIO_VISTA_PREVIA_BARRA, { menuFlotante: false, tamano: "normal" });
    expect(preferencias.menuFlotante).toBe(false);
    expect(preferencias.activa).toBe(true);
    expect(preferencias.tamano).toBe("normal");
  });

  it("restablece valores inválidos sin cambiar el alcance por usuario", () => {
    expect(normalizarTamanoInterfaz("gigante")).toBe("normal");
    expect(normalizarPreferenciasInterfaz(USUARIO_VISTA_PREVIA_BARRA, { tamano: "gigante" }).tamano).toBe("compacta");
    expect(normalizarPreferenciasInterfaz(USUARIO_VISTA_PREVIA_BARRA, { menuAbierto: "sí" }).menuAbierto).toBe(false);
    expect(claveInterfazEscritorio(USUARIO_VISTA_PREVIA_BARRA)).toBe(`adecomex:interfaz-escritorio:v1:${USUARIO_VISTA_PREVIA_BARRA}`);
  });
});
