import type { ReactNode } from "react";
import { toast as sonner, type ExternalToast, type ToastT } from "sonner";
import { duracionAviso, textoAvisoAgrupado, type TipoAviso } from "./avisos-reglas";

type MensajeAviso = ReactNode | (() => ReactNode);
type GrupoAviso = { id: string | number; cantidad: number };

const grupos = new Map<string, GrupoAviso>();
let correlativo = 0;

function claveAviso(tipo: TipoAviso, mensaje: MensajeAviso, data?: ExternalToast): string | null {
  if (tipo === "loading" || data?.id !== undefined || typeof mensaje !== "string") return null;
  if (data?.description !== undefined && typeof data.description !== "string") return null;
  return `${tipo}\u0000${mensaje}\u0000${data?.description ?? ""}`;
}

function mostrar(tipo: TipoAviso, mensaje: MensajeAviso, data: ExternalToast = {}): string | number {
  const clave = claveAviso(tipo, mensaje, data);
  const anterior = clave ? grupos.get(clave) : undefined;
  const cantidad = anterior ? anterior.cantidad + 1 : 1;
  const id = data.id ?? anterior?.id ?? (clave ? `aviso-${++correlativo}` : undefined);
  if (clave) grupos.set(clave, { id: id ?? `aviso-${correlativo}`, cantidad });

  const limpiarGrupo = () => {
    if (!clave) return;
    const actual = grupos.get(clave);
    if (actual && actual.id === id) grupos.delete(clave);
  };
  const opciones: ExternalToast = {
    ...data,
    ...(id !== undefined ? { id } : {}),
    duration: duracionAviso(tipo),
    closeButton: data.closeButton ?? true,
    onDismiss: (aviso: ToastT) => {
      limpiarGrupo();
      data.onDismiss?.(aviso);
    },
    onAutoClose: (aviso: ToastT) => {
      limpiarGrupo();
      data.onAutoClose?.(aviso);
    },
  };
  const titulo = typeof mensaje === "string" ? textoAvisoAgrupado(mensaje, cantidad) : mensaje;

  switch (tipo) {
    case "success": return sonner.success(titulo, opciones);
    case "info": return sonner.info(titulo, opciones);
    case "warning": return sonner.warning(titulo, opciones);
    case "error": return sonner.error(titulo, opciones);
    case "loading": return sonner.loading(titulo, opciones);
    case "message": return sonner.message(titulo, opciones);
    default: return sonner(titulo, opciones);
  }
}

function dismiss(id?: number | string): string | number {
  if (id === undefined) grupos.clear();
  else {
    for (const [clave, grupo] of grupos) if (grupo.id === id) grupos.delete(clave);
  }
  return sonner.dismiss(id);
}

export const toast = Object.assign(
  (mensaje: MensajeAviso, data?: ExternalToast) => mostrar("default", mensaje, data),
  {
    success: (mensaje: MensajeAviso, data?: ExternalToast) => mostrar("success", mensaje, data),
    info: (mensaje: MensajeAviso, data?: ExternalToast) => mostrar("info", mensaje, data),
    warning: (mensaje: MensajeAviso, data?: ExternalToast) => mostrar("warning", mensaje, data),
    error: (mensaje: MensajeAviso, data?: ExternalToast) => mostrar("error", mensaje, data),
    loading: (mensaje: MensajeAviso, data?: ExternalToast) => mostrar("loading", mensaje, data),
    message: (mensaje: MensajeAviso, data?: ExternalToast) => mostrar("message", mensaje, data),
    dismiss,
    custom: sonner.custom,
    promise: sonner.promise,
    getHistory: sonner.getHistory,
    getToasts: sonner.getToasts,
  },
);
