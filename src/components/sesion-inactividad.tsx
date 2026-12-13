import { useEffect, useRef, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  AlertDialog, AlertDialogAction, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  CLAVE_ACTIVIDAD, INACTIVIDAD_MINUTOS, evaluarInactividad, formatoCuentaRegresiva, hayPeticionLarga, hayTareaLarga,
  instalarSeguimientoPeticiones, leerUltimaActividad, registrarActividad,
} from "@/lib/sesion-inactividad";
import { cerrarSesionPorInactividad } from "@/lib/sesion-verificacion";

const EVENTOS = ["pointerdown", "pointermove", "keydown", "wheel", "touchstart", "scroll"] as const;
const AVISO_RED = "sesion-red";

/** Montado una vez en el área interna (también en /visor): vigila inactividad y conexión. */
export function SesionInactividad() {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [restanteMs, setRestanteMs] = useState<number | null>(null);
  const enAviso = useRef(false);

  useEffect(() => {
    instalarSeguimientoPeticiones();
    let ultimaEscritura = 0;
    let cerrando = false;

    const marcar = () => {
      // Durante el aviso solo cuenta pulsar «Seguir conectado» (o una tarea en marcha).
      if (enAviso.current) return;
      const ahora = Date.now();
      if (ahora - ultimaEscritura < 5000) return;
      ultimaEscritura = ahora;
      registrarActividad(ahora);
    };

    const revisar = () => {
      if (cerrando) return;
      const ahora = Date.now();
      if (queryClient.isMutating() > 0 || hayTareaLarga() || hayPeticionLarga(ahora)) registrarActividad(ahora);
      let ultima = leerUltimaActividad();
      if (ultima === null) { registrarActividad(ahora); ultima = ahora; }
      const { fase, restanteMs: restante } = evaluarInactividad(ahora, ultima);
      if (fase === "vencida") {
        cerrando = true;
        enAviso.current = false;
        setRestanteMs(null);
        void cerrarSesionPorInactividad(queryClient).then(() => navigate({ to: "/auth", replace: true }));
        return;
      }
      enAviso.current = fase === "aviso";
      setRestanteMs(fase === "aviso" ? restante : null);
    };

    const alAlmacenar = (evento: StorageEvent) => { if (evento.key === CLAVE_ACTIVIDAD) revisar(); };
    const alVisible = () => { if (document.visibilityState === "visible") revisar(); };
    const sinRed = () => toast.loading("Sin conexión. Reconectando…", { id: AVISO_RED, duration: Infinity });
    const conRed = () => toast.success("Conexión restablecida", { id: AVISO_RED, duration: 3000 });

    for (const evento of EVENTOS) window.addEventListener(evento, marcar, { capture: true, passive: true });
    window.addEventListener("storage", alAlmacenar);
    window.addEventListener("offline", sinRed);
    window.addEventListener("online", conRed);
    document.addEventListener("visibilitychange", alVisible);
    const intervalo = window.setInterval(revisar, 1000);
    revisar();
    return () => {
      for (const evento of EVENTOS) window.removeEventListener(evento, marcar, { capture: true });
      window.removeEventListener("storage", alAlmacenar);
      window.removeEventListener("offline", sinRed);
      window.removeEventListener("online", conRed);
      document.removeEventListener("visibilitychange", alVisible);
      window.clearInterval(intervalo);
    };
  }, [queryClient, navigate]);

  const seguir = () => {
    enAviso.current = false;
    registrarActividad();
    setRestanteMs(null);
  };

  return (
    <AlertDialog open={restanteMs !== null} onOpenChange={(abierto) => { if (!abierto) seguir(); }}>
      <AlertDialogContent className="max-w-sm">
        <AlertDialogHeader>
          <AlertDialogTitle>¿Sigues ahí?</AlertDialogTitle>
          <AlertDialogDescription>
            Llevas casi {INACTIVIDAD_MINUTOS} minutos sin usar la aplicación. Tu sesión se cerrará en{" "}
            <span className="font-semibold tabular-nums text-foreground" data-testid="cuenta-inactividad">
              {formatoCuentaRegresiva(restanteMs ?? 0)}
            </span>
            . Lo que tengas sin guardar se perdería.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogAction onClick={seguir}>Seguir conectado</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
