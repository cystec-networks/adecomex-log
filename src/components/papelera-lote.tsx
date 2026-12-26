// Piezas comunes de la selección por lote de la Papelera de Reciclaje: casilla «Seleccionar todo»
// (solo lo visible), barra «N seleccionados · Restaurar · Eliminar definitivamente · Cancelar» y la
// confirmación con cantidad y suma. La barra vive arriba de la tabla, lejos del asistente flotante.
import { useEffect, useState } from "react";
import { RotateCcw, ShieldAlert, Trash2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { fmtRD } from "@/lib/facturas-ecf";
import { TEXTO_ELIMINAR, alternarSeleccionarTodo, estadoSeleccionarTodo, puedeConfirmarLote, type AccionLote } from "@/lib/papelera-lote";

export function CasillaSeleccionarTodo({ visibles, seleccion, onCambio }: { visibles: readonly string[]; seleccion: ReadonlySet<string>; onCambio: (s: Set<string>) => void }) {
  return (
    <Checkbox
      checked={estadoSeleccionarTodo(visibles, seleccion)}
      onCheckedChange={() => onCambio(alternarSeleccionarTodo(visibles, seleccion))}
      aria-label="Seleccionar todo lo visible"
      title="Seleccionar todo lo visible en esta pestaña"
    />
  );
}

export function BarraSeleccionLote({ cantidad, suma, ocupado, restaurarBloqueado, eliminarBloqueado, onRestaurar, onEliminar, onCancelar }: {
  cantidad: number; suma: number | null; ocupado?: boolean;
  /** Motivo por el que no se puede restaurar o eliminar la selección (se muestra como ayuda). */
  restaurarBloqueado?: string | null; eliminarBloqueado?: string | null;
  onRestaurar: () => void; onEliminar: () => void; onCancelar: () => void;
}) {
  if (!cantidad) return null;
  return (
    <div role="toolbar" aria-label="Acciones de la selección" data-testid="barra-lote-papelera"
      className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 rounded-md border border-primary/30 bg-primary/5 px-2 py-1 text-[12px]">
      <span className="font-medium whitespace-nowrap" aria-live="polite">
        {cantidad} {cantidad === 1 ? "seleccionado" : "seleccionados"}{suma !== null ? ` · ${fmtRD(suma)}` : ""}
      </span>
      <span className="text-muted-foreground" aria-hidden>·</span>
      <Button type="button" size="sm" variant="outline" className="h-7 px-2 text-[12px]" disabled={ocupado || !!restaurarBloqueado} title={restaurarBloqueado ?? undefined} onClick={onRestaurar}>
        <RotateCcw className="mr-1 h-3.5 w-3.5" aria-hidden />Restaurar
      </Button>
      <Button type="button" size="sm" variant="destructive" className="h-7 px-2 text-[12px]" disabled={ocupado || !!eliminarBloqueado} title={eliminarBloqueado ?? undefined} onClick={onEliminar}>
        <Trash2 className="mr-1 h-3.5 w-3.5" aria-hidden />Eliminar definitivamente
      </Button>
      <Button type="button" size="sm" variant="ghost" className="h-7 px-2 text-[12px]" disabled={ocupado} onClick={onCancelar}>
        <X className="mr-1 h-3.5 w-3.5" aria-hidden />Cancelar
      </Button>
    </div>
  );
}

export function ConfirmarLoteDialog({ accion, pestana, cantidad, suma, ejemplos, nota, ocupado, onConfirmar, onCerrar }: {
  accion: AccionLote | null; pestana: string; cantidad: number; suma: number | null;
  /** Primeros registros del lote, para reconocer qué se va a cambiar. */
  ejemplos: readonly string[]; nota?: string | null; ocupado: boolean; onConfirmar: (texto: string) => void; onCerrar: () => void;
}) {
  const [texto, setTexto] = useState("");
  useEffect(() => { if (!accion) setTexto(""); }, [accion]);
  const eliminar = accion === "eliminar";
  const listo = !!accion && puedeConfirmarLote(accion, cantidad, texto);
  const resto = cantidad - ejemplos.length;
  return (
    <Dialog open={!!accion} onOpenChange={(o) => { if (!o && !ocupado) onCerrar(); }}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle className={eliminar ? "flex items-center gap-2 text-destructive" : undefined}>
            {eliminar && <ShieldAlert className="h-5 w-5" aria-hidden />}
            {eliminar ? `Eliminar definitivamente ${cantidad} ${cantidad === 1 ? "registro" : "registros"}` : `Restaurar ${cantidad} ${cantidad === 1 ? "registro" : "registros"}`}
          </DialogTitle>
          <DialogDescription>
            {eliminar
              ? "Esta acción es irreversible: los registros se borran junto con sus datos asociados. Quedará una línea en Auditoría."
              : "Los registros volverán a su lista principal. Quedará una línea en Auditoría."}
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-1 rounded-md border bg-muted/30 p-2 text-[13px]" data-testid="resumen-lote-papelera">
          <div><span className="text-muted-foreground">Pestaña:</span> {pestana}</div>
          <div><span className="text-muted-foreground">Cantidad:</span> <strong>{cantidad}</strong></div>
          <div><span className="text-muted-foreground">Suma de montos:</span> <strong>{suma !== null ? fmtRD(suma) : "esta pestaña no tiene importes"}</strong></div>
          <div className="break-words text-[12px] text-muted-foreground">{ejemplos.join(" · ")}{resto > 0 ? ` · y ${resto} más` : ""}</div>
        </div>
        {nota && <p className="text-[12px] text-amber-700">{nota}</p>}
        {eliminar && (
          <div className="grid gap-1.5">
            <Label htmlFor="confirmar-lote-papelera">Escribe {TEXTO_ELIMINAR} para confirmar</Label>
            <Input id="confirmar-lote-papelera" value={texto} onChange={(e) => setTexto(e.target.value)} placeholder={TEXTO_ELIMINAR} autoComplete="off" />
          </div>
        )}
        <DialogFooter>
          <Button type="button" variant="outline" onClick={onCerrar} disabled={ocupado}>Cancelar</Button>
          <Button type="button" variant={eliminar ? "destructive" : "default"} onClick={() => { if (listo) onConfirmar(texto); }} disabled={!listo || ocupado}>
            {ocupado ? (eliminar ? "Eliminando…" : "Restaurando…") : eliminar ? "Eliminar definitivamente" : "Restaurar"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
