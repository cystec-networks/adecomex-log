import { CampoContrasena } from "@/components/campo-contrasena";
import { useEffect, useRef, useState, useSyncExternalStore, type FormEvent } from "react";
import { useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import * as AlertDialogPrimitive from "@radix-ui/react-alert-dialog";
import { toast } from "@/lib/avisos";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  CLAVE_ACTIVIDAD, CLAVE_AJUSTE_MINUTOS, CLAVE_MINUTOS, CLAVE_PRUEBA, INACTIVIDAD_MINUTOS, PRUEBA_MINUTOS, TEXTO_AVISO_REINGRESO,
  cambiarPruebaInactividad, enVistaPrevia, evaluarInactividadActual, formatoCuentaRegresiva, guardarMinutosConfigurados,
  hayPeticionLarga, hayTareaLarga, instalarSeguimientoPeticiones, leerUltimaActividad, minutosSinActividad,
  normalizarMinutosInactividad, pruebaInactividadActiva, registrarActividad, textoAvisoInactividad,
} from "@/lib/sesion-inactividad";
import { bloqueoActual, registrarInterfazSesion, suscribirBloqueo, textoMotivoCierre, type BloqueoSesion } from "@/lib/sesion-reingreso";
import { cerrarSesionManual, cerrarSesionPorInactividad, reingresar } from "@/lib/sesion-verificacion";
import { useSystemSetting } from "@/lib/system-settings";

const EVENTOS = ["pointerdown", "pointermove", "keydown", "wheel", "touchstart", "scroll"] as const;
const AVISO_RED = "sesion-red";

/** Montado una vez en el área interna (también en /visor): vigila inactividad y conexión. */
export function SesionInactividad() {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [aviso, setAviso] = useState<{ restanteMs: number; minutos: number } | null>(null);
  const [vistaPrevia, setVistaPrevia] = useState(false);
  const [prueba, setPrueba] = useState(false);
  const [saliendo, setSaliendo] = useState(false);
  const enAviso = useRef(false);
  const botonSeguir = useRef<HTMLButtonElement>(null);
  const bloqueo = useSyncExternalStore(suscribirBloqueo, bloqueoActual, () => null);

  // Tiempo fijado por Administrador: se copia al navegador para decidir sin red y entre pestañas.
  const ajuste = useSystemSetting(CLAVE_AJUSTE_MINUTOS, String(INACTIVIDAD_MINUTOS));
  const minutosAjuste = ajuste.isSuccess ? ajuste.data.value : null;
  useEffect(() => {
    if (minutosAjuste === null || bloqueoActual()) return;
    guardarMinutosConfigurados(normalizarMinutosInactividad(minutosAjuste));
  }, [minutosAjuste]);

  useEffect(() => registrarInterfazSesion(), []);

  useEffect(() => {
    instalarSeguimientoPeticiones();
    setVistaPrevia(enVistaPrevia());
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
      // Pantalla bloqueada esperando el reingreso: no hay nada que vigilar hasta entonces.
      if (bloqueoActual()) { enAviso.current = false; setAviso(null); return; }
      const ahora = Date.now();
      setPrueba(pruebaInactividadActiva());
      if (queryClient.isMutating() > 0 || hayTareaLarga() || hayPeticionLarga(ahora)) registrarActividad(ahora);
      let ultima = leerUltimaActividad();
      if (ultima === null) { registrarActividad(ahora); ultima = ahora; }
      const { fase, restanteMs } = evaluarInactividadActual(ahora, ultima);
      if (fase === "vencida") {
        cerrando = true;
        enAviso.current = false;
        setAviso(null);
        void cerrarSesionPorInactividad(queryClient, { conservarPantalla: true }).then((conservada) => {
          cerrando = false;
          if (!conservada) navigate({ to: "/auth", replace: true });
        });
        return;
      }
      enAviso.current = fase === "aviso";
      setAviso(fase === "aviso" ? { restanteMs, minutos: minutosSinActividad(ahora, ultima) } : null);
    };

    const alAlmacenar = (evento: StorageEvent) => { if (evento.key === CLAVE_ACTIVIDAD || evento.key === CLAVE_PRUEBA || evento.key === CLAVE_MINUTOS) revisar(); };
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
    setAviso(null);
  };

  const cerrarAhora = async () => {
    setSaliendo(true);
    enAviso.current = false;
    await cerrarSesionManual(queryClient);
    toast.success("Sesión cerrada");
    navigate({ to: "/auth", replace: true });
  };

  const alternarPrueba = () => {
    const activa = !pruebaInactividadActiva();
    cambiarPruebaInactividad(activa);
    setPrueba(activa);
    toast.info(activa
      ? `Prueba activada: aviso al minuto 1 y cierre a los ${PRUEBA_MINUTOS} minutos sin actividad.`
      : "Prueba desactivada: vuelve el tiempo normal de inactividad.");
  };

  return (
    <>
      {vistaPrevia && (
        <button
          type="button"
          onClick={alternarPrueba}
          data-testid="prueba-inactividad"
          aria-pressed={prueba}
          title="Solo existe en la vista previa; no aparece en la aplicación publicada."
          className={`fixed bottom-1 left-1/2 z-[90] -translate-x-1/2 rounded-full border px-2.5 py-0.5 text-[11px] shadow-sm ${prueba ? "border-amber-400 bg-amber-100 text-amber-900" : "border-border bg-card text-muted-foreground hover:text-foreground"}`}
        >
          {prueba ? `Prueba: cierre a los ${PRUEBA_MINUTOS} min · Desactivar` : `Probar cierre a ${PRUEBA_MINUTOS} min`}
        </button>
      )}
      {bloqueo && <ReingresoSesion bloqueo={bloqueo} />}
      <AlertDialogPrimitive.Root open={aviso !== null && !bloqueo} onOpenChange={(abierto) => { if (!abierto && !saliendo) seguir(); }}>
        <AlertDialogPrimitive.Portal>
          {/* Por encima de cualquier pantalla, ventana o visor. */}
          <AlertDialogPrimitive.Overlay className="fixed inset-0 z-[1000] bg-black/60" />
          <AlertDialogPrimitive.Content
            onOpenAutoFocus={(evento) => { evento.preventDefault(); botonSeguir.current?.focus(); }}
            className="fixed left-1/2 top-1/2 z-[1001] grid w-[calc(100vw-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 gap-4 rounded-lg border bg-background p-6 shadow-2xl"
          >
            <div className="space-y-2">
              <AlertDialogPrimitive.Title className="text-[16px] font-semibold">¿Sigues ahí?</AlertDialogPrimitive.Title>
              <AlertDialogPrimitive.Description className="text-[13px] text-muted-foreground">
                {textoAvisoInactividad(aviso?.minutos ?? 0)} Tu sesión se cerrará en{" "}
                <span className="font-semibold tabular-nums text-foreground" data-testid="cuenta-inactividad">
                  {formatoCuentaRegresiva(aviso?.restanteMs ?? 0)}
                </span>
                . {TEXTO_AVISO_REINGRESO}
              </AlertDialogPrimitive.Description>
            </div>
            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <Button type="button" variant="outline" disabled={saliendo} onClick={() => void cerrarAhora()}>
                Cerrar sesión ahora
              </Button>
              <Button type="button" ref={botonSeguir} disabled={saliendo} onClick={seguir}>
                Seguir conectado
              </Button>
            </div>
          </AlertDialogPrimitive.Content>
        </AlertDialogPrimitive.Portal>
      </AlertDialogPrimitive.Root>
    </>
  );
}

