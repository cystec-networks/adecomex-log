import type { ComponentProps, ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { ChevronDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { TooltipProvider } from "@/components/ui/tooltip";
import { DropdownMenu, DropdownMenuContent, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import { useIsMobile } from "@/hooks/use-mobile";

/** Common action bar (see root AGENTS.md): navigation, permissions and mutations remain owned by each screen. «Más» is omitted when the screen has nothing infrequent. */
export function BarraAcciones({ nombre, principal, frecuentes, secundarias, mas, className }: {
  nombre: string; principal: ReactNode; frecuentes?: ReactNode; secundarias?: ReactNode; mas?: ReactNode; className?: string;
}) {
  return <TooltipProvider delayDuration={150}>
    <div role="group" aria-label={nombre} className={cn("barra-acciones flex shrink-0 items-center gap-1.5", className)}>
      {principal}
      {frecuentes}
      {secundarias}
      {mas && <DropdownMenu>
        <DropdownMenuTrigger asChild><Button variant="outline" size="sm" className="h-8 gap-1 px-2 text-[13px]" aria-label="Más acciones">Más<ChevronDown className="size-3.5" aria-hidden /></Button></DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="max-h-[min(28rem,80dvh)] overflow-y-auto">{mas}</DropdownMenuContent>
      </DropdownMenu>}
    </div>
  </TooltipProvider>;
}

export function AccionBarra({ nombre, icono: Icono, principal = false, soloIcono = false, ayuda, menu = false, children, className, ...props }: Omit<ComponentProps<typeof Button>, "children"> & {
  nombre: string; icono: LucideIcon; principal?: boolean; soloIcono?: boolean; /** Explicación para el estado desactivado. */ ayuda?: string; /** Abre un menú: muestra la flecha junto al texto. */ menu?: boolean; children?: ReactNode;
}) {
  const compacto = useIsMobile(1094);
  const contenido = <><Icono className="size-4" aria-hidden />{!soloIcono && <span className="barra-accion-texto">{nombre}</span>}{menu && !soloIcono && <ChevronDown className="barra-accion-texto size-3.5 opacity-60" aria-hidden />}</>;
  return <Button {...props} variant={principal ? "default" : "outline"} size="sm" aria-label={nombre} title={ayuda ?? nombre} iconOnly={soloIcono || compacto}
    className={cn("h-8 shrink-0 gap-1.5 px-2 text-[13px]", soloIcono ? "w-8 p-0" : "barra-accion-con-texto", className)}>
    {props.asChild && children ? children : contenido}
  </Button>;
}
