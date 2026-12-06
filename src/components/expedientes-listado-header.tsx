import { useEffect, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { ChevronDown, Plus, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuSub, DropdownMenuSubContent, DropdownMenuSubTrigger, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { CierreLoteBoton } from "@/components/cierre-expediente";
import { HerramientasDgaVuceItems, HerramientasDgaVuceMenu, RastreosEnvioItems, RastreosEnvioMenu } from "@/components/accesos-rapidos-expediente";
import { compactacionListado } from "@/lib/expedientes-busqueda";
import { esAtajoBusqueda, puedeEnfocarBusqueda } from "@/lib/busqueda-atajos";

export function ExpedientesListadoHeader({ tipoLabel, exportacion, contador, total, filtrando, cargando, query, onQuery, onAnterior }: {
  tipoLabel: string; exportacion: boolean; contador: number; cargando: boolean;
  total: number; filtrando: boolean;
  query: string; onQuery: (value: string) => void; onAnterior: () => void;
}) {
  const rowRef = useRef<HTMLDivElement>(null);
  const titleRef = useRef<HTMLDivElement>(null);
  const dgaRef = useRef<HTMLDivElement>(null);
  const rastreosRef = useRef<HTMLDivElement>(null);
  const essentialRef = useRef<HTMLDivElement>(null);
  const moreRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const [layout, setLayout] = useState({ ocultarRastreos: false, ocultarDga: false, dosLineas: false });
  useEffect(() => {
    const medir = () => {
      if (!rowRef.current) return;
      const width = (e: HTMLElement | null) => e?.getBoundingClientRect().width ?? 0;
      const base = width(titleRef.current) + 180 + width(essentialRef.current) + width(moreRef.current) + 24;
      const next = compactacionListado(width(rowRef.current), base, width(dgaRef.current), width(rastreosRef.current));
      setLayout(prev => JSON.stringify(prev) === JSON.stringify(next) ? prev : next);
    };
    const observer = new ResizeObserver(medir);
    [rowRef.current, titleRef.current, essentialRef.current, moreRef.current, dgaRef.current, rastreosRef.current].forEach(e => { if (e) observer.observe(e); });
    medir();
    return () => observer.disconnect();
  }, [exportacion]);
  useEffect(() => {
    const enfocar = (event: KeyboardEvent) => {
      if (!esAtajoBusqueda(event, "listado") || !puedeEnfocarBusqueda(document, event.target)) return;
      event.preventDefault();
      inputRef.current?.focus();
    };
    window.addEventListener("keydown", enfocar);
    return () => window.removeEventListener("keydown", enfocar);
  }, []);

  const compact = "px-2 gap-1 [&_svg]:m-0 text-[13px] whitespace-nowrap";
  const hiddenTool = "absolute invisible pointer-events-none";
  return (
    <div ref={rowRef} data-testid="expedientes-header-preview" className={`expedientes-listado-header relative grid min-w-0 items-center gap-1.5 sm:flex ${layout.dosLineas ? "sm:flex-wrap" : "sm:flex-nowrap"}`}>
      <div ref={titleRef} className="w-[150px] min-w-[150px] shrink-0" title={`${tipoLabel} · ${contador} expedientes`}>
        <h1 className="font-display text-base font-bold leading-tight">Expedientes</h1>
        <p className="text-[11px] leading-4 text-muted-foreground">{tipoLabel}</p>
        <p aria-live="polite" className="text-[11px] leading-4 text-muted-foreground">{cargando ? "Cargando…" : filtrando ? `${contador} de ${total} expedientes` : `${contador} expedientes`}</p>
      </div>
      <div className="expedientes-listado-busqueda relative min-w-[180px] max-w-[320px] flex-1">
        <Search aria-hidden="true" className="pointer-events-none absolute left-2 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
        <Input ref={inputRef} aria-label="Buscar en expedientes" aria-keyshortcuts="/" placeholder="Buscar en expedientes…" value={query} onChange={e => onQuery(e.target.value)} className="h-8 min-w-0 pl-7 text-[13px] max-md:text-base" />
      </div>
      <div className={`expedientes-listado-acciones ml-auto flex shrink-0 items-center gap-1 ${layout.dosLineas ? "flex-wrap justify-end" : ""}`}>
        <div ref={dgaRef} inert={layout.ocultarDga} aria-hidden={layout.ocultarDga} className={layout.ocultarDga ? hiddenTool : "shrink-0"}>
          <HerramientasDgaVuceMenu compacto className={compact} />
        </div>
        <div ref={rastreosRef} inert={layout.ocultarRastreos} aria-hidden={layout.ocultarRastreos} className={layout.ocultarRastreos ? hiddenTool : "shrink-0"}>
          <RastreosEnvioMenu compacto className={compact} />
        </div>
        <div ref={essentialRef} className="flex shrink-0 items-center gap-1">
          <CierreLoteBoton className={compact} />
          <Button size="sm" className={compact} asChild>
            <Link to="/expedientes/$id" params={{ id: "nuevo" }} search={{ nuevo: "", solicitud: "", tipo: exportacion ? "exportacion" : "" }} title={exportacion ? "Nuevo Expediente de Exportación" : "Nuevo Expediente"}>
              <Plus className="size-4" />Nuevo Expediente
            </Link>
          </Button>
        </div>
        <div ref={moreRef} className="shrink-0">
          <DropdownMenu>
            <DropdownMenuTrigger asChild><Button variant="outline" size="sm" className={compact}>Más<ChevronDown className="size-3.5" /></Button></DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              {layout.ocultarDga && <DropdownMenuSub><DropdownMenuSubTrigger>DGA/VUCE</DropdownMenuSubTrigger><DropdownMenuSubContent className="w-64"><HerramientasDgaVuceItems /></DropdownMenuSubContent></DropdownMenuSub>}
              {layout.ocultarRastreos && <DropdownMenuSub><DropdownMenuSubTrigger>Rastreos</DropdownMenuSubTrigger><DropdownMenuSubContent><RastreosEnvioItems /></DropdownMenuSubContent></DropdownMenuSub>}
              {(layout.ocultarDga || layout.ocultarRastreos) && <DropdownMenuSeparator />}
              <DropdownMenuItem onSelect={onAnterior}>Volver al listado anterior</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>
    </div>
  );
}