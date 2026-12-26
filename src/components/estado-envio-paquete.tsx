import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "@/lib/avisos";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { useMyRoles } from "@/lib/auth-hooks";
import { accionCorreoPaquete, TIPOS_PAQUETE, archivosConCorreo, estadoEnvioPaquete, etiquetaEnviado } from "@/lib/paquete-envio";

export const esTipoPaquete = (tipo?: string | null) => !!tipo && (TIPOS_PAQUETE as readonly string[]).includes(tipo);

const fmt = (iso: string) => new Date(iso).toLocaleDateString("es-DO", { timeZone: "America/Santo_Domingo", day: "2-digit", month: "2-digit", year: "numeric" });

/** Estado de envío de un paquete en Documentos y la marca manual (solo Admin y Operaciones). */
export function EstadoEnvioPaquete({ doc, expedienteId }: { doc: { id: string; tipo: string; storage_path: string | null; enviado_en?: string | null }; expedienteId: string }) {
  const qc = useQueryClient();
  const { data: roles = [] } = useMyRoles();
  const puedeMarcar = roles.includes("admin") || roles.includes("operaciones");
  const [ocupado, setOcupado] = useState(false);
  const accionCorreo = accionCorreoPaquete(doc.tipo);
  const { data: correos = new Set<string>() } = useQuery({
    queryKey: ["auditoria", accionCorreo, "archivos", expedienteId],
    enabled: esTipoPaquete(doc.tipo),
    queryFn: async () => {
      const { data, error } = await supabase.from("auditoria").select("cambios").eq("entidad_id", expedienteId).eq("accion", accionCorreo);
      if (error) throw error;
      return archivosConCorreo(data ?? []);
    },
  });
  const e = estadoEnvioPaquete(doc, correos);
  const marcar = async (enviado: boolean) => {
    setOcupado(true);
    try {
      const { error } = await supabase.rpc("paquete_marcar_enviado", { _documento_id: doc.id, _enviado: enviado });
      if (error) throw error;
      toast.success(enviado ? "Paquete marcado como enviado" : "Marca de enviado quitada");
      qc.invalidateQueries({ queryKey: ["documentos", expedienteId] });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "No se pudo cambiar la marca");
    } finally { setOcupado(false); }
  };
  const clase = e.estado === "enviado" ? "bg-green-100 text-green-800" : e.estado === "posible" ? "bg-amber-100 text-amber-800" : "bg-sky-100 text-sky-800";
  const texto = e.estado === "enviado" ? `${etiquetaEnviado(doc.tipo)} · ${fmt(e.fecha)}` : e.estado === "posible" ? "Posiblemente enviado" : "Nuevo (sin enviar)";
  return (
    <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
      <span className={`rounded px-1.5 py-0.5 font-medium ${clase}`} title={e.estado === "posible" ? `Se preparó el correo ${doc.tipo === TIPOS_PAQUETE[0] ? "a la DGA" : "al cliente"} con este archivo; confirma con «Marcar como enviado».` : undefined}>{texto}</span>
      {puedeMarcar && (e.estado === "enviado"
        ? <Button type="button" variant="link" size="sm" className="h-auto p-0 text-[11px]" disabled={ocupado} onClick={() => void marcar(false)}>Quitar marca</Button>
        : <Button type="button" variant="link" size="sm" className="h-auto p-0 text-[11px]" disabled={ocupado} onClick={() => void marcar(true)}>Marcar como enviado</Button>)}
    </div>
  );
}
