import { useCallback, useEffect, useRef, useState } from "react";
import { DndContext, KeyboardSensor, MouseSensor, closestCenter, useSensor, useSensors, type DragEndEvent } from "@dnd-kit/core";
import { SortableContext, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { Cloud, CloudOff, Columns3, GripVertical, LoaderCircle, Pin, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuCheckboxItem, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { supabase } from "@/integrations/supabase/client";
import { elegirPreferenciaSincronizada, guardarPreferenciaCuenta, leerPreferenciaCuenta, type EstadoSincronizacionPreferencia } from "@/lib/preferencias-cuenta";
import { COLUMNAS_MOVIBLES, COLUMNAS_OBLIGATORIAS, COLUMNAS_INICIALES, DENSIDAD_INICIAL, COLOREAR_FILAS_INICIAL, ETIQUETAS_COLUMNAS, ORDEN_COLUMNAS_INICIAL, columnasVisiblesEnOrden, moverColumnaEnOrden, normalizarPreferenciasListado, type ColumnaExpediente, type DensidadExpedientes, type PreferenciasListadoExpedientes } from "@/lib/listado-expedientes-presentacion";
import type { FilasPorPaginaExpedientes } from "@/lib/expedientes-paginacion";

const CLAVE_CUENTA = "expedientes-listado-preferencias-v2";
const claveLocal = (usuarioId: string) => `adecomex:expedientes-listado:v2:${usuarioId}`;
const claveColumnasAnterior = (usuarioId: string) => `adecomex:expedientes-columnas:v1:${usuarioId}`;
const claveAparienciaAnterior = (usuarioId: string) => `adecomex:expedientes-apariencia:v1:${usuarioId}`;

function leerJson(clave: string): unknown {
  try { return JSON.parse(localStorage.getItem(clave) ?? "null"); } catch { return null; }
}

function leerPreferenciasLocales(usuarioId: string): PreferenciasListadoExpedientes {
  const colapsadosAnteriores = leerJson("expedientes-grupos-colapsados");
  const actual = leerJson(claveLocal(usuarioId));
  if (actual && typeof actual === "object") {
    const registro = actual as Record<string, unknown>;
    return normalizarPreferenciasListado({ ...registro, colapsados: registro.colapsados ?? colapsadosAnteriores });
  }
  const columnasAnteriores = leerJson(claveColumnasAnterior(usuarioId));
  const aparienciaAnterior = leerJson(claveAparienciaAnterior(usuarioId));
  const apariencia = aparienciaAnterior && typeof aparienciaAnterior === "object" ? aparienciaAnterior as Record<string, unknown> : {};
  return normalizarPreferenciasListado({
    orden: ORDEN_COLUMNAS_INICIAL,
    visibles: columnasAnteriores,
    densidad: apariencia.densidad,
    colorearFilas: apariencia.colorearFilas,
    colapsados: colapsadosAnteriores,
  });
}

export function useColumnasExpedientes(usuarioId: string | undefined) {
  const [preferencias, setPreferencias] = useState<PreferenciasListadoExpedientes>(() => normalizarPreferenciasListado(null));
  const [sincronizacion, setSincronizacion] = useState<EstadoSincronizacionPreferencia>("local");
  const preferenciasRef = useRef(preferencias);
  const revision = useRef(0);
  const montado = useRef(true);
  const colaGuardado = useRef<Promise<void>>(Promise.resolve());

  useEffect(() => { montado.current = true; return () => { montado.current = false; }; }, []);

  const instalar = useCallback((siguiente: PreferenciasListadoExpedientes) => {
    preferenciasRef.current = siguiente;
    if (montado.current) setPreferencias(siguiente);
  }, []);

  const guardarLocal = useCallback((siguiente: PreferenciasListadoExpedientes) => {
    if (!usuarioId) return;
    try {
      localStorage.setItem(claveLocal(usuarioId), JSON.stringify(siguiente));
      localStorage.setItem(claveColumnasAnterior(usuarioId), JSON.stringify(siguiente.visibles));
      localStorage.setItem(claveAparienciaAnterior(usuarioId), JSON.stringify({ densidad: siguiente.densidad, colorearFilas: siguiente.colorearFilas }));
      localStorage.setItem("expedientes-grupos-colapsados", JSON.stringify(siguiente.colapsados));
    } catch { /* La cuenta sigue siendo el respaldo principal. */ }
  }, [usuarioId]);

  const programarGuardado = useCallback((siguiente: PreferenciasListadoExpedientes) => {
    if (!usuarioId) { if (montado.current) setSincronizacion("local"); return; }
    if (montado.current) setSincronizacion("cargando");
    colaGuardado.current = colaGuardado.current.then(async () => {
      try {
        await guardarPreferenciaCuenta(supabase, usuarioId, CLAVE_CUENTA, siguiente);
        if (montado.current && preferenciasRef.current.actualizadoEn === siguiente.actualizadoEn) setSincronizacion("cuenta");
      } catch {
        if (montado.current && preferenciasRef.current.actualizadoEn === siguiente.actualizadoEn) setSincronizacion("local");
      }
    });
  }, [usuarioId]);

  useEffect(() => {
    revision.current += 1;
    const revisionInicial = revision.current;
    let activo = true;
    if (!usuarioId) {
      instalar(normalizarPreferenciasListado(null));
      setSincronizacion("local");
      return () => { activo = false; };
    }
    const local = leerPreferenciasLocales(usuarioId);
    instalar(local);
    setSincronizacion("cargando");
    void leerPreferenciaCuenta(supabase, usuarioId, CLAVE_CUENTA).then(remota => {
      if (!activo || revision.current !== revisionInicial) return;
      const eleccion = elegirPreferenciaSincronizada(local, remota, normalizarPreferenciasListado);
      let siguiente = eleccion.valor;
      if (eleccion.subir && !siguiente.actualizadoEn) siguiente = { ...siguiente, actualizadoEn: new Date().toISOString() };
      instalar(siguiente);
      guardarLocal(siguiente);
      if (eleccion.subir) programarGuardado(siguiente);
      else setSincronizacion("cuenta");
    }).catch(() => {
      if (activo && revision.current === revisionInicial) setSincronizacion("local");
    });
    return () => { activo = false; };
  }, [guardarLocal, instalar, programarGuardado, usuarioId]);

  const actualizar = useCallback((cambio: Partial<PreferenciasListadoExpedientes>) => {
    revision.current += 1;
    const siguiente = normalizarPreferenciasListado({ ...preferenciasRef.current, ...cambio, actualizadoEn: new Date().toISOString() });
    instalar(siguiente);
    guardarLocal(siguiente);
    programarGuardado(siguiente);
  }, [guardarLocal, instalar, programarGuardado]);

  const guardar = useCallback((visibles: ColumnaExpediente[]) => actualizar({ visibles }), [actualizar]);
  const mover = useCallback((activo: string, destino: string) => actualizar({ orden: moverColumnaEnOrden(preferenciasRef.current.orden, activo, destino) }), [actualizar]);
  const guardarDensidad = useCallback((densidad: DensidadExpedientes) => actualizar({ densidad }), [actualizar]);
  const guardarColorearFilas = useCallback((colorearFilas: boolean) => actualizar({ colorearFilas }), [actualizar]);
  const guardarFilasPorPagina = useCallback((filasPorPagina: FilasPorPaginaExpedientes) => actualizar({ filasPorPagina }), [actualizar]);
  const guardarModoEnfoque = useCallback((modoEnfoque: boolean) => actualizar({ modoEnfoque }), [actualizar]);
  const guardarColapsados = useCallback((colapsados: Record<string, boolean>) => actualizar({ colapsados }), [actualizar]);
  const restablecerColumnas = useCallback(() => actualizar({ orden: [...ORDEN_COLUMNAS_INICIAL], visibles: [...COLUMNAS_INICIALES] }), [actualizar]);
  const restablecer = useCallback(() => actualizar({ orden: [...ORDEN_COLUMNAS_INICIAL], visibles: [...COLUMNAS_INICIALES], densidad: DENSIDAD_INICIAL, colorearFilas: COLOREAR_FILAS_INICIAL }), [actualizar]);

  return {
    columnas: columnasVisiblesEnOrden(preferencias.orden, preferencias.visibles),
    orden: preferencias.orden,
    guardar,
    mover,
    densidad: preferencias.densidad,
    guardarDensidad,
    colorearFilas: preferencias.colorearFilas,
    guardarColorearFilas,
    filasPorPagina: preferencias.filasPorPagina,
    guardarFilasPorPagina,
    colapsados: preferencias.colapsados,
    guardarColapsados,
    modoEnfoque: preferencias.modoEnfoque,
    guardarModoEnfoque,
    restablecerColumnas,
    restablecer,
    sincronizacion,
  };
}

function FilaColumnaOrdenable({ columna, columnas, guardar, ordenable }: {
  columna: ColumnaExpediente;
  columnas: ColumnaExpediente[];
  guardar: (columnas: ColumnaExpediente[]) => void;
  ordenable: boolean;
}) {
  const fija = !COLUMNAS_MOVIBLES.includes(columna);
  const obligatoria = COLUMNAS_OBLIGATORIAS.includes(columna);
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging, isOver } = useSortable({ id: columna, disabled: !ordenable || fija });
  return <div
    ref={setNodeRef}
    data-columna-menu-id={columna}
    style={{ transform: CSS.Translate.toString(transform), transition }}
    className={`group relative flex items-center rounded-sm ${isDragging ? "z-20 opacity-30" : ""} ${isOver && !fija ? "bg-accent/50" : ""}`}
  >
    {ordenable ? <button
      type="button"
      ref={setActivatorNodeRef}
      {...attributes}
      {...listeners}
      disabled={fija}
      aria-label={fija ? `${ETIQUETAS_COLUMNAS[columna]} tiene posición fija` : `Mover columna ${ETIQUETAS_COLUMNAS[columna]}`}
      title={fija ? (columna === "numero" ? "Expediente siempre es primera" : columna === "cliente" ? "Cliente siempre va junto al Expediente" : "Acciones siempre es última") : `Arrastra para mover ${ETIQUETAS_COLUMNAS[columna]}`}
      className="grid h-7 w-6 shrink-0 cursor-grab touch-none place-items-center rounded text-muted-foreground hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-default active:cursor-grabbing"
    >
      {fija ? <Pin className="size-3 opacity-50" aria-hidden="true" /> : <GripVertical className="size-3.5 opacity-50 group-hover:opacity-100" aria-hidden="true" />}
    </button> : <span className="w-6 shrink-0" />}
    <DropdownMenuCheckboxItem
      checked={columnas.includes(columna)}
      disabled={obligatoria}
      onSelect={evento => evento.preventDefault()}
      onCheckedChange={checked => guardar(checked === true ? [...columnas, columna] : columnas.filter(x => x !== columna))}
      className="min-w-0 flex-1"
    >
      <span className="truncate">{ETIQUETAS_COLUMNAS[columna]}</span>
    </DropdownMenuCheckboxItem>
  </div>;
}

export function ExpedientesColumnas({ columnas, orden, guardar, mover, densidad, guardarDensidad, colorearFilas, guardarColorearFilas, restablecerColumnas, restablecer, sincronizacion, ordenable }: ReturnType<typeof useColumnasExpedientes> & { ordenable: boolean }) {
  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );
  const finalizar = ({ active, over }: DragEndEvent) => {
    if (over && active.id !== over.id) mover(String(active.id), String(over.id));
  };
  return <DropdownMenu>
    <DropdownMenuTrigger asChild><Button variant="outline" size="sm" className="h-8 gap-1 px-2 text-xs"><Columns3 className="size-3.5" />Columnas</Button></DropdownMenuTrigger>
    <DropdownMenuContent align="end" className="w-72">
      <DropdownMenuLabel>Orden y columnas visibles</DropdownMenuLabel>
      <DndContext
        sensors={sensors}
        collisionDetection={closestCenter}
        onDragEnd={finalizar}
        accessibility={{ screenReaderInstructions: { draggable: "Pulsa espacio para tomar la columna, usa las flechas arriba y abajo para moverla y espacio para soltarla. Escape cancela." } }}
      >
        <SortableContext items={orden} strategy={verticalListSortingStrategy}>
          {orden.map(columna => <FilaColumnaOrdenable key={columna} columna={columna} columnas={columnas} guardar={guardar} ordenable={ordenable} />)}
        </SortableContext>
      </DndContext>
      <div className="flex items-center gap-1.5 px-2 py-1 text-[11px] text-muted-foreground">
        {sincronizacion === "cargando" ? <LoaderCircle className="size-3 animate-spin" /> : sincronizacion === "cuenta" ? <Cloud className="size-3" /> : <CloudOff className="size-3" />}
        <span>{sincronizacion === "cargando" ? "Sincronizando con tu cuenta…" : sincronizacion === "cuenta" ? "Guardado en tu cuenta y en este equipo" : "Respaldo local; se sincronizará al recuperar conexión"}</span>
      </div>
      <DropdownMenuSeparator />
      <DropdownMenuLabel>Densidad</DropdownMenuLabel>
      <DropdownMenuCheckboxItem checked={densidad === "compacta"} onSelect={evento => evento.preventDefault()} onCheckedChange={() => guardarDensidad("compacta")}>Compacta · 32 px</DropdownMenuCheckboxItem>
      <DropdownMenuCheckboxItem checked={densidad === "comoda"} onSelect={evento => evento.preventDefault()} onCheckedChange={() => guardarDensidad("comoda")}>Cómoda · 40 px</DropdownMenuCheckboxItem>
      <DropdownMenuSeparator />
      <DropdownMenuCheckboxItem checked={colorearFilas} onSelect={evento => evento.preventDefault()} onCheckedChange={guardarColorearFilas}>Colorear filas por estado</DropdownMenuCheckboxItem>
      <DropdownMenuSeparator />
      <DropdownMenuItem onSelect={restablecerColumnas}><RotateCcw className="size-4" />Restablecer columnas</DropdownMenuItem>
      <DropdownMenuItem onSelect={restablecer}><RotateCcw className="size-4" />Restablecer vista</DropdownMenuItem>
    </DropdownMenuContent>
  </DropdownMenu>;
}
