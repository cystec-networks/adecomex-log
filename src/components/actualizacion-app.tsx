import { useEffect, useState } from "react";
import { RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { hayNuevaVersion, identificadorVersionHtml, recargarAplicacion } from "@/lib/actualizacion-app";

const INTERVALO_COMPROBACION_MS = 60_000;

/** Aviso discreto; no interrumpe formularios ni recarga sin una acción del usuario. */
export function ActualizacionApp() {
  const [disponible, setDisponible] = useState(false);
  const [recargando, setRecargando] = useState(false);
  const [errorRecarga, setErrorRecarga] = useState(false);

  useEffect(() => {
    const actual = identificadorVersionHtml(document.documentElement.outerHTML);
    if (!actual) return;
    let activo = true;
    const comprobar = async () => {
      try {
        const respuesta = await fetch("/", { cache: "no-store", credentials: "same-origin" });
        if (!respuesta.ok) return;
        const publicada = identificadorVersionHtml(await respuesta.text());
        if (activo && hayNuevaVersion(actual, publicada)) setDisponible(true);
      } catch {
        // Una comprobación de versión nunca debe interrumpir el trabajo actual.
      }
    };
    const alVisible = () => { if (document.visibilityState === "visible") void comprobar(); };
    const intervalo = window.setInterval(() => { if (document.visibilityState === "visible") void comprobar(); }, INTERVALO_COMPROBACION_MS);
    document.addEventListener("visibilitychange", alVisible);
    return () => {
      activo = false;
      window.clearInterval(intervalo);
      document.removeEventListener("visibilitychange", alVisible);
    };
  }, []);

  if (!disponible) return null;
  const recargar = async () => {
    setRecargando(true);
    setErrorRecarga(false);
    try { await recargarAplicacion(); }
    catch {
      setRecargando(false);
      setErrorRecarga(true);
    }
  };
  return <div className="fixed bottom-4 left-4 z-[100] flex max-w-[calc(100vw-2rem)] flex-wrap items-center gap-3 rounded-md border bg-card px-3 py-2 text-[12px] text-card-foreground shadow-lg" role="status">
    <span>{errorRecarga ? "No se pudo preparar la recarga. Inténtalo de nuevo." : "Hay una versión nueva"}</span>
    <Button size="sm" variant="outline" className="h-7 px-2 text-[12px]" disabled={recargando} onClick={() => void recargar()}>
      <RefreshCw className="mr-1 h-3.5 w-3.5" />{recargando ? "Recargando…" : "Recargar"}
    </Button>
  </div>;
}
