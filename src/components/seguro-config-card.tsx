import { useEffect, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Save, ShieldCheck } from "lucide-react";
import { toast } from "@/lib/avisos";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { CLAVE_TASA_SEGURO } from "@/lib/seguro-expediente";
import { useTasaSeguroDefecto } from "@/lib/seguro-tasa-config";

/** Ajustes → Seguro: tasa inicial (% del FOB) de los Expedientes nuevos. Solo Administrador. */
export function SeguroConfigCard() {
  const qc = useQueryClient();
  const { tasa: vigente, cargada } = useTasaSeguroDefecto();
  const [tasa, setTasa] = useState("");
  useEffect(() => { if (cargada) setTasa(String(vigente)); }, [cargada, vigente]);

  const guardar = useMutation({
    mutationFn: async () => {
      const n = Number(tasa);
      if (tasa.trim() === "" || !Number.isFinite(n) || n < 0 || n > 100) throw new Error("Escribe una tasa entre 0 y 100 (por ejemplo 0.30).");
      const { data: u } = await supabase.auth.getUser();
      const usuarioId = u.user?.id ?? null;
      const { error } = await supabase.from("system_settings").upsert({
        key: CLAVE_TASA_SEGURO,
        value: String(n),
        description: "Tasa inicial del seguro (% del Total FOB) para Expedientes nuevos en modo «% del FOB».",
        updated_by: usuarioId,
      }, { onConflict: "key" });
      if (error) throw error;
      if (n !== vigente) {
        await supabase.from("auditoria").insert({
          entidad: "configuracion", entidad_id: null, accion: "seguro_tasa_inicial", usuario_id: usuarioId,
          cambios: { antes: vigente, despues: n },
        });
      }
      return n;
    },
    onSuccess: (n) => {
      toast.success(`Tasa inicial del seguro guardada: ${n} %`);
      void qc.invalidateQueries({ queryKey: ["system_settings", CLAVE_TASA_SEGURO] });
    },
    onError: (e: unknown) => toast.error(e instanceof Error ? e.message : "No se pudo guardar"),
  });

  return (
    <Card data-testid="seguro-config">
      <CardHeader>
        <CardTitle className="flex items-center gap-2"><ShieldCheck className="h-5 w-5 text-primary" />Seguro del Expediente</CardTitle>
        <CardDescription>
          Tasa inicial del modo «% del FOB» en Expedientes nuevos y en la Calculadora Rápida. Cada Expediente puede cambiarla; los ya guardados no se modifican.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-wrap items-end gap-3">
        <div className="grid gap-1.5">
          <Label htmlFor="seguro-tasa-inicial">Tasa inicial (% del Total FOB)</Label>
          <Input
            id="seguro-tasa-inicial" inputMode="decimal" className="w-32 tabular-nums" value={tasa}
            onChange={(e) => { const v = e.target.value.replace(",", "."); if (/^\d{0,3}(\.\d{0,4})?$/.test(v)) setTasa(v); }}
          />
        </div>
        <Button onClick={() => guardar.mutate()} disabled={guardar.isPending || !cargada}>
          <Save className="h-4 w-4 mr-1" />Guardar tasa
        </Button>
      </CardContent>
    </Card>
  );
}
