import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Settings } from "lucide-react";
import { toast } from "@/lib/avisos";
import { useCurrentUser } from "@/lib/auth-hooks";
import { supabase } from "@/integrations/supabase/client";
import { leerPreferenciaCuenta, guardarPreferenciaCuenta } from "@/lib/preferencias-cuenta";
import { AGENTE_MENSAJES, mensajesAgenteActivos } from "@/lib/agente-aviso";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Dialog, DialogTrigger, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";

export function useMensajesAgente(usuarioId: string | null) {
  return useQuery({ queryKey: [AGENTE_MENSAJES, usuarioId], enabled: !!usuarioId,
    queryFn: async () => mensajesAgenteActivos(await leerPreferenciaCuenta(supabase, usuarioId!, AGENTE_MENSAJES)) });
}
export function AgenteAjustes() {
  const { user } = useCurrentUser();
  const qc = useQueryClient();
  const preferencia = useMensajesAgente(user?.id ?? null);
  const guardar = useMutation({
    mutationFn: (activo: boolean) => guardarPreferenciaCuenta(supabase, user!.id, AGENTE_MENSAJES, activo),
    onSuccess: (_data, activo) => { qc.setQueryData([AGENTE_MENSAJES, user?.id], activo); },
    onError: () => toast.error("No se pudo guardar el ajuste del Agente. Intenta de nuevo."),
  });
  return <Dialog><DialogTrigger asChild><Button variant="ghost" size="icon" aria-label="Ajustes" title="Ajustes"><Settings className="h-4 w-4" /></Button></DialogTrigger>
    <DialogContent className="sm:max-w-md"><DialogHeader><DialogTitle>Ajustes</DialogTitle><DialogDescription>Preferencias personales guardadas en tu cuenta.</DialogDescription></DialogHeader>
      <div className="flex items-start justify-between gap-4"><label htmlFor="agente-mensajes" className="text-[13px]">Mensajes y animaciones del Agente<span className="mt-1 block text-[11px] text-muted-foreground">Avisos breves de la plataforma, sin IA. Desactivarlo no impide abrir ni mover el Agente.</span></label>
        <Switch id="agente-mensajes" checked={preferencia.data ?? true} disabled={!preferencia.isSuccess || guardar.isPending} onCheckedChange={(activo) => guardar.mutate(activo)} /></div>
    </DialogContent></Dialog>;
}