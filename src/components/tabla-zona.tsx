import type { ComponentProps } from "react";
import * as ScrollAreaPrimitive from "@radix-ui/react-scroll-area";
import { ScrollBar } from "@/components/ui/scroll-area";
import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";

/** Opt-in page layout: existing tables keep their rows, permissions and handlers. */
export function PaginaTabla({ className, ...props }: ComponentProps<"div">) {
  return <div className={cn("tabla-pagina", className)} {...props} />;
}

export function TarjetaTabla({ className, ...props }: ComponentProps<typeof Card>) {
  return <Card className={cn("tabla-tarjeta", className)} {...props} />;
}

export function ContenidoTabla({ className, ...props }: ComponentProps<typeof CardContent>) {
  return <CardContent className={cn("tabla-contenido", className)} {...props} />;
}

/** Compact one-line toolbar (title, filters, Columnas) so more rows fit above the fold. */
export function BarraTabla({ className, ...props }: ComponentProps<"div">) {
  return <div className={cn("tabla-barra-superior", className)} {...props} />;
}

/** One scroll viewport; always-on handles also work when the OS hides native bars. */
export function ZonaTabla({ className, children, ...props }: ComponentProps<"div">) {
  return <ScrollAreaPrimitive.Root type="always" className="tabla-zona-marco">
    <ScrollAreaPrimitive.Viewport role="region" tabIndex={0} className={cn("tabla-zona", className)} {...props}>
      {children}
      {/* Free band so the floating assistant never covers the last row's actions. */}
      <div className="tabla-zona-fin" aria-hidden />
    </ScrollAreaPrimitive.Viewport>
    <ScrollBar orientation="horizontal" className="tabla-barra" />
    <ScrollBar orientation="vertical" className="tabla-barra" />
    <ScrollAreaPrimitive.Corner />
  </ScrollAreaPrimitive.Root>;
}
