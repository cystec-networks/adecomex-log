import { ChevronFirst, ChevronLast, ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { numerosPaginador } from "@/lib/expedientes-paginacion";

export function ExpedientesPaginador({ etiqueta, colSpan, pagina, totalPaginas, desde, hasta, total, onPagina }: {
  etiqueta: string;
  colSpan: number;
  pagina: number;
  totalPaginas: number;
  desde: number;
  hasta: number;
  total: number;
  onPagina: (pagina: number) => void;
}) {
  if (totalPaginas <= 1) return null;
  const botones = [
    { etiqueta: "Primera página", icono: ChevronFirst, destino: 1, deshabilitado: pagina === 1 },
    { etiqueta: "Página anterior", icono: ChevronLeft, destino: pagina - 1, deshabilitado: pagina === 1 },
  ];
  const finales = [
    { etiqueta: "Página siguiente", icono: ChevronRight, destino: pagina + 1, deshabilitado: pagina === totalPaginas },
    { etiqueta: "Última página", icono: ChevronLast, destino: totalPaginas, deshabilitado: pagina === totalPaginas },
  ];
  return <tr className="exp-fila-paginador bg-background" data-paginador-grupo={etiqueta}>
    <td colSpan={colSpan} className="p-0">
      <nav aria-label={`Paginación de ${etiqueta}`} className="sticky left-0 flex h-8 w-fit max-w-full items-center gap-1 border-t bg-background px-3 text-[12px]">
        <span className="mr-1 whitespace-nowrap tabular-nums text-muted-foreground">{desde}–{hasta} de {total}</span>
        {botones.map(({ etiqueta: aria, icono: Icono, destino, deshabilitado }) => <Button key={aria} type="button" variant="ghost" size="icon" className="size-6" aria-label={aria} title={aria} disabled={deshabilitado} onClick={() => onPagina(destino)}><Icono className="size-3.5" /></Button>)}
        {numerosPaginador(pagina, totalPaginas).map((numero, indice) => numero === "…"
          ? <span key={`puntos-${indice}`} className="px-0.5 text-muted-foreground" aria-hidden="true">…</span>
          : <Button key={numero} type="button" variant={numero === pagina ? "secondary" : "ghost"} size="icon" className="size-6 text-[12px]" aria-label={`Página ${numero}`} aria-current={numero === pagina ? "page" : undefined} onClick={() => onPagina(numero)}>{numero}</Button>)}
        {finales.map(({ etiqueta: aria, icono: Icono, destino, deshabilitado }) => <Button key={aria} type="button" variant="ghost" size="icon" className="size-6" aria-label={aria} title={aria} disabled={deshabilitado} onClick={() => onPagina(destino)}><Icono className="size-3.5" /></Button>)}
      </nav>
    </td>
  </tr>;
}
