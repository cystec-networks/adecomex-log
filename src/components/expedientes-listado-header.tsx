import { SearchInput } from "@/components/busqueda";
import { useEffect, useRef } from "react";
import { ExpedientesListadoAcciones } from "@/components/expedientes-listado-acciones";
import { esAtajoBusqueda, puedeEnfocarBusqueda } from "@/lib/busqueda-atajos";

export function ExpedientesListadoHeader({ tipoLabel, exportacion, contador, total, filtrando, cargando, query, onQuery, onAnterior }: {
  tipoLabel: string; exportacion: boolean; contador: number; cargando: boolean;
  total: number; filtrando: boolean;
  escritorioFijo?: boolean;
  query: string; onQuery: (value: string) => void; onAnterior: () => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    const enfocar = (event: KeyboardEvent) => {
      if (!esAtajoBusqueda(event, "listado") || !puedeEnfocarBusqueda(document, event.target)) return;
      event.preventDefault();
      inputRef.current?.focus();
    };
    window.addEventListener("keydown", enfocar);
    return () => window.removeEventListener("keydown", enfocar);
  }, []);

  const contadorVisible = cargando ? "…" : filtrando ? `${contador} de ${total}` : contador;
  return (
    <div data-marco-fila-titulo data-testid="expedientes-header-preview" className="expedientes-listado-header relative flex h-auto min-w-0 items-center gap-1.5 flex-wrap md:flex-nowrap">
      <div className="w-auto min-w-[150px] max-w-[220px] shrink-0 whitespace-nowrap" title={`${tipoLabel} · ${filtrando ? `${contador} de ${total}` : contador} expedientes`}>
        <h1 className="font-display text-base font-bold leading-8">Expedientes · <span aria-live="polite">{contadorVisible}</span></h1>
      </div>
      <div className="expedientes-listado-busqueda relative h-8 min-w-[180px] max-w-[320px] flex-1">
        <SearchInput ref={inputRef} aria-label="Buscar en expedientes" aria-keyshortcuts="/" placeholder="Buscar en expedientes…" value={query} onValueChange={onQuery} className="h-8 min-w-0" inputClassName="h-8 text-[13px] max-md:text-base" />
      </div>
      <div className="ml-auto shrink-0">
        <ExpedientesListadoAcciones exportacion={exportacion} onAnterior={onAnterior} />
      </div>
    </div>
  );
}
