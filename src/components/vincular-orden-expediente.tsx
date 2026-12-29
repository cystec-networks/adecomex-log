import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AlertTriangle, Link2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { DropdownMenuItem } from "@/components/ui/dropdown-menu";
import { toast } from "@/lib/avisos";
import { fmtLocalDate } from "@/lib/dates";
import { estadoLabel } from "@/lib/estados-expediente";
import { ordenEstadoLabel } from "@/lib/estados-orden";
import { causaGuardadoExpediente, GUARDADO_SIN_CAUSA } from "@/lib/expediente-duplicados";
import { decidirNumeroDeOrden, puedeVincularOrdenExistente, type OrdenPorNumero } from "@/lib/expediente-numero-orden";

export type ExpedienteVinculoOrden = {
  id: string;
  numero: string;
  estado: string | null;
  cliente_id: string | null;
  suplidor: string | null;
  created_at: string | null;
  orden_id: string | null;
  clientes?: { nombre: string | null } | null;
};

export type OrdenVinculable = OrdenPorNumero & {
  created_at: string | null;
  cot_suplidor: string | null;
  clientes?: { nombre: string | null } | null;
};

/** Busca la única Orden candidata; si ya tiene otro Expediente, no ofrece la acción. */
export function useOrdenVinculableExpediente(
  expediente: ExpedienteVinculoOrden | null | undefined,
  roles: readonly string[] | null | undefined,
) {
  return useQuery({
    queryKey: ["orden-vinculable-expediente", expediente?.id ?? "", expediente?.numero ?? ""],
    enabled: puedeVincularOrdenExistente(roles, expediente),
    queryFn: async (): Promise<OrdenVinculable | null> => {
      if (!expediente) return null;
      // lectura-acotada: una Orden por número y, como mucho, otro Expediente vinculado.
      const { data: orden, error } = await supabase
        .from("ordenes")
        .select("id,numero,estado,cliente_id,created_at,cot_suplidor,clientes(nombre)")
        .eq("numero", expediente.numero)
        .is("eliminado_en", null)
        .limit(1)
        .maybeSingle();
      if (error) throw error;
      if (!orden) return null;
      const { data: vinculado, error: errorVinculado } = await supabase
        .from("expedientes")
        .select("id")
        .eq("orden_id", orden.id)
        .neq("id", expediente.id)
        .limit(1)
        .maybeSingle();
      if (errorVinculado) throw errorVinculado;
      if (vinculado) return null;
      return { ...orden, numero: orden.numero ?? expediente.numero } as OrdenVinculable;
    },
  });
}

export function VincularOrdenExpedienteMenuItem({ orden, onAbrir }: {
  orden: OrdenVinculable | null | undefined;
  onAbrir: () => void;
}) {
  if (!orden) return null;
  return <DropdownMenuItem onSelect={onAbrir}><Link2 className="h-4 w-4" />Vincular a Orden</DropdownMenuItem>;
}

function DatosRegistro({ titulo, cliente, suplidor, estado, fecha }: {
  titulo: string;
  cliente: string | null | undefined;
  suplidor: string | null | undefined;
  estado: string;
  fecha: string | null;
}) {
  return <section className="min-w-0 rounded-lg border p-3" aria-label={titulo}>
    <h3 className="mb-3 text-sm font-semibold">{titulo}</h3>
    <dl className="space-y-2 text-[13px]">
      <div className="min-w-0"><dt className="text-[11px] uppercase tracking-wide text-muted-foreground">Cliente</dt><dd className="break-words font-medium">{cliente || "—"}</dd></div>
      <div className="min-w-0"><dt className="text-[11px] uppercase tracking-wide text-muted-foreground">Suplidor</dt><dd className="break-words">{suplidor || "—"}</dd></div>
      <div className="min-w-0"><dt className="text-[11px] uppercase tracking-wide text-muted-foreground">Estado</dt><dd>{estado || "—"}</dd></div>
      <div className="min-w-0"><dt className="text-[11px] uppercase tracking-wide text-muted-foreground">Fecha de creación</dt><dd>{fmtLocalDate(fecha)}</dd></div>
    </dl>
  </section>;
}

