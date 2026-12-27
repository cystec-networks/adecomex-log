import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Settings } from "lucide-react";
import { toast } from "@/lib/avisos";
import { useCurrentUser } from "@/lib/auth-hooks";
import { supabase } from "@/integrations/supabase/client";
import { leerPreferenciaCuenta, guardarPreferenciaCuenta } from "@/lib/preferencias-cuenta";
import { AGENTE_MENSAJES, mensajesAgenteActivos } from "@/lib/agente-aviso";
import { AGENTE_ENTRADA_VOZ, entradaVozActiva } from "@/lib/agente-entrada-voz";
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
  const voz = useEntradaVozAgente(user?.id ?? null);
  const guardarVoz = useMutation({
    mutationFn: (activo: boolean) => guardarPreferenciaCuenta(supabase, user!.id, AGENTE_ENTRADA_VOZ, activo),
    onSuccess: (_data, activo) => { qc.setQueryData([AGENTE_ENTRADA_VOZ, user?.id], activo); },
    onError: () => toast.error("No se pudo guardar Entrada por voz. Intenta de nuevo."),
  });
  const guardar = useMutation({
    mutationFn: (activo: boolean) => guardarPreferenciaCuenta(supabase, user!.id, AGENTE_MENSAJES, activo),
    onSuccess: (_data, activo) => { qc.setQueryData([AGENTE_MENSAJES, user?.id], activo); },
    onError: () => toast.error("No se pudo guardar el ajuste del Agente. Intenta de nuevo."),
  });
  return <Dialog><DialogTrigger asChild><Button variant="ghost" size="icon" aria-label="Ajustes" title="Ajustes"><Settings className="h-4 w-4" /></Button></DialogTrigger>
    <DialogContent className="sm:max-w-md"><DialogHeader><DialogTitle>Ajustes</DialogTitle><DialogDescription>Preferencias personales guardadas en tu cuenta.</DialogDescription></DialogHeader>
      <div className="flex items-start justify-between gap-4"><label htmlFor="agente-mensajes" className="text-[13px]">Mensajes y animaciones del Agente<span className="mt-1 block text-[11px] text-muted-foreground">Avisos breves de la plataforma, sin IA. Desactivarlo no impide abrir ni mover el Agente.</span></label>
        <Switch id="agente-mensajes" checked={preferencia.data ?? true} disabled={!preferencia.isSuccess || guardar.isPending} onCheckedChange={(activo) => guardar.mutate(activo)} /></div>
      <div className="flex items-start justify-between gap-4"><label htmlFor="agente-entrada-voz" className="text-[13px]">Entrada por voz<span className="mt-1 block text-[11px] text-muted-foreground">El audio lo procesa el servicio del navegador y puede enviarse a sus servidores. No consume créditos de IA de la plataforma. El texto queda para corregirlo; no se envía solo.</span></label>
        <Switch id="agente-entrada-voz" checked={voz.data ?? false} disabled={!voz.isSuccess || guardarVoz.isPending} onCheckedChange={(activo) => guardarVoz.mutate(activo)} /></div>
    </DialogContent></Dialog>;
}
export function useEntradaVozAgente(usuarioId: string | null) {
  return useQuery({ queryKey: [AGENTE_ENTRADA_VOZ, usuarioId], enabled: !!usuarioId,
    queryFn: async () => entradaVozActiva(await leerPreferenciaCuenta(supabase, usuarioId!, AGENTE_ENTRADA_VOZ)) });
}