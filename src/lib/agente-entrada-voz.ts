export const AGENTE_ENTRADA_VOZ = "agente-entrada-voz:v1";
export const entradaVozActiva = (valor: unknown) => valor === true;

export type Reconocimiento = {
  lang: string; continuous: boolean; interimResults: boolean; maxAlternatives: number;
  onstart: (() => void) | null;
  onend: (() => void) | null;
  onspeechend: (() => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  start(): void; stop(): void; abort(): void;
};
export type ConstructorReconocimiento = new () => Reconocimiento;
export function reconocimientoNavegador(): ConstructorReconocimiento | undefined {
  const navegador = window as unknown as { SpeechRecognition?: ConstructorReconocimiento; webkitSpeechRecognition?: ConstructorReconocimiento };
  return navegador.SpeechRecognition ?? navegador.webkitSpeechRecognition;
}
export function textoDictado(base: string, texto: string, maximo: number) {
  return [base.trimEnd(), texto.trim()].filter(Boolean).join(" ").slice(0, maximo);
}

/** Solo transcribe: no conoce el chat, la red ni el envío de preguntas. */
export function crearDictado(Constructor: ConstructorReconocimiento, opciones: {
  base: string; maximo: number; texto: (texto: string) => void;
  escuchando: (activo: boolean) => void; aviso: (texto: string) => void;
}) {
  const reconocimiento = new Constructor();
  let cancelado = false, respaldo = false, reintentar = false;
  reconocimiento.lang = "es-DO";
  reconocimiento.continuous = false;
  reconocimiento.interimResults = true;
  reconocimiento.maxAlternatives = 1;
  const iniciar = () => {
    try { opciones.escuchando(true); reconocimiento.start(); }
    catch { opciones.escuchando(false); opciones.aviso("No se pudo iniciar el micrófono. Puedes seguir escribiendo."); }
  };
  reconocimiento.onstart = () => { if (!cancelado) opciones.escuchando(true); };
  reconocimiento.onresult = (e) => {
    if (cancelado) return;
    const texto = Array.from(e.results).map((r) => r[0]?.transcript ?? "").join(" ");
    opciones.texto(textoDictado(opciones.base, texto, opciones.maximo));
  };
  reconocimiento.onspeechend = () => { reconocimiento.stop(); };
  reconocimiento.onerror = (e) => {
    if (cancelado) return;
    if (e.error === "language-not-supported" && !respaldo) { respaldo = true; reintentar = true; return; }
    opciones.escuchando(false);
    if (e.error === "aborted") return;
    opciones.aviso(e.error === "not-allowed" || e.error === "service-not-allowed"
      ? "Permiso de micrófono denegado. Permítelo en el navegador o sigue escribiendo."
      : e.error === "no-speech" ? "No se detectó voz. Puedes intentarlo de nuevo o escribir."
      : "El reconocimiento de voz no está disponible. Puedes seguir escribiendo.");
  };
  reconocimiento.onend = () => {
    if (!cancelado && reintentar) { reintentar = false; reconocimiento.lang = "es"; iniciar(); }
    else opciones.escuchando(false);
  };
  return {
    iniciar,
    detener: () => { reintentar = false; reconocimiento.stop(); opciones.escuchando(false); },
    cancelar: () => {
      cancelado = true;
      reconocimiento.onstart = reconocimiento.onresult = reconocimiento.onerror = reconocimiento.onend = reconocimiento.onspeechend = null;
      reconocimiento.abort(); opciones.escuchando(false);
    },
  };
}