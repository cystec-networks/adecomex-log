import { describe, expect, it } from "vitest";
import { barraPreviaActiva, puedeVerBarraPrevia, USUARIO_VISTA_PREVIA_BARRA } from "./barra-expediente-vista-previa";

describe("vista previa privada de la barra", () => {
  it("está disponible para el equipo con sesión", () => {
    expect(puedeVerBarraPrevia(USUARIO_VISTA_PREVIA_BARRA)).toBe(true);
    expect(puedeVerBarraPrevia("otro-usuario")).toBe(true);
    expect(puedeVerBarraPrevia(null)).toBe(false);
  });
  it("el equipo usa la barra nueva y puede volver a la anterior", () => {
    expect(barraPreviaActiva("otro-usuario", "activa")).toBe(true);
    expect(barraPreviaActiva("otro-usuario", "anterior")).toBe(false);
    expect(barraPreviaActiva(undefined, "activa")).toBe(false);
  });
  it("requiere activación explícita y permite deshacer", () => {
    expect(barraPreviaActiva(USUARIO_VISTA_PREVIA_BARRA, null)).toBe(false);
    expect(barraPreviaActiva(USUARIO_VISTA_PREVIA_BARRA, "activa")).toBe(true);
    expect(barraPreviaActiva(USUARIO_VISTA_PREVIA_BARRA, "anterior")).toBe(false);
  });
});