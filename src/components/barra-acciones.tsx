import type { ComponentProps, ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { ChevronDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { DropdownMenu, DropdownMenuContent, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";

/** Pilot only: navigation, permissions and mutations remain owned by each screen. */
export function BarraAcciones({ nombre, principal, frecuentes, secundarias, mas }: {
  nombre: string; principal: ReactNode; frecuentes?: ReactNode; secundarias?: ReactNode; mas: ReactNode;
}) {
  return <TooltipProvider delayDuration={150}>
    <div role="group" aria-label={nombre} className="barra-acciones flex shrink-0 items-center gap-1.5">
      {principal}
      {frecuentes}
      {secundarias}
      <DropdownMenu>
        <DropdownMenuTrigger asChild><Button variant="outline" size="sm" className="h-8 gap-1 px-2 text-[13px]" aria-label="Más acciones">Más<ChevronDown className="size-3.5" aria-hidden /></Button></DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="max-h-[min(28rem,80dvh)] overflow-y-auto">{mas}</DropdownMenuContent>
      </DropdownMenu>
    </div>
  </TooltipProvider>;
}

export function AccionBarra({ nombre, icono: Icono, principal = false, soloIcono = false, children, className, ...props }: Omit<ComponentProps<typeof Button>, "children"> & {
  nombre: string; icono: LucideIcon; principal?: boolean; soloIcono?: boolean; children?: ReactNode;
}) {
  const contenido = <><Icono className="size-4" aria-hidden />{!soloIcono && <span className="barra-accion-texto">{nombre}</span>}</>;
  return <Tooltip><TooltipTrigger asChild>
    <Button {...props} variant={principal ? "default" : "outline"} size="sm" aria-label={nombre} title={nombre}
      className={cn("h-8 shrink-0 gap-1.5 px-2 text-[13px]", soloIcono ? "w-8 p-0" : "barra-accion-con-texto", className)}>
      {props.asChild && children ? children : contenido}
    </Button>
  </TooltipTrigger><TooltipContent>{nombre}</TooltipContent></Tooltip>;
}