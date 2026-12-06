import { useEffect, useState } from "react";
import { Columns3, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuCheckboxItem, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { COLOREAR_FILAS_INICIAL, COLUMNAS_EXPEDIENTES, COLUMNAS_INICIALES, COLUMNAS_OBLIGATORIAS, DENSIDAD_INICIAL, ETIQUETAS_COLUMNAS, normalizarColorearFilas, normalizarColumnas, normalizarDensidad, type ColumnaExpediente, type DensidadExpedientes } from "@/lib/listado-expedientes-presentacion";

export function useColumnasExpedientes(usuarioId: string | undefined) {
  const [columnas, setColumnas] = useState<ColumnaExpediente[]>([...COLUMNAS_INICIALES]);
  const [densidad, setDensidad] = useState<DensidadExpedientes>(DENSIDAD_INICIAL);
  const [colorearFilas, setColorearFilas] = useState(COLOREAR_FILAS_INICIAL);
  const clave = usuarioId ? `adecomex:expedientes-columnas:v1:${usuarioId}` : null;
  const claveApariencia = usuarioId ? `adecomex:expedientes-apariencia:v1:${usuarioId}` : null;

  useEffect(() => {
    try { setColumnas(normalizarColumnas(clave ? JSON.parse(localStorage.getItem(clave) ?? "null") : null)); }
    catch { setColumnas([...COLUMNAS_INICIALES]); }
  }, [clave]);
  useEffect(() => {
    try {
      const guardado = claveApariencia ? JSON.parse(localStorage.getItem(claveApariencia) ?? "null") : null;
      setDensidad(normalizarDensidad(guardado?.densidad));
      setColorearFilas(normalizarColorearFilas(guardado?.colorearFilas));
    } catch {
      setDensidad(DENSIDAD_INICIAL);
      setColorearFilas(COLOREAR_FILAS_INICIAL);
    }
  }, [claveApariencia]);

  const guardar = (valor: ColumnaExpediente[]) => {
    const siguientes = normalizarColumnas(valor);
    setColumnas(siguientes);
    try { if (clave) localStorage.setItem(clave, JSON.stringify(siguientes)); } catch { /* Session-only preference. */ }
  };
  const guardarApariencia = (siguienteDensidad: DensidadExpedientes, siguienteColoreado: boolean) => {
    setDensidad(siguienteDensidad);
    setColorearFilas(siguienteColoreado);
    try { if (claveApariencia) localStorage.setItem(claveApariencia, JSON.stringify({ densidad: siguienteDensidad, colorearFilas: siguienteColoreado })); } catch { /* Session-only preference. */ }
  };
  const guardarDensidad = (valor: DensidadExpedientes) => guardarApariencia(valor, colorearFilas);
  const guardarColorearFilas = (valor: boolean) => guardarApariencia(densidad, valor);
  const restablecer = () => {
    guardar([...COLUMNAS_INICIALES]);
    guardarApariencia(DENSIDAD_INICIAL, COLOREAR_FILAS_INICIAL);
  };
  return { columnas, guardar, densidad, guardarDensidad, colorearFilas, guardarColorearFilas, restablecer };
}

export function ExpedientesColumnas({ columnas, guardar, densidad, guardarDensidad, colorearFilas, guardarColorearFilas, restablecer }: ReturnType<typeof useColumnasExpedientes>) {
  return <DropdownMenu>
    <DropdownMenuTrigger asChild><Button variant="outline" size="sm" className="h-8 gap-1 px-2 text-[13px]"><Columns3 className="size-3.5" />Columnas</Button></DropdownMenuTrigger>
    <DropdownMenuContent align="end" className="w-60">
      <DropdownMenuLabel>Columnas visibles</DropdownMenuLabel>
      {COLUMNAS_EXPEDIENTES.map(c => <DropdownMenuCheckboxItem key={c} checked={columnas.includes(c)} disabled={COLUMNAS_OBLIGATORIAS.includes(c)} onSelect={e => e.preventDefault()} onCheckedChange={checked => guardar(checked ? [...columnas, c] : columnas.filter(x => x !== c))}>{ETIQUETAS_COLUMNAS[c]}</DropdownMenuCheckboxItem>)}
      <DropdownMenuSeparator />
      <DropdownMenuLabel>Densidad</DropdownMenuLabel>
      <DropdownMenuCheckboxItem checked={densidad === "compacta"} onSelect={e => e.preventDefault()} onCheckedChange={() => guardarDensidad("compacta")}>Compacta · 32 px</DropdownMenuCheckboxItem>
      <DropdownMenuCheckboxItem checked={densidad === "comoda"} onSelect={e => e.preventDefault()} onCheckedChange={() => guardarDensidad("comoda")}>Cómoda · 40 px</DropdownMenuCheckboxItem>
      <DropdownMenuSeparator />
      <DropdownMenuCheckboxItem checked={colorearFilas} onSelect={e => e.preventDefault()} onCheckedChange={guardarColorearFilas}>Colorear filas por estado</DropdownMenuCheckboxItem>
      <DropdownMenuSeparator />
      <DropdownMenuItem onSelect={() => guardar([...COLUMNAS_INICIALES])}><RotateCcw className="size-4" />Restablecer columnas</DropdownMenuItem>
      <DropdownMenuItem onSelect={restablecer}><RotateCcw className="size-4" />Restablecer vista</DropdownMenuItem>
    </DropdownMenuContent>
  </DropdownMenu>;
}
