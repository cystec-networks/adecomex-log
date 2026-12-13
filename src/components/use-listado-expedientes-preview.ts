import { usePresentacionVistas } from "@/components/use-presentacion-vistas";

/** The choice lives in the person's account (see `use-presentacion-vistas`), not in the browser. */
export function useListadoExpedientesPreview() {
  const presentacion = usePresentacionVistas();
  const activa = presentacion.listado;
  const alternar = () => presentacion.actualizar({ listado: !activa });
  return { activa, disponible: presentacion.disponible, usuarioId: presentacion.usuarioId, alternar };
}
