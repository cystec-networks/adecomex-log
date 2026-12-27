import { createContext, useContext, useEffect, useId, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { GuardadoExpediente } from "@/lib/expediente-guardado";

const Context = createContext<GuardadoExpediente | null>(null);
export function ExpedienteGuardadoProvider({ children }: { children: ReactNode }) {
  const [registro] = useState(() => new GuardadoExpediente());
  return <Context.Provider value={registro}>{children}</Context.Provider>;
}
export function useGuardadoExpediente() {
  const registro = useContext(Context);
  useSyncExternalStore(registro?.subscribe ?? (() => () => {}), () => registro?.revision ?? 0, () => 0);
  return registro;
}
export function useEditorExpediente(hayCambios: boolean, pendiente: boolean, guardar: () => Promise<unknown>, descartar?: () => void, cancelar?: () => void, afectaDocumentos = false) {
  const registro = useContext(Context);
  const id = useId();
  const callback = useRef(guardar);
  callback.current = guardar;
  const descarte = useRef(descartar);
  descarte.current = descartar;
  const descartable = Boolean(descartar);
  const cancelacion = useRef(cancelar);
  cancelacion.current = cancelar;
  const cancelable = Boolean(cancelar);
  useEffect(() => {
    registro?.registrar(id, { hayCambios, pendiente, afectaDocumentos, guardar: () => callback.current(), descartar: descartable ? () => descarte.current?.() : undefined, cancelar: cancelable ? () => cancelacion.current?.() : undefined });
  }, [registro, id, hayCambios, pendiente, descartable, cancelable, afectaDocumentos]);
  useEffect(() => () => registro?.retirar(id), [registro, id]);
}

/**
 * Una ventana cerrada conserva su borrador hasta guardarlo o descartarlo.
 * `reiniciar` limpia el formulario y cierra la ventana cuando el usuario descarta desde el encabezado.
 */
export function useBorradorExpediente(valor: unknown, abierto: boolean, pendiente: boolean, guardar: () => Promise<unknown>, guardado?: number, reiniciar?: () => void, afectaDocumentos = false) {
  const snapshot = JSON.stringify(valor);
  const [base, setBase] = useState<string | null>(null);
  const anterior = useRef(false);
  useEffect(() => { if (guardado !== undefined) setBase(null); }, [guardado]);
  useEffect(() => {
    if (abierto && !anterior.current) setBase((prev) => prev ?? snapshot);
    anterior.current = abierto;
  }, [abierto, snapshot]);
  const dirty = base !== null && base !== snapshot;
  const descartar = () => { reiniciar?.(); setBase(null); };
  useEditorExpediente(dirty, pendiente, async () => { await guardar(); setBase(null); }, descartar, undefined, afectaDocumentos);
  return { hayCambios: dirty, descartar };
}
