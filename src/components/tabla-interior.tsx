import { useEffect, useRef, type ComponentProps } from "react";
import { cn } from "@/lib/utils";

/**
 * Common piece for tables inside a record or form (merchandise, costs, containers…).
 * The page keeps scrolling; only this box scrolls sideways. Mark the identifying cell of
 * every row (header, body and totals) with `data-tabla-id` and the actions cell with
 * `data-tabla-acciones`: both stay in view, with a soft shadow only while columns are
 * hidden behind them. `alto` caps the height so the header and the `<tfoot>` totals stay visible.
 */
export function TablaInterior({ nombre, alto = false, className, children, ...props }: ComponentProps<"div"> & {
  /** Accessible name of the scroll region, e.g. «Detalle de mercancía». */
  nombre: string;
  alto?: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const caja = ref.current;
    if (!caja) return;
    const medir = () => {
      // The identifying column may not be the first one: it only sticks once the columns before it are gone.
      const id = caja.querySelector<HTMLElement>("thead [data-tabla-id]");
      let previo = 0;
      for (let c = id?.previousElementSibling; c; c = c.previousElementSibling) previo += (c as HTMLElement).offsetWidth;
      const resto = caja.scrollWidth - caja.clientWidth - caja.scrollLeft;
      caja.dataset["desplazadaInicio"] = String(caja.scrollLeft > previo + 1);
      caja.dataset["desplazadaFin"] = String(resto > 1);
      caja.dataset["desplazable"] = String(caja.scrollWidth - caja.clientWidth > 1);
    };
    medir();
    caja.addEventListener("scroll", medir, { passive: true });
    const observador = new ResizeObserver(medir);
    observador.observe(caja);
    const tabla = caja.querySelector("table");
    if (tabla) observador.observe(tabla);
    return () => { caja.removeEventListener("scroll", medir); observador.disconnect(); };
  }, []);
  return (
    <div ref={ref} role="region" aria-label={nombre} tabIndex={0} data-alto={alto ? "true" : undefined}
      className={cn("tabla-interior", className)} {...props}>
      {children}
    </div>
  );
}
