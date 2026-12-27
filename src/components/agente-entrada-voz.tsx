import { useEffect, useRef, useState } from "react";
import { crearDictado, reconocimientoNavegador } from "@/lib/agente-entrada-voz";
import { ASISTENTE_MAX_CARACTERES } from "@/lib/asistente-virtual";

export function useEntradaVoz(activa: boolean, texto: string, cambiarTexto: (texto: string) => void) {
  const [soportada, setSoportada] = useState(false);
  const [escuchando, setEscuchando] = useState(false);
  const [aviso, setAviso] = useState("");
  const dictado = useRef<ReturnType<typeof crearDictado> | null>(null);
  useEffect(() => { setSoportada(!!reconocimientoNavegador()); }, []);
  const cancelar = () => { dictado.current?.cancelar(); dictado.current = null; };
  useEffect(() => {
    if (!activa) { dictado.current?.cancelar(); dictado.current = null; setAviso(""); }
    return () => { dictado.current?.cancelar(); dictado.current = null; };
  }, [activa]);
  const alternar = () => {
    if (escuchando) { dictado.current?.detener(); return; }
    const Constructor = reconocimientoNavegador();
    if (!Constructor) { setAviso("Este navegador no admite entrada por voz. Puedes seguir escribiendo."); return; }
    cancelar(); setAviso("");
    dictado.current = crearDictado(Constructor, { base: texto, maximo: ASISTENTE_MAX_CARACTERES,
      texto: cambiarTexto, escuchando: setEscuchando, aviso: setAviso });
    dictado.current.iniciar();
  };
  return { soportada, escuchando, aviso, alternar, cancelar };
}