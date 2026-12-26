import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "@/lib/avisos";
import { supabase } from "@/integrations/supabase/client";
import { useMyRoles } from "@/lib/auth-hooks";
import { puedeVerRentabilidad } from "@/lib/rentabilidad-transporte";
import { avisoViajeSinFacturar, cierreAvisoValido, MOTIVOS_CIERRE_AVISO, type AvisoViajeSinFacturar as Aviso } from "@/lib/viaje-sin-facturar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

/**
 * Aviso «Posible viaje sin facturar» de un Expediente (todos sus Transportes) o de un Transporte.
 * Solo Administrador y Finanzas; no bloquea nada. El cierre a mano guarda motivo y deja línea en Auditoría.
 */
export function AvisoViajeSinFacturar({ expedienteId, transporteId }: { expedienteId?: string; transporteId?: string }) {
  const { data: roles } = useMyRoles();
  const allowed = puedeVerRentabilidad(roles ?? []);
  const qc = useQueryClient();
  const [abierto, setAbierto] = useState<string | null>(null);
  const [motivo, setMotivo] = useState("");
  const [nota, setNota] = useState("");
  const { data } = useQuery({
    queryKey: ["aviso-viaje-sin-facturar", expedienteId ?? null, transporteId ?? null],
    enabled: allowed && !!(expedienteId || transporteId),
    queryFn: async () => {
      // lectura-acotada: solo los Transportes de un Expediente o un único Transporte
      const q = supabase.from("v_transporte_viajes_facturados")
        .select("transporte_id,numero_viaje,estado,cantidad_viajes,total_pedido,facturado_transporte,cierre_id");
      const { data, error } = await (transporteId ? q.eq("transporte_id", transporteId) : q.eq("expediente_id", expedienteId ?? "")).order("numero_viaje");
      if (error) throw error;
      return data ?? [];
    },
  });
  const cerrar = useMutation({
    mutationFn: async (a: Aviso) => {
      const { error } = await supabase.from("transporte_avisos_cerrados").insert({
        transporte_id: a.transporteId, motivo, nota: nota.trim() || null, total: a.total, facturado: a.facturado, falta: a.falta,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Aviso cerrado y anotado en Auditoría");
      setAbierto(null); setMotivo(""); setNota("");
      void qc.invalidateQueries({ queryKey: ["aviso-viaje-sin-facturar"] });
    },
    onError: () => toast.error("No se pudo cerrar el aviso. Vuelve a intentarlo."),
  });
  if (!allowed) return null;
  const avisos = (data ?? []).map(avisoViajeSinFacturar).filter((a): a is Aviso => !!a);
  if (!avisos.length) return null;
  return (
    <div className="space-y-2" data-testid="aviso-viaje-sin-facturar">
      {avisos.map((a) => (
        <div key={a.transporteId} className="rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-[13px] text-amber-900">
          <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
            <span className="min-w-0">{a.texto}</span>
            {abierto !== a.transporteId && (
              <Button type="button" variant="outline" size="sm" className="shrink-0 bg-white" onClick={() => { setAbierto(a.transporteId); setMotivo(""); setNota(""); }}>
                Cerrar aviso
              </Button>
            )}
          </div>
          {abierto === a.transporteId && (
            <div className="mt-2 grid gap-2 md:grid-cols-[14rem_minmax(0,1fr)_auto_auto] md:items-center">
              <Select value={motivo} onValueChange={setMotivo}>
                <SelectTrigger aria-label="Motivo del cierre" className="bg-white"><SelectValue placeholder="Motivo del cierre" /></SelectTrigger>
                <SelectContent>{MOTIVOS_CIERRE_AVISO.map((m) => <SelectItem key={m.value} value={m.value}>{m.label}</SelectItem>)}</SelectContent>
              </Select>
              <Input aria-label="Nota del cierre" className="min-w-0 bg-white" placeholder={motivo === "otro" ? "Nota (obligatoria)" : "Nota (opcional)"} value={nota} maxLength={300} onChange={(e) => setNota(e.target.value)} />
              <Button type="button" size="sm" disabled={!cierreAvisoValido(motivo, nota) || cerrar.isPending} onClick={() => cerrar.mutate(a)}>Guardar cierre</Button>
              <Button type="button" variant="ghost" size="sm" onClick={() => setAbierto(null)}>Cancelar</Button>
            </div>
          )}
        </div>
      ))}
    </div>
  );
}
