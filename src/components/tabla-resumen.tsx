import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState, type ComponentProps } from "react";
import { ChevronsDownUp, ChevronsUpDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { elegirPreferenciaSincronizada, guardarPreferenciaCuenta, leerPreferenciaCuenta } from "@/lib/preferencias-cuenta";
import { cabeResumenTabla, elegirResumenTabla, estadoResumenTabla, normalizarResumenTabla, type PreferenciaResumenTabla } from "@/lib/tabla-resumen";
import { cn } from "@/lib/utils";

/**
 * Resumen plegable encima de una tabla de la zona común (recuadros de totales,
 * avisos). La elección se guarda en la cuenta de la persona con copia local;
 * abrir la pantalla nunca escribe. Sin elección de plegado, se pliega solo
 * cuando la tabla no conservaría su mínimo dentro de la ventana.
 */
export function useResumenTabla(usuarioId: string | undefined, tabla: string) {
  const claveCuenta = `tabla-resumen:${tabla}:v1`;
  const id = useId();
  const [pref, setPref] = useState<PreferenciaResumenTabla>({});
  const [cabe, setCabe] = useState(true);
  const [abiertoAhora, setAbiertoAhora] = useState(false);
  const cuerpo = useRef<HTMLDivElement | null>(null);
  /** Alto de todo lo que no es la tabla, medido con el resumen desplegado. */
  const restoAbierto = useRef<number | null>(null);
  const estado = estadoResumenTabla({ plegadoElegido: pref.plegado, cabe, abiertoAhora });
  const abierto = estado === "abierto";

  useLayoutEffect(() => {
    if (!usuarioId) return;
    let vivo = true;
    const claveLocal = `adecomex:${claveCuenta}:${usuarioId}`;
    let local: PreferenciaResumenTabla = {};
    try { local = normalizarResumenTabla(JSON.parse(localStorage.getItem(claveLocal) ?? "null")); } catch { /* sin copia local */ }
    setPref(local);
    leerPreferenciaCuenta(supabase, usuarioId, claveCuenta).then((remota) => {
      if (!vivo) return;
      const { valor, subir } = elegirPreferenciaSincronizada(local, remota, normalizarResumenTabla);
      setPref(valor);
      // Solo se sube una elección real hecha sin conexión, nunca la ausencia de elección.
      if (subir && local.actualizadoEn) void guardarPreferenciaCuenta(supabase, usuarioId, claveCuenta, local).catch(() => {});
      else if (!subir) { try { localStorage.setItem(claveLocal, JSON.stringify(valor)); } catch { /* queda la copia de la cuenta */ } }
    }).catch(() => {});
    return () => { vivo = false; };
  }, [usuarioId, claveCuenta]);

  const medir = useCallback(() => {
    const nodo = cuerpo.current;
    const area = nodo?.closest("main");
    const pagina = nodo?.closest(".tabla-pagina");
    const tabla = pagina?.querySelector<HTMLElement>(".tabla-zona-marco") ?? pagina?.querySelector<HTMLElement>(".tabla-contenido");
    if (!nodo || !area || !tabla) return;
    // En teléfonos la página se desplaza entera por diseño: no hay plegado automático.
    if (!window.matchMedia("(min-width: 768px)").matches) { setCabe(true); return; }
    if (!nodo.hidden) restoAbierto.current = area.scrollHeight - tabla.offsetHeight;
    if (restoAbierto.current === null) return;
    setCabe(cabeResumenTabla(area.clientHeight, restoAbierto.current, parseFloat(getComputedStyle(tabla).minHeight) || 0));
  }, []);

  // Tras cada pintado: filtros que saltan de línea o datos recién cargados cambian lo que ocupa el resto.
  useLayoutEffect(medir);
  // The body may mount after the first render (a screen that shows «Cargando…» first): follow it.
  const [area, setArea] = useState<HTMLElement | null>(null);
  useLayoutEffect(() => {
    const actual = cuerpo.current?.closest("main") ?? null;
    if (actual !== area) setArea(actual);
  });
  useEffect(() => {
    if (!area || typeof ResizeObserver === "undefined") return;
    const observador = new ResizeObserver(medir);
    observador.observe(area);
    return () => observador.disconnect();
  }, [area, medir]);

  const alternar = useCallback(() => {
    const plegar = abierto;
    const siguiente = elegirResumenTabla(plegar, new Date());
    setPref(siguiente);
    setAbiertoAhora(!plegar);
    if (!usuarioId) return;
    try { localStorage.setItem(`adecomex:${claveCuenta}:${usuarioId}`, JSON.stringify(siguiente)); } catch { /* queda la copia de la cuenta */ }
    void guardarPreferenciaCuenta(supabase, usuarioId, claveCuenta, siguiente).catch(() => {});
  }, [abierto, usuarioId, claveCuenta]);

  return { id, estado, abierto, alternar, cuerpo };
}

type Resumen = ReturnType<typeof useResumenTabla>;

/** Botón que pliega o despliega el resumen; va donde la pantalla tenga sitio (encabezado, fila de filtros). */
export function BotonResumenTabla({ resumen, nombre, className }: { resumen: Resumen; /** Qué se pliega, en minúsculas: «saldos», «totales». */ nombre: string; className?: string }) {
  const Icono = resumen.abierto ? ChevronsDownUp : ChevronsUpDown;
  const ayuda = resumen.estado === "plegado-automatico"
    ? `Se plegó para dejar a la vista las filas y la barra de la tabla. Pulsa para mostrar ${nombre}.`
    : resumen.abierto ? `Plegar ${nombre} para dar más espacio a la tabla` : `Mostrar ${nombre}`;
  return (
    <Button type="button" variant="outline" size="sm" className={cn("shrink-0", className)} aria-expanded={resumen.abierto} aria-controls={resumen.id} title={ayuda} onClick={resumen.alternar}>
      <Icono className="mr-1 h-4 w-4" aria-hidden /> {resumen.abierto ? "Ocultar" : "Mostrar"} {nombre}
    </Button>
  );
}

/** Contenido plegable: se oculta sin desmontarse, así conserva lo escrito o elegido dentro. */
export function CuerpoResumenTabla({ resumen, className, ...props }: ComponentProps<"div"> & { resumen: Resumen }) {
  return <div ref={resumen.cuerpo} id={resumen.id} data-tabla-resumen={resumen.estado} hidden={!resumen.abierto} className={cn(className, !resumen.abierto && "hidden")} {...props} />;
}
