import type { ReactNode } from "react";
import { toast as sonner, type ExternalToast, type ToastT } from "sonner";
import { debeCerrarErrorAlCambiarPantalla, duracionAviso, textoAvisoAgrupado, type TipoAviso } from "./avisos-reglas";

type MensajeAviso = ReactNode | (() => ReactNode);
export type OpcionesAviso = ExternalToast & { critico?: boolean };
type GrupoAviso = { id: string | number; cantidad: number };

const grupos = new Map<string, GrupoAviso>();
const registrados = new Map<string | number, { tipo: TipoAviso; critico: boolean }>();
let correlativo = 0;

function claveAviso(tipo: TipoAviso, mensaje: MensajeAviso, data?: OpcionesAviso): string | null {
  if (tipo === "loading" || data?.id !== undefined || typeof mensaje !== "string") return null;
  if (data?.description !== undefined && typeof data.description !== "string") return null;
  return `${tipo}\u0000${data?.critico ? "critico" : "normal"}\u0000${mensaje}\u0000${data?.description ?? ""}`;
}

function mostrar(tipo: TipoAviso, mensaje: MensajeAviso, data: OpcionesAviso = {}): string | number {
  const { critico = false, ...datos } = data;
  const clave = claveAviso(tipo, mensaje, data);
  const anterior = clave ? grupos.get(clave) : undefined;
  const cantidad = anterior ? anterior.cantidad + 1 : 1;
  const id = datos.id ?? anterior?.id ?? `aviso-${++correlativo}`;
  if (clave) grupos.set(clave, { id, cantidad });
  registrados.set(id, { tipo, critico });

  const limpiarGrupo = () => {
    registrados.delete(id);
    if (!clave) return;
    const actual = grupos.get(clave);
    if (actual && actual.id === id) grupos.delete(clave);
  };
  const opciones: ExternalToast = {
    ...datos,
    id,
    duration: duracionAviso(tipo, critico),
    closeButton: datos.closeButton ?? true,
    onDismiss: (aviso: ToastT) => {
      limpiarGrupo();
      datos.onDismiss?.(aviso);
    },
    onAutoClose: (aviso: ToastT) => {
      limpiarGrupo();
      datos.onAutoClose?.(aviso);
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
  if (id === undefined) { grupos.clear(); registrados.clear(); }
  else {
    registrados.delete(id);
    for (const [clave, grupo] of grupos) if (grupo.id === id) grupos.delete(clave);
  }
  return sonner.dismiss(id);
}

/** Al cambiar de pantalla solo se retiran los errores ordinarios; los críticos conservan su contexto. */
export function cerrarErroresAlCambiarPantalla(): void {
  for (const [id, aviso] of registrados) {
    if (aviso.tipo === "error" && debeCerrarErrorAlCambiarPantalla(aviso.critico)) dismiss(id);
  }
}

export const toast = Object.assign(
  (mensaje: MensajeAviso, data?: OpcionesAviso) => mostrar("default", mensaje, data),
  {
    success: (mensaje: MensajeAviso, data?: OpcionesAviso) => mostrar("success", mensaje, data),
    info: (mensaje: MensajeAviso, data?: OpcionesAviso) => mostrar("info", mensaje, data),
    warning: (mensaje: MensajeAviso, data?: OpcionesAviso) => mostrar("warning", mensaje, data),
    error: (mensaje: MensajeAviso, data?: OpcionesAviso) => mostrar("error", mensaje, data),
    loading: (mensaje: MensajeAviso, data?: OpcionesAviso) => mostrar("loading", mensaje, data),
    message: (mensaje: MensajeAviso, data?: OpcionesAviso) => mostrar("message", mensaje, data),
    dismiss,
    custom: sonner.custom,
    promise: sonner.promise,
    getHistory: sonner.getHistory,
    getToasts: sonner.getToasts,
  },
);
