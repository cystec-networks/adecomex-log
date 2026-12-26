import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { MailCheck } from "lucide-react";
import { toast } from "@/lib/avisos";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { CARGA_ESTRICTA_CORREO_DESCRIPCION, CARGA_ESTRICTA_CORREO_KEY, cargaEstrictaActiva } from "@/lib/correo-carga-estricta";

/** Interruptor de Administración; el cambio queda en Auditoría por un trigger de la base de datos. */
export function CargaEstrictaCorreoCard() {
  const qc = useQueryClient();
  const clave = ["system_settings", CARGA_ESTRICTA_CORREO_KEY];
  const { data, isLoading } = useQuery({
    queryKey: clave,
    queryFn: async () => {
      const { data, error } = await supabase.from("system_settings").select("value,updated_at").eq("key", CARGA_ESTRICTA_CORREO_KEY).maybeSingle();
      if (error) throw error;
      return data;
    },
  });
  const activa = cargaEstrictaActiva(data?.value);
  const guardar = useMutation({
    mutationFn: async (encender: boolean) => {
      const { data: u } = await supabase.auth.getUser();
      const { error } = await supabase.from("system_settings").upsert(
        { key: CARGA_ESTRICTA_CORREO_KEY, value: encender ? "true" : "false", description: CARGA_ESTRICTA_CORREO_DESCRIPCION, updated_by: u.user?.id ?? null },
        { onConflict: "key" },
      );
      if (error) throw error;
      return encender;
    },
    onSuccess: (encender) => {
      toast.success(encender ? "Carga estricta encendida para los correos nuevos" : "Carga estricta apagada: vuelve el comportamiento anterior");
      qc.invalidateQueries({ queryKey: clave });
    },
    onError: (e: any) => toast.error(e?.message ?? "No se pudo guardar"),
  });
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2"><MailCheck className="h-5 w-5 text-primary" />Documentos recibidos por correo</CardTitle>
        <CardDescription>
          Con la carga estricta encendida, al confirmar un correo nuevo ya no se crean en «Otros» el PDF original completo ni las piezas de un
          documento unido: quedan guardados en el correo de origen y se consultan con «Ver partes». Los archivos no reconocidos siguen entrando
          como «Otros». No modifica Expedientes existentes ni borra nada; apagada, todo funciona como antes.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-2">
        <div className="flex items-center gap-3">
          <Switch id="carga-estricta-correo" checked={activa} disabled={isLoading || guardar.isPending} onCheckedChange={(v) => guardar.mutate(v)} />
          <Label htmlFor="carga-estricta-correo">Carga estricta de documentos por correo</Label>
          <span className={`text-xs font-medium ${activa ? "text-emerald-700" : "text-muted-foreground"}`}>{activa ? "Encendida" : "Apagada"}</span>
        </div>
        <p className="text-xs text-muted-foreground">
          Cada cambio queda registrado en Auditoría con el usuario y la fecha.
          {data?.updated_at ? ` Último cambio: ${new Date(data.updated_at).toLocaleString("es-DO", { timeZone: "America/Santo_Domingo" })}.` : ""}
        </p>
      </CardContent>
    </Card>
  );
}
