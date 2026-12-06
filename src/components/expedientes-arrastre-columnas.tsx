import { createContext, useContext, useState, type ReactNode } from "react";
import { DndContext, DragOverlay, KeyboardSensor, MouseSensor, closestCenter, useSensor, useSensors, type DragEndEvent, type DragOverEvent } from "@dnd-kit/core";
import { SortableContext, horizontalListSortingStrategy, sortableKeyboardCoordinates, useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { GripVertical } from "lucide-react";
import { COLUMNAS_MOVIBLES, ETIQUETAS_COLUMNAS, type ColumnaExpediente } from "@/lib/listado-expedientes-presentacion";

type DestinoArrastre = { id: ColumnaExpediente; lado: "izquierda" | "derecha" } | null;
const DestinoArrastreContext = createContext<DestinoArrastre>(null);

export function EncabezadosExpedientesOrdenables({ orden, onMover, activo: habilitado = true, children }: {
  orden: ColumnaExpediente[];
  onMover: (activo: string, destino: string) => void;
  activo?: boolean;
  children: ReactNode;
}) {
  const [activo, setActivo] = useState<ColumnaExpediente | null>(null);
  const [destino, setDestino] = useState<DestinoArrastre>(null);
  const movibles = orden.filter(columna => COLUMNAS_MOVIBLES.includes(columna));
  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );
  const limpiar = () => { setActivo(null); setDestino(null); };
  const alPasar = ({ active, over }: DragOverEvent) => {
    if (!over || active.id === over.id) { setDestino(null); return; }
    const desde = movibles.indexOf(active.id as ColumnaExpediente);
    const hasta = movibles.indexOf(over.id as ColumnaExpediente);
    if (desde < 0 || hasta < 0) { setDestino(null); return; }
    setDestino({ id: over.id as ColumnaExpediente, lado: desde < hasta ? "derecha" : "izquierda" });
  };
  const finalizar = ({ active, over }: DragEndEvent) => {
    if (over && active.id !== over.id) onMover(String(active.id), String(over.id));
    limpiar();
  };
  if (!habilitado) return children;
  return <DndContext
    sensors={sensors}
    collisionDetection={closestCenter}
    onDragStart={({ active }) => setActivo(active.id as ColumnaExpediente)}
    onDragOver={alPasar}
    onDragEnd={finalizar}
    onDragCancel={limpiar}
    accessibility={{ screenReaderInstructions: { draggable: "Pulsa espacio para tomar la columna, usa las flechas izquierda y derecha para moverla y espacio para soltarla. Escape cancela." } }}
  >
    <DestinoArrastreContext.Provider value={destino}>{children}</DestinoArrastreContext.Provider>
    <DragOverlay dropAnimation={null}>
      {activo ? <div className="rounded-md border bg-popover px-3 py-2 text-[12px] font-semibold text-popover-foreground shadow-lg">{ETIQUETAS_COLUMNAS[activo]}</div> : null}
    </DragOverlay>
  </DndContext>;
}

export function FilaEncabezadosExpedientesOrdenables({ orden, children }: { orden: ColumnaExpediente[]; children: ReactNode }) {
  const movibles = orden.filter(columna => COLUMNAS_MOVIBLES.includes(columna));
  return <SortableContext items={movibles} strategy={horizontalListSortingStrategy}>{children}</SortableContext>;
}

export function ThExpedienteOrdenable({ id, align = "center", className = "", children }: {
  id: ColumnaExpediente;
  align?: "left" | "right" | "center";
  className?: string;
  children: ReactNode;
}) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({ id });
  const destino = useContext(DestinoArrastreContext);
  const alinear = align === "right" ? "justify-end" : align === "center" ? "justify-center" : "justify-start";
  const alignClass = align === "right" ? "text-right" : align === "center" ? "text-center" : "text-left";
  const indicador = destino?.id === id ? destino.lado : null;
  return <th
    ref={setNodeRef}
    data-columna-id={id}
    style={{ transform: CSS.Translate.toString(transform), transition }}
    className={`group relative ${alignClass} ${className} ${isDragging ? "z-20 opacity-30" : ""}`}
  >
    {indicador ? <span aria-hidden="true" data-indicador-destino={indicador} className={`pointer-events-none absolute inset-y-0 z-40 w-0.5 bg-primary ${indicador === "izquierda" ? "left-0" : "right-0"}`} /> : null}
    <div className={`flex items-center gap-0.5 ${alinear}`}>
      <button
        type="button"
        ref={setActivatorNodeRef}
        {...attributes}
        {...listeners}
        aria-label={`Mover columna ${ETIQUETAS_COLUMNAS[id]}`}
        title={`Arrastra para mover ${ETIQUETAS_COLUMNAS[id]}`}
        className="grid h-5 w-4 shrink-0 cursor-grab touch-none place-items-center rounded text-muted-foreground opacity-0 transition-opacity hover:bg-muted hover:opacity-100 focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring group-hover:opacity-70 active:cursor-grabbing"
      >
        <GripVertical className="size-3" aria-hidden="true" />
      </button>
      {children}
    </div>
  </th>;
}
