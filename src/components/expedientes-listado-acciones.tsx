import { Link } from "@tanstack/react-router";
import { Plus, ShieldCheck, Ship, RotateCcw } from "lucide-react";
import { BarraAcciones, AccionBarra } from "@/components/barra-acciones";
import { CierreLoteBoton } from "@/components/cierre-expediente";
import { HerramientasDgaVuceItems, RastreosEnvioItems } from "@/components/accesos-rapidos-expediente";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuSub, DropdownMenuSubContent, DropdownMenuSubTrigger, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";

export function ExpedientesListadoAcciones({ exportacion, onAnterior, anterior = false }: { exportacion: boolean; onAnterior?: () => void; anterior?: boolean }) {
  return <BarraAcciones nombre="Acciones de Expedientes"
    principal={<AccionBarra nombre="Nuevo Expediente" icono={Plus} principal asChild><Link to="/expedientes/$id" params={{ id: "nuevo" }} search={{ nuevo: "", solicitud: "", tipo: exportacion ? "exportacion" : "" }}><Plus className="size-4" aria-hidden /><span className="barra-accion-texto">Nuevo Expediente</span></Link></AccionBarra>}
    frecuentes={<DropdownMenu><Tooltip><TooltipTrigger asChild><DropdownMenuTrigger asChild><Button variant="outline" size="icon" className="h-8 w-8" aria-label="Rastreos de Envío" title="Rastreos de Envío"><Ship className="size-4" aria-hidden /></Button></DropdownMenuTrigger></TooltipTrigger><TooltipContent>Rastreos de Envío</TooltipContent></Tooltip><DropdownMenuContent align="end" className="max-h-[80dvh] overflow-y-auto"><RastreosEnvioItems /></DropdownMenuContent></DropdownMenu>}
    secundarias={<CierreLoteBoton className="barra-accion-con-texto h-8 gap-1.5 px-2 text-[13px] [&_svg]:m-0" barraAcciones />}
    mas={<>
      <DropdownMenuLabel>Consultas externas</DropdownMenuLabel>
      <DropdownMenuSub><DropdownMenuSubTrigger><ShieldCheck className="mr-2 size-4" />DGA/VUCE</DropdownMenuSubTrigger><DropdownMenuSubContent className="max-h-[80dvh] w-64 overflow-y-auto"><HerramientasDgaVuceItems /></DropdownMenuSubContent></DropdownMenuSub>
      {onAnterior && <><DropdownMenuSeparator /><DropdownMenuLabel>Presentación</DropdownMenuLabel><DropdownMenuItem onSelect={onAnterior}><RotateCcw className="mr-2 size-4" />{anterior ? "Probar nuevo listado" : "Volver al listado anterior"}</DropdownMenuItem></>}
    </>}
  />;
}