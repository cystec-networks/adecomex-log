import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AlertTriangle, ArrowRight, Ban } from "lucide-react";
import { toast } from "@/lib/avisos";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { useMyRoles } from "@/lib/auth-hooks";
import { MOTIVO_MINIMO_CORREGIR_CLIENTE, leerDependenciasCliente, razonNoCorregirCliente } from "@/lib/corregir-cliente";

type ClienteFicha = { id: string; nombre: string; rnc: string | null; activo: boolean | null };
const conRnc = (c: { nombre: string; rnc?: string | null } | null | undefined) => (c ? `${c.nombre}${c.rnc ? ` · RNC ${c.rnc}` : ""}` : "Sin cliente");

/**
 * Corrige el cliente mal asignado de un Expediente guardado. No es un Endoso: reemplaza al cliente.
 * Dos pasos en el mismo cuadro (datos y confirmación); la base de datos vuelve a comprobarlo todo.
 */
export function CorregirClienteDialog({ expedienteId, numero, clienteActual, open, onOpenChange }: {
  expedienteId: string;
  numero: string;
  clienteActual: { id: string | null; nombre: string; rnc?: string | null } | null;
  open: boolean;
  onOpenChange: (abierto: boolean) => void;
}) {
  const qc = useQueryClient();
  const { data: roles } = useMyRoles();
  const [nuevoId, setNuevoId] = useState("");
  const [motivo, setMotivo] = useState("");
  const [paso, setPaso] = useState<"datos" | "confirmar">("datos");
  useEffect(() => { if (open) { setNuevoId(""); setMotivo(""); setPaso("datos"); } }, [open]);

  const { data: clientes, isError: errorClientes } = useQuery({
    queryKey: ["clientes-corregir"],
    enabled: open,
    queryFn: async () => {
      const { data, error } = await supabase.from("clientes").select("id,nombre,rnc,activo").order("nombre");
      if (error) throw error;
      return (data ?? []) as ClienteFicha[];
    },
  });
  const { data: dependencias, isLoading: cargandoDep, isError: errorDep } = useQuery({
    queryKey: ["corregir-cliente-dependencias", expedienteId],
    enabled: open,
    staleTime: 0,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("dependencias_corregir_cliente", { p_expediente_id: expedienteId });
      if (error) throw error;
      return leerDependenciasCliente(data);
    },
  });

  const opciones = useMemo(() => (clientes ?? []).filter((c) => c.activo !== false && c.id !== clienteActual?.id), [clientes, clienteActual?.id]);
  const nuevo = opciones.find((c) => c.id === nuevoId) ?? null;
  const razon = razonNoCorregirCliente({ roles, clienteActualId: clienteActual?.id ?? null, clienteNuevoId: nuevoId, motivo, dependencias: dependencias ?? null });
  const bloqueado = (dependencias?.bloqueos.length ?? 0) > 0;

  const corregir = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.rpc("corregir_cliente_expediente", { p_expediente_id: expedienteId, p_cliente_id: nuevoId, p_motivo: motivo.trim() });
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success(`Cliente del Expediente ${numero} corregido: ${nuevo?.nombre ?? ""}`);
      for (const clave of ["expediente", "auditoria", "consignatario-efectivo-factura", "corregir-cliente-dependencias"]) qc.invalidateQueries({ queryKey: [clave, expedienteId] });
      qc.invalidateQueries({ queryKey: ["expedientes"] });
      onOpenChange(false);
    },
    onError: (e: Error) => { toast.error(e.message || "No se pudo corregir el cliente"); setPaso("datos"); },
  });

  return (
    <Dialog open={open} onOpenChange={(o) => { if (!corregir.isPending) onOpenChange(o); }}>
      <DialogContent className="max-w-lg" data-corregir-cliente={paso}>
        <DialogHeader>
          <DialogTitle>{paso === "datos" ? `Corregir cliente del Expediente ${numero}` : "¿Corregir el cliente?"}</DialogTitle>
          <DialogDescription>
            {paso === "datos"
              ? "Para un cliente mal asignado. No es un endoso: reemplaza al cliente del Expediente y queda en Auditoría."
              : "Revisa el cambio antes de aplicarlo. Solo cambia el cliente; lo ya generado o enviado no se modifica."}
          </DialogDescription>
        </DialogHeader>

        {paso === "datos" ? (
          <div className="grid gap-3 text-[13px]">
            <div className="grid gap-1">
              <span className="text-[11px] uppercase tracking-wide text-muted-foreground">Cliente actual</span>
              <span className="font-medium" data-cliente-actual title={conRnc(clienteActual)}>{conRnc(clienteActual)}</span>
            </div>
            {cargandoDep && <p className="text-muted-foreground">Comprobando vínculos del Expediente…</p>}
            {(errorDep || (!cargandoDep && dependencias === null)) && <p className="text-destructive">No se pudieron comprobar los vínculos del Expediente. Cierra y vuelve a intentarlo.</p>}
            {bloqueado && (
              <div className="rounded-md border border-destructive/40 bg-destructive/5 p-2" data-corregir-bloqueos>
                <p className="mb-1 flex items-center gap-1.5 font-medium text-destructive"><Ban className="h-3.5 w-3.5 shrink-0" />No se puede corregir el cliente</p>
                <ul className="list-disc space-y-0.5 pl-5 text-destructive">{dependencias?.bloqueos.map((b) => <li key={b.clave}>{b.texto}</li>)}</ul>
              </div>
            )}
            {!!dependencias?.avisos.length && (
              <ul className="space-y-0.5 text-[12px] text-warning-text" data-corregir-avisos>
                {dependencias.avisos.map((a) => <li key={a.clave} className="flex gap-1.5"><AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />{a.texto}</li>)}
              </ul>
            )}
            {!bloqueado && (
              <>
                <div className="grid min-w-0 gap-1.5">
                  <Label htmlFor="corregir-cliente-nuevo">Cliente correcto</Label>
                  <Select value={nuevoId || undefined} onValueChange={setNuevoId}>
                    <SelectTrigger id="corregir-cliente-nuevo" className="min-w-0 [&>span]:truncate" title={nuevo ? conRnc(nuevo) : undefined}><SelectValue placeholder="Selecciona el cliente correcto" /></SelectTrigger>
                    <SelectContent>
                      {opciones.map((c) => <SelectItem key={c.id} value={c.id}>{conRnc(c)}</SelectItem>)}
                    </SelectContent>
                  </Select>
                  {errorClientes && <p className="text-[12px] text-destructive">No se pudo leer la lista de clientes.</p>}
                </div>
                <div className="grid gap-1.5">
                  <Label htmlFor="corregir-cliente-motivo">Motivo (obligatorio)</Label>
                  <Textarea id="corregir-cliente-motivo" rows={2} value={motivo} onChange={(e) => setMotivo(e.target.value)} placeholder="Ej.: Consignatario del BL 261206940238" />
                  <p className="text-[11px] text-muted-foreground">Mínimo {MOTIVO_MINIMO_CORREGIR_CLIENTE} caracteres. Queda escrito en Auditoría.</p>
                </div>
              </>
            )}
          </div>
        ) : (
          <div className="grid gap-3 text-[13px]" data-corregir-confirmacion>
            <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2">
              <div className="min-w-0 rounded-md border p-2">
                <p className="text-[11px] uppercase tracking-wide text-muted-foreground">Cliente anterior</p>
                <p className="break-words font-medium" data-confirmar-anterior>{clienteActual?.nombre ?? "Sin cliente"}</p>
                {clienteActual?.rnc && <p className="text-[12px] text-muted-foreground">RNC {clienteActual.rnc}</p>}
              </div>
              <ArrowRight className="h-4 w-4 text-muted-foreground" aria-hidden />
              <div className="min-w-0 rounded-md border border-primary/40 bg-primary/5 p-2">
                <p className="text-[11px] uppercase tracking-wide text-muted-foreground">Cliente nuevo</p>
                <p className="break-words font-medium" data-confirmar-nuevo>{nuevo?.nombre}</p>
                {nuevo?.rnc && <p className="text-[12px] text-muted-foreground">RNC {nuevo.rnc}</p>}
              </div>
            </div>
            <p><span className="text-muted-foreground">Motivo: </span><span data-confirmar-motivo>{motivo.trim()}</span></p>
            {!!dependencias?.avisos.length && (
              <ul className="space-y-0.5 text-[12px] text-warning-text">
                {dependencias.avisos.map((a) => <li key={a.clave} className="flex gap-1.5"><AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />{a.texto}</li>)}
              </ul>
            )}
          </div>
        )}

        <DialogFooter>
          {paso === "datos" ? (
            <>
              <Button variant="outline" onClick={() => onOpenChange(false)}>{bloqueado ? "Cerrar" : "Cancelar"}</Button>
              {!bloqueado && <Button disabled={!!razon} title={razon ?? undefined} onClick={() => setPaso("confirmar")}>Continuar</Button>}
            </>
          ) : (
            <>
              <Button variant="outline" disabled={corregir.isPending} onClick={() => setPaso("datos")}>Volver</Button>
              <Button disabled={corregir.isPending || !!razon} onClick={() => corregir.mutate()}>{corregir.isPending ? "Corrigiendo…" : "Corregir cliente"}</Button>
            </>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
