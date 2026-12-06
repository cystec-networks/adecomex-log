import { useEffect, useState } from "react";
import { Columns3, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuCheckboxItem, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { COLUMNAS_EXPEDIENTES, COLUMNAS_INICIALES, COLUMNAS_OBLIGATORIAS, ETIQUETAS_COLUMNAS, normalizarColumnas, type ColumnaExpediente } from "@/lib/listado-expedientes-presentacion";

export function useColumnasExpedientes(usuarioId: string | undefined) {
  const [columnas, setColumnas] = useState<ColumnaExpediente[]>([...COLUMNAS_INICIALES]);
  const clave = usuarioId ? `adecomex:expedientes-columnas:v1:${usuarioId}` : null;
  useEffect(() => {
    try { setColumnas(normalizarColumnas(clave ? JSON.parse(localStorage.getItem(clave) ?? "null") : null)); }
    catch { setColumnas([...COLUMNAS_INICIALES]); }
  }, [clave]);
  const guardar = (valor: ColumnaExpediente[]) => {
    const siguientes = normalizarColumnas(valor);
    setColumnas(siguientes);
    try { if (clave) localStorage.setItem(clave, JSON.stringify(siguientes)); } catch { /* Session-only preference. */ }
  };
  return { columnas, guardar, restablecer: () => guardar([...COLUMNAS_INICIALES]) };
}

export function ExpedientesColumnas({ columnas, guardar, restablecer }: ReturnType<typeof useColumnasExpedientes>) {
  return <DropdownMenu>
    <DropdownMenuTrigger asChild><Button variant="outline" size="sm" className="h-8 gap-1 px-2 text-[13px]"><Columns3 className="size-3.5" />Columnas</Button></DropdownMenuTrigger>
    <DropdownMenuContent align="end">
      {COLUMNAS_EXPEDIENTES.map(c => <DropdownMenuCheckboxItem key={c} checked={columnas.includes(c)} disabled={COLUMNAS_OBLIGATORIAS.includes(c)} onSelect={e => e.preventDefault()} onCheckedChange={checked => guardar(checked ? [...columnas, c] : columnas.filter(x => x !== c))}>{ETIQUETAS_COLUMNAS[c]}</DropdownMenuCheckboxItem>)}
      <DropdownMenuSeparator />
      <DropdownMenuItem onSelect={restablecer}><RotateCcw className="size-4" />Restablecer columnas</DropdownMenuItem>
    </DropdownMenuContent>
  </DropdownMenu>;
}