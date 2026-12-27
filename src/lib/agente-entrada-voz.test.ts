import { describe, expect, it, vi } from "vitest";
import { crearDictado, entradaVozActiva, textoDictado, type Reconocimiento } from "./agente-entrada-voz";

class Navegador implements Reconocimiento {
  static ultimo: Navegador;
  lang = ""; continuous = true; interimResults = false; maxAlternatives = 0;
  onstart: Reconocimiento["onstart"] = null;
  onend: Reconocimiento["onend"] = null;
  onerror: Reconocimiento["onerror"] = null;
  onresult: Reconocimiento["onresult"] = null;
  onspeechend: Reconocimiento["onspeechend"] = null;
  start = vi.fn(() => this.onstart?.());
  stop = vi.fn(() => this.onend?.());
  abort = vi.fn();
  constructor() { Navegador.ultimo = this; }
}
function preparar() {
  const opciones = { base: "Mi pregunta", maximo: 100, texto: vi.fn(), escuchando: vi.fn(), aviso: vi.fn() };
  const dictado = crearDictado(Navegador, opciones);
  dictado.iniciar();
  return { dictado, opciones, navegador: Navegador.ultimo };
}
describe("entrada por voz sin envío automático", () => {
  it("solo se activa con una elección explícita por cuenta", () => {
    expect(entradaVozActiva(null)).toBe(false); expect(entradaVozActiva(undefined)).toBe(false);
    expect(entradaVozActiva(false)).toBe(false); expect(entradaVozActiva(true)).toBe(true);
  });
  it("inicia español RD no continuo y actualiza solo el borrador", () => {
    const { navegador, opciones } = preparar();
    expect(navegador.lang).toBe("es-DO"); expect(navegador.continuous).toBe(false);
    expect(opciones.escuchando).toHaveBeenCalledWith(true);
    navegador.onresult?.({ results: [[{ transcript: "sobre aduanas" }]] });
    expect(opciones.texto).toHaveBeenLastCalledWith("Mi pregunta sobre aduanas");
    navegador.onresult?.({ results: [[{ transcript: "sobre documentos" }]] });
    expect(opciones.texto).toHaveBeenLastCalledWith("Mi pregunta sobre documentos");
  });
  it("al callar detiene sin reiniciar", () => {
    const { navegador, opciones } = preparar(); navegador.onspeechend?.();
    expect(navegador.stop).toHaveBeenCalledOnce(); expect(navegador.start).toHaveBeenCalledOnce();
    expect(opciones.escuchando).toHaveBeenLastCalledWith(false);
  });
  it("al pulsar de nuevo detiene", () => {
    const { dictado, navegador, opciones } = preparar(); dictado.detener();
    expect(navegador.stop).toHaveBeenCalledOnce(); expect(opciones.escuchando).toHaveBeenLastCalledWith(false);
  });
  it("idioma no admitido usa español general una sola vez", () => {
    const { navegador, opciones } = preparar();
    navegador.onerror?.({ error: "language-not-supported" }); navegador.onend?.();
    expect(navegador.lang).toBe("es"); expect(navegador.start).toHaveBeenCalledTimes(2);
    navegador.onerror?.({ error: "language-not-supported" }); navegador.onend?.();
    expect(navegador.start).toHaveBeenCalledTimes(2); expect(opciones.aviso).toHaveBeenCalledOnce();
  });
  it("permiso denegado avisa sin perder el borrador", () => {
    const { navegador, opciones } = preparar(); navegador.onerror?.({ error: "not-allowed" });
    expect(opciones.aviso).toHaveBeenCalledWith(expect.stringContaining("Permiso de micrófono denegado"));
    expect(opciones.texto).not.toHaveBeenCalled(); expect(opciones.escuchando).toHaveBeenLastCalledWith(false);
  });
  it("cancelar impide resultados tardíos y aborta al cerrar", () => {
    const { dictado, navegador, opciones } = preparar(); const resultado = navegador.onresult;
    dictado.cancelar(); resultado?.({ results: [[{ transcript: "tardío" }]] });
    expect(navegador.abort).toHaveBeenCalledOnce(); expect(opciones.texto).not.toHaveBeenCalled();
  });
  it("conserva texto existente y respeta límite del campo", () => {
    expect(textoDictado("Texto  ", " nuevo ", 100)).toBe("Texto nuevo");
    expect(textoDictado("", "abcdef", 4)).toBe("abcd");
  });
});