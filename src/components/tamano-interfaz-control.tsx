import { ChevronDown, Rows3 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuCheckboxItem, DropdownMenuContent, DropdownMenuLabel, DropdownMenuRadioGroup, DropdownMenuRadioItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { ETIQUETAS_TAMANO, normalizarTamanoInterfaz, TAMANOS_INTERFAZ } from "@/lib/interfaz-escritorio-vista-previa";
import type { useInterfazEscritorioPreview } from "@/components/use-interfaz-escritorio-preview";

export function TamanoInterfazControl({ interfaz }: { interfaz: ReturnType<typeof useInterfazEscritorioPreview> }) {
  if (!interfaz.disponible) return null;
  return <DropdownMenu>
    <DropdownMenuTrigger asChild>
      <Button variant="ghost" size="sm" className="h-8 shrink-0 gap-1 px-2 text-[12px]" aria-label="Tamaño de interfaz" title="Tamaño de interfaz y modo de escritorio">
        <Rows3 className="size-3.5" />
        <span>{interfaz.activa ? ETIQUETAS_TAMANO[interfaz.tamano] : "Diseño adaptable"}</span>
        <ChevronDown className="size-3" />
      </Button>
    </DropdownMenuTrigger>
    <DropdownMenuContent align="end" className="w-64">
      <DropdownMenuLabel>Composición de escritorio</DropdownMenuLabel>
      <DropdownMenuCheckboxItem checked={interfaz.activa} onCheckedChange={activa => interfaz.actualizar({ activa })}>
        Vista fija desde 1.000 px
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
      <div className="px-2 pb-1 text-[11px] leading-4 text-muted-foreground">{interfaz.sincronizacion === "cargando" ? "Sincronizando con tu cuenta…" : interfaz.sincronizacion === "cuenta" ? "Tamaño guardado en tu cuenta y en este equipo." : "Respaldo local; se sincronizará al recuperar conexión."}</div>
    </DropdownMenuContent>
  </DropdownMenu>;
}
