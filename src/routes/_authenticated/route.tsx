import { createFileRoute, Outlet, redirect, useRouterState } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";
import { AppShell } from "@/components/app-shell";
import { SesionInactividad } from "@/components/sesion-inactividad";
import { inactividadVencida } from "@/lib/sesion-inactividad";
import { puedeBloquear } from "@/lib/sesion-reingreso";
import { MENSAJE_SIN_CONEXION, cerrarSesionPorInactividad, comprobarStaff, recordarUsuarioSesion, verificarSesionApp } from "@/lib/sesion-verificacion";

export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  beforeLoad: async ({ context }) => {
    // Un fallo de red se reintenta («Reconectando…») y nunca envía al ingreso.
    const sesion = await verificarSesionApp();
    if (sesion.estado === "sin-conexion") throw new Error(MENSAJE_SIN_CONEXION);
    if (sesion.estado === "sin-sesion") throw redirect({ to: "/auth" });
    const user = sesion.user;

    // Cierre por inactividad (compartida entre pestañas): solo en este navegador.
    // Con una pantalla ya abierta decide la vigilancia de sesión, que la conserva para reingresar.
    if (!puedeBloquear() && inactividadVencida()) {
      await cerrarSesionPorInactividad(context.queryClient);
      throw redirect({ to: "/auth" });
    }

    // Segunda barrera: usuarios sin rol de staff no pertenecen aquí
    if ((await comprobarStaff(user.id)) === "no") {
      // Prioridad: cliente > estudiante
      const { data: cli } = await supabase
        .from("cliente_usuarios")
        .select("cliente_id")
        .eq("user_id", user.id)
        .eq("activo", true)
        .limit(1)
        .maybeSingle();
      if (cli) throw redirect({ to: "/portal" });
      const { data: est } = await (supabase as any)
        .from("estudiante_usuarios")
        .select("estudiante_id")
        .eq("user_id", user.id)
        .eq("activo", true)
        .limit(1)
        .maybeSingle();
      if (est) throw redirect({ to: "/portal-estudiante" });
      throw redirect({ to: "/auth" });
    }

    recordarUsuarioSesion(user);
    return { user };
  },
  component: LayoutAutenticado,
});

function LayoutAutenticado() {
  const pathname = useRouterState({ select: (estado) => estado.location.pathname });
  // El documento ocupa toda la pestaña; autenticación y roles siguen aplicando.
  if (pathname === "/visor") return <><Outlet /><SesionInactividad /></>;
  return <><AppShell><Outlet /></AppShell><SesionInactividad /></>;
}
