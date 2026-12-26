export type TipoAviso = "default" | "message" | "success" | "info" | "warning" | "error" | "loading";

export const DURACION_AVISO: Record<TipoAviso, number> = {
  default: 4000,
  message: 4000,
  success: 3000,
  info: 4000,
  warning: 6000,
  error: 10000,
  loading: Infinity,
};

export function duracionAviso(tipo: TipoAviso, critico = false): number {
  return tipo === "error" && critico ? Infinity : DURACION_AVISO[tipo];
}

export function debeCerrarErrorAlCambiarPantalla(critico: boolean): boolean {
  return !critico;
}

export function textoAvisoAgrupado(mensaje: string, cantidad: number): string {
  return cantidad > 1 ? `${mensaje} ×${cantidad}` : mensaje;
}
