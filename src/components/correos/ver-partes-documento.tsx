import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Layers } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { DocumentoPreviewButton } from "@/components/documento-preview-dialog";
import { deduplicarAdjuntosCorreo } from "@/lib/correo-adjuntos";
import { partesDocumentoUnido, type AdjuntoCarga } from "@/lib/correo-carga-estricta";

function Lista({ titulo, archivos, vacio, ausentes }: { titulo: string; archivos: AdjuntoCarga[]; vacio: string; ausentes: Set<string> }) {
  return (
    <section className="space-y-1">
      <h3 className="text-[12px] font-semibold">{titulo} <span className="font-normal text-muted-foreground">({archivos.length})</span></h3>
      {archivos.length === 0 && <p className="text-[12px] text-muted-foreground">{vacio}</p>}
      <ul className="divide-y divide-border/50 rounded-md border">
        {archivos.map((a, i) => (
          <li key={a.storage_path} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 px-2 py-1 text-[12px]">
            <span className="min-w-0 truncate" title={a.nombre}><span className="mr-1 text-muted-foreground">{i + 1}.</span>{a.nombre}</span>
            {ausentes.has(a.storage_path)
              ? <span className="text-[11px] text-muted-foreground" title="Este archivo se eliminó definitivamente desde la Papelera; su contenido sigue dentro del documento unido.">Ya no disponible</span>
              : <DocumentoPreviewButton path={a.storage_path} nombreOriginal={a.nombre} label="Abrir" variant="outline" size="sm" className="h-6 px-2 text-[11px]" visorInterno />}
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Piezas y PDF original de un documento unido al confirmar un correo; solo lectura, nada se mueve ni se borra. */
export function VerPartesDocumento({ expedienteId, doc }: { expedienteId: string; doc: { id: string; tipo: string } }) {
  const [open, setOpen] = useState(false);
  const { data, isLoading, error } = useQuery({
    queryKey: ["partes-documento-correo", expedienteId, doc.tipo],
    enabled: open,
    staleTime: 60_000,
    queryFn: async () => {
      const { data, error } = await supabase.from("solicitudes_correo").select("adjuntos").eq("expediente_id", expedienteId);
      if (error) throw error;
      const adjuntos = deduplicarAdjuntosCorreo((data ?? []).flatMap((s) => (Array.isArray(s.adjuntos) ? s.adjuntos : []) as unknown as AdjuntoCarga[]).filter((a) => a?.storage_path));
      const partes = partesDocumentoUnido(adjuntos, doc.tipo);
      // Archivos antiguos pudieron borrarse definitivamente desde la Papelera: se avisa en vez de fallar al abrir.
      const ausentes: string[] = [];
      await Promise.all([...partes.piezas, ...partes.originales].map(async (a) => {
        const { data: existe } = await supabase.storage.from("documentos").exists(a.storage_path);
        if (existe === false) ausentes.push(a.storage_path);
      }));
      return { partes, ausentes };
    },
  });
  const partes = data?.partes ?? { piezas: [], originales: [] };
  const ausentes = new Set(data?.ausentes ?? []);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="ghost" size="sm" className="h-6 px-1.5 text-[11px] text-primary" title="Ver las piezas que forman este documento y el PDF original del correo">
          <Layers className="mr-1 h-3 w-3" />Ver partes
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-xl">
        <DialogHeader>
          <DialogTitle className="text-[14px]">Partes de «{doc.tipo}»</DialogTitle>
          <DialogDescription className="text-[12px]">Este documento se formó uniendo varios archivos del correo. Las piezas y el original siguen guardados en el correo de origen.</DialogDescription>
        </DialogHeader>
        {isLoading ? <p className="text-[12px] text-muted-foreground">Cargando…</p>
          : error ? <p className="text-[12px] text-destructive">No se pudieron consultar las partes. Intenta de nuevo.</p>
          : <div className="max-h-[60vh] space-y-3 overflow-y-auto">
              <Lista titulo="Piezas unidas, en orden" archivos={partes.piezas} ausentes={ausentes} vacio="No se encontraron las piezas en el correo de origen." />
              {partes.originales.length > 0 && <Lista titulo="PDF original del correo" archivos={partes.originales} ausentes={ausentes} vacio="" />}
            </div>}
        <DialogFooter><Button size="sm" onClick={() => setOpen(false)}>Cerrar</Button></DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