/** Ventana de ingreso sobre la pantalla que quedó abierta; lo que se estaba llenando sigue detrás. */
function ReingresoSesion({ bloqueo }: { bloqueo: BloqueoSesion }) {
  const [email, setEmail] = useState(bloqueo.email);
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [entrando, setEntrando] = useState(false);
  const campoClave = useRef<HTMLInputElement>(null);

  const entrar = async (evento: FormEvent) => {
    evento.preventDefault();
    if (entrando) return;
    setEntrando(true);
    setError(null);
    const fallo = await reingresar(email, password);
    // Si entró, la ventana desaparece sola (mismo usuario) o la página se recarga (otro usuario).
    if (fallo) { setError(fallo); setEntrando(false); setPassword(""); campoClave.current?.focus(); }
  };

  return (
    <AlertDialogPrimitive.Root open>
      <AlertDialogPrimitive.Portal>
        <AlertDialogPrimitive.Overlay className="fixed inset-0 z-[1002] bg-black/80 backdrop-blur-sm" />
        <AlertDialogPrimitive.Content
          data-testid="reingreso-sesion"
          onEscapeKeyDown={(evento) => evento.preventDefault()}
          onOpenAutoFocus={(evento) => { evento.preventDefault(); campoClave.current?.focus(); }}
          className="fixed left-1/2 top-1/2 z-[1003] grid w-[calc(100vw-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 gap-4 rounded-lg border bg-background p-6 shadow-2xl"
        >
          <div className="space-y-2">
            <AlertDialogPrimitive.Title className="text-[16px] font-semibold">Vuelve a entrar para continuar</AlertDialogPrimitive.Title>
            <AlertDialogPrimitive.Description className="text-[13px] text-muted-foreground">
              <span data-testid="motivo-cierre" className="text-foreground">{textoMotivoCierre(bloqueo.motivo, bloqueo.minutos)}</span>{" "}
              Tu pantalla sigue abierta detrás de esta ventana, con lo que estabas llenando.
            </AlertDialogPrimitive.Description>
          </div>
          <form onSubmit={(evento) => void entrar(evento)} className="grid gap-3">
            <div className="grid gap-1.5">
              <Label htmlFor="reingreso-correo">Correo</Label>
              <Input id="reingreso-correo" type="email" required autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="reingreso-clave">Contraseña</Label>
              <CampoContrasena id="reingreso-clave" ref={campoClave} required autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
            </div>
            {error && <p role="alert" className="text-[13px] text-destructive">{error}</p>}
            <p className="text-[11px] text-muted-foreground">
              Solo esta cuenta continúa donde estaba. Si entras con otra cuenta, la pantalla se recarga limpia.
            </p>
            <Button type="submit" disabled={entrando || !email || !password}>
              {entrando ? "Entrando…" : "Entrar y continuar"}
            </Button>
          </form>
        </AlertDialogPrimitive.Content>
      </AlertDialogPrimitive.Portal>
    </AlertDialogPrimitive.Root>
  );
}
