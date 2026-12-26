export type TipoAviso = "default" | "message" | "success" | "info" | "warning" | "error" | "loading";

export const DURACION_AVISO: Record<TipoAviso, number> = {
  default: 4000,
  message: 4000,
  success: 3000,
  info: 4000,
  warning: 6000,
  error: Infinity,
  loading: Infinity,
};

export function duracionAviso(tipo: TipoAviso): number {
  return DURACION_AVISO[tipo];
}

export function textoAvisoAgrupado(mensaje: string, cantidad: number): string {
  return cantidad > 1 ? `${mensaje} ×${cantidad}` : mensaje;
}
