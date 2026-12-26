import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  useRouter,
  useRouterState,
  HeadContent,
  Scripts,
} from "@tanstack/react-router";
import { useEffect, useRef, type ReactNode } from "react";

import appCss from "../styles.css?url";
import { reportLovableError } from "../lib/lovable-error-reporting";
import { supabase } from "@/integrations/supabase/client";
import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { ActualizacionApp } from "@/components/actualizacion-app";
import { esFalloModuloDinamico, instalarRecuperacionModulos, recargarPorModuloDesactualizado } from "@/lib/modulos-dinamicos";
import { instalarLimpiezaCachePdf } from "@/lib/pdf-cache-sesion";
import { bloqueoActual } from "@/lib/sesion-reingreso";
import { alCerrarseSesionSola, resolverBloqueoPorSesion } from "@/lib/sesion-verificacion";
import { cerrarErroresAlCambiarPantalla } from "@/lib/avisos";

function NotFoundComponent() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-7xl font-bold text-foreground">404</h1>
        <h2 className="mt-4 text-xl font-semibold">Página no encontrada</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          La ruta solicitada no existe o fue movida.
        </p>
        <div className="mt-6">
          <Link
            to="/"
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90"
          >
            Ir al inicio
          </Link>
        </div>
      </div>
    </div>
  );
}

function ErrorComponent({ error, reset }: { error: Error; reset: () => void }) {
  const router = useRouter();
  const moduloObsoleto = esFalloModuloDinamico(error);
  useEffect(() => {
    if (moduloObsoleto) {
      recargarPorModuloDesactualizado();
      return;
    }
    console.error(error);
    reportLovableError(error, { boundary: "tanstack_root_error_component" });
  }, [error, moduloObsoleto]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-xl font-semibold">{moduloObsoleto ? "Actualizando la aplicación…" : "Ocurrió un error"}</h1>
        <p className="mt-2 text-sm text-muted-foreground">{moduloObsoleto ? "La página se recargará para continuar donde estabas." : error.message}</p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <button
            onClick={() => {
              if (moduloObsoleto) window.location.reload();
              else { router.invalidate(); reset(); }
            }}
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90"
          >
            {moduloObsoleto ? "Recargar ahora" : "Reintentar"}
          </button>
          <a href="/" className="inline-flex items-center justify-center rounded-md border px-4 py-2 text-sm font-medium hover:bg-accent">
            Inicio
          </a>
        </div>
      </div>
    </div>
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { title: "ADECOMEX · Gestión y Logística de Cargas" },
      { name: "description", content: "Sistema de ADECOMEX SRL para la recepción, gestión, control y seguimiento de solicitudes de gestiones aduanales en República Dominicana." },
      { property: "og:title", content: "ADECOMEX · Gestión y Logística de Cargas" },
      { property: "og:description", content: "Sistema de ADECOMEX SRL para la recepción, gestión, control y seguimiento de solicitudes de gestiones aduanales en República Dominicana." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:title", content: "ADECOMEX · Gestión y Logística de Cargas" },
      { name: "twitter:description", content: "Sistema de ADECOMEX SRL para la recepción, gestión, control y seguimiento de solicitudes de gestiones aduanales en República Dominicana." },
      { property: "og:image", content: "https://storage.googleapis.com/gpt-engineer-file-uploads/attachments/og-images/8c041c28-1b6b-4101-a58f-e6d1eaea77c0" },
      { name: "twitter:image", content: "https://storage.googleapis.com/gpt-engineer-file-uploads/attachments/og-images/8c041c28-1b6b-4101-a58f-e6d1eaea77c0" },
    ],
    links: [
      { rel: "stylesheet", href: appCss },
      { rel: "icon", href: "/favicon.png", type: "image/png" },
    ],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent as any,
});

function RootShell({ children }: { children: ReactNode }) {
  return (
    <html lang="es">
      <head>
        <HeadContent />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();
  const router = useRouter();
  const pathname = useRouterState({ select: (r) => r.location.pathname });
  const rutaAnterior = useRef(pathname);

  useEffect(() => {
    if (rutaAnterior.current === pathname) return;
    rutaAnterior.current = pathname;
    cerrarErroresAlCambiarPantalla();
  }, [pathname]);

  useEffect(() => {
    let usuarioPrevio: string | null | undefined;
    const { data: sub } = supabase.auth.onAuthStateChange((event, session) => {
      const usuario = session?.user.id ?? null;
      const mismoUsuario = usuario !== null && usuarioPrevio === usuario;
      usuarioPrevio = usuario;
      // Pantalla bloqueada por un cierre: no se recarga nada; al volver la sesión continúa el mismo usuario.
      if (bloqueoActual()) {
        if (session?.user && (event === "SIGNED_IN" || event === "TOKEN_REFRESHED")) resolverBloqueoPorSesion(session.user);
        return;
      }
      if (event !== "SIGNED_IN" && event !== "SIGNED_OUT" && event !== "USER_UPDATED") return;
      // La sesión se cerró sola con una pantalla abierta: se entra de nuevo sobre ella, sin ir al ingreso.
      if (event === "SIGNED_OUT" && alCerrarseSesionSola()) return;
      // Volver a la pestaña repite SIGNED_IN para el mismo usuario: no hay nada que revalidar ni recargar.
      if (event === "SIGNED_IN" && mismoUsuario) return;
      router.invalidate();
      if (event !== "SIGNED_OUT") queryClient.invalidateQueries();
    });
    return () => sub.subscription.unsubscribe();
  }, [router, queryClient]);
  useEffect(() => instalarRecuperacionModulos(), []);
  useEffect(() => instalarLimpiezaCachePdf(queryClient), [queryClient]);

  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <Outlet />
        <ActualizacionApp />
        <Toaster richColors />
      </TooltipProvider>
    </QueryClientProvider>
  );
}