/** Vincula dos registros existentes sin pasar por el guardado general del Expediente. */
export function VincularOrdenExpedienteDialog({ expediente, orden, open, onOpenChange }: {
  expediente: ExpedienteVinculoOrden;
  orden: OrdenVinculable | null;
  open: boolean;
  onOpenChange: (abierto: boolean) => void;
}) {
  const qc = useQueryClient();
  const decision = orden ? decidirNumeroDeOrden(orden, null, expediente) : null;
  const avisoCliente = decision?.tipo === "vincular" ? decision.avisoCliente : null;
  const vincular = useMutation({
    mutationFn: async () => {
      if (!orden) throw new Error("No hay una Orden disponible para vincular.");
      // Relee la candidata para no vincular una Orden que cambió mientras el cuadro estaba abierto.
      const { data: ordenActual, error: errorOrden } = await supabase
        .from("ordenes")
        .select("id,numero")
        .eq("id", orden.id)
        .eq("numero", expediente.numero)
        .maybeSingle();
      if (errorOrden) throw errorOrden;
      if (!ordenActual) throw new Error("La Orden cambió de número o ya no está disponible. Cierra este cuadro y vuelve a intentarlo.");
      const { data: otro, error: errorOtro } = await supabase
        .from("expedientes")
        .select("id,numero")
        .eq("orden_id", orden.id)
        .neq("id", expediente.id)
        .limit(1)
        .maybeSingle();
      if (errorOtro) throw errorOtro;
      if (otro) throw new Error(`La Orden ${orden.numero} ya tiene vinculado el Expediente ${otro.numero}.`);
      // Solo orden_id: el número, estado, productos, permisos y datos facturados no se tocan.
      const { data: actualizado, error } = await supabase
        .from("expedientes")
        .update({ orden_id: orden.id })
        .eq("id", expediente.id)
        .is("orden_id", null)
        .select("id")
        .maybeSingle();
      if (error) throw error;
      if (!actualizado) throw new Error("El Expediente ya fue vinculado o cambió. Recarga la pantalla antes de intentarlo.");
    },
    onSuccess: () => {
      if (!orden) return;
      toast.success(`Expediente ${expediente.numero} vinculado a la Orden ${orden.numero}`);
      for (const clave of ["expediente", "expedientes", "expedientes-hist", "ordenes", "orden-vinculable-expediente"]) {
        qc.invalidateQueries({ queryKey: [clave] });
      }
      qc.invalidateQueries({ queryKey: ["orden", orden.id] });
      qc.invalidateQueries({ queryKey: ["expediente-de-orden", orden.id] });
      onOpenChange(false);
    },
    onError: (error) => {
      const causa = causaGuardadoExpediente(error);
      toast.error(causa === GUARDADO_SIN_CAUSA ? "No se pudo vincular la Orden. Intenta de nuevo." : causa, { critico: true });
    },
  });

  return <Dialog open={open && !!orden} onOpenChange={(abierto) => { if (!vincular.isPending) onOpenChange(abierto); }}>
    <DialogContent className="max-w-3xl" data-vincular-orden-existente>
      <DialogHeader>
        <DialogTitle>Vincular Expediente y Orden</DialogTitle>
        <DialogDescription>
          Revisa los dos registros. Solo se creará el vínculo: no se copian productos ni permisos, no cambia el estado de la Orden y queda una línea en Auditoría. El Expediente conserva su número, estado y datos facturados.
        </DialogDescription>
      </DialogHeader>
      {orden && <div className="grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-2" data-vincular-orden-comparacion>
        <DatosRegistro
          titulo={`Expediente ${expediente.numero}`}
          cliente={expediente.clientes?.nombre}
          suplidor={expediente.suplidor}
          estado={estadoLabel(expediente.estado)}
          fecha={expediente.created_at}
        />
        <DatosRegistro
          titulo={`Orden ${orden.numero}`}
          cliente={orden.clientes?.nombre}
          suplidor={orden.cot_suplidor}
          estado={ordenEstadoLabel(orden.estado)}
          fecha={orden.created_at}
        />
      </div>}
      {avisoCliente && <p className="flex items-start gap-2 text-[13px] font-medium text-destructive" role="alert"><AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />{avisoCliente}</p>}
      <DialogFooter>
        <Button variant="outline" disabled={vincular.isPending} onClick={() => onOpenChange(false)}>Cancelar</Button>
        <Button disabled={vincular.isPending || !orden} onClick={() => vincular.mutate()}>{vincular.isPending ? "Vinculando…" : "Vincular"}</Button>
      </DialogFooter>
    </DialogContent>
  </Dialog>;
}
