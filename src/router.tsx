import { QueryCache, QueryClient } from "@tanstack/react-query";
import { createRouter } from "@tanstack/react-router";
import { routeTree } from "./routeTree.gen";
import { avisarLecturaIncompleta } from "./lib/lectura-completa-aviso";

export const getRouter = () => {
  const queryClient = new QueryClient({
    // Una página que falla en una lectura completa se muestra siempre, aunque la pantalla no pinte el error.
    queryCache: new QueryCache({ onError: avisarLecturaIncompleta }),
    defaultOptions: {
      queries: {
        staleTime: 60_000,
        gcTime: 10 * 60_000,
        refetchOnWindowFocus: false,
        retry: 1,
      },
    },
  });


  const router = createRouter({
    routeTree,
    context: { queryClient },
    scrollRestoration: true,
    defaultPreloadStaleTime: 0,
  });

  return router;
};
