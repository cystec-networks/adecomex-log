import { ChevronDown, Rows3, Undo2, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuCheckboxItem, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuRadioGroup, DropdownMenuRadioItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { ETIQUETAS_TAMANO, normalizarTamanoInterfaz, TAMANOS_INTERFAZ } from "@/lib/interfaz-escritorio-vista-previa";
import type { useInterfazEscritorioPreview } from "@/components/use-interfaz-escritorio-preview";
import { useMarcoComun } from "@/components/marco-comun";
import { usePresentacionVistas } from "@/components/use-presentacion-vistas";
import { enVersionAnterior, PRESENTACION_ANTERIOR, PRESENTACION_INICIAL } from "@/lib/presentacion-vistas";

export function TamanoInterfazControl({ interfaz }: { interfaz: ReturnType<typeof useInterfazEscritorioPreview> }) {
  const marco = useMarcoComun();
  const presentacion = usePresentacionVistas();
  if (!interfaz.disponible) return null;
  const anterior = enVersionAnterior(presentacion, interfaz.activa);
  // One per-person switch for everything new; each part can still be chosen on its own.
  const cambiarVersion = () => {
    if (anterior) {
      presentacion.actualizar({ listado: PRESENTACION_INICIAL.listado, barra: PRESENTACION_INICIAL.barra, panel: PRESENTACION_INICIAL.panel, marco: PRESENTACION_INICIAL.marco });
      interfaz.actualizar({ activa: true });
    } else {
      presentacion.actualizar(PRESENTACION_ANTERIOR);
      interfaz.actualizar({ activa: false });
    }
  };
  return <DropdownMenu>
    <DropdownMenuTrigger asChild>
      <Button variant="ghost" size="sm" iconOnly={interfaz.activa} className={`h-8 shrink-0 gap-1 text-[12px] ${interfaz.activa ? "w-8 px-0" : "px-2"}`} aria-label="Tamaño de interfaz" title={interfaz.activa ? `Tamaño de interfaz: ${ETIQUETAS_TAMANO[interfaz.tamano]}` : "Tamaño de interfaz y modo de escritorio"}>
        <Rows3 className="size-3.5" />
        {!interfaz.activa && <><span>Diseño adaptable</span><ChevronDown className="size-3" /></>}
      </Button>
    </DropdownMenuTrigger>
    <DropdownMenuContent align="end" className="w-64">
      <DropdownMenuLabel>Composición de escritorio</DropdownMenuLabel>
      <DropdownMenuCheckboxItem checked={interfaz.activa} onCheckedChange={activa => interfaz.actualizar({ activa })}>
        Vista fija desde 1.000 px
      </DropdownMenuCheckboxItem>
      <DropdownMenuSeparator />
      <DropdownMenuCheckboxItem checked={marco.habilitada} onCheckedChange={marco.alternar} disabled={!interfaz.activa}>
        Marco uniforme de escritorio
      </DropdownMenuCheckboxItem>
      <DropdownMenuSeparator />
      <DropdownMenuLabel>Tamaño de interfaz</DropdownMenuLabel>
      <DropdownMenuRadioGroup value={interfaz.tamano} onValueChange={valor => interfaz.actualizar({ tamano: normalizarTamanoInterfaz(valor), activa: true })}>
        {TAMANOS_INTERFAZ.map(tamano => <DropdownMenuRadioItem key={tamano} value={tamano}>
          {ETIQUETAS_TAMANO[tamano]}{tamano === "compacta" ? " · 12–13 px" : tamano === "normal" ? " · 13 px" : " · 14 px"}
        </DropdownMenuRadioItem>)}
      </DropdownMenuRadioGroup>
      <DropdownMenuSeparator />
      <DropdownMenuCheckboxItem
        checked={interfaz.activa && interfaz.menuFlotante}
        disabled={!interfaz.activa}
        onCheckedChange={menuFlotante => interfaz.actualizar({ menuFlotante, activa: true })}
      >
        Paneles flotantes del menú
      </DropdownMenuCheckboxItem>
      <div className="px-2 py-1.5 text-[11px] leading-4 text-muted-foreground">Desactiva los paneles para volver al menú anterior. El menú lateral recuerda si lo dejas abierto o cerrado.</div>
      <DropdownMenuSeparator />
      <DropdownMenuItem onSelect={cambiarVersion}>
        {anterior ? <Sparkles className="size-4" /> : <Undo2 className="size-4" />}
        {anterior ? "Usar la presentación nueva" : "Volver a la versión anterior"}
      </DropdownMenuItem>
      <div className="px-2 py-1 text-[11px] leading-4 text-muted-foreground">{anterior ? "Estás en la versión anterior. Tu elección queda guardada en tu cuenta." : "Devuelve menú, listado de Expedientes y Detalle a como estaban antes. Se guarda en tu cuenta, no en este equipo."}</div>
      <div className="px-2 pb-1 text-[11px] leading-4 text-muted-foreground">{interfaz.sincronizacion === "cargando" ? "Sincronizando con tu cuenta…" : interfaz.sincronizacion === "cuenta" ? "Tamaño guardado en tu cuenta y en este equipo." : "Respaldo local; se sincronizará al recuperar conexión."}</div>
    </DropdownMenuContent>
  </DropdownMenu>;
}
