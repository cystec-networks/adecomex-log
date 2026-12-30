import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Button, type ButtonProps } from "@/components/ui/button";
import { Eye, Maximize, Minimize } from "lucide-react";
import { DocumentoVistaPrevia } from "@/components/documento-vista-previa";
import { crearEnlaceVistaPrevia, nombreOriginalVistaPrevia, tipoVistaPrevia, VIGENCIA_VISTA_PREVIA_S } from "@/lib/documento-vista-previa";
import { programarPrecargaVisorPdf } from "@/components/normativa/visor-pdf";

type Props = {
  path: string; bucket?: string; label?: string; variant?: ButtonProps["variant"]; size?: ButtonProps["size"];
  className?: string; children?: React.ReactNode; icon?: React.ReactNode; restringido?: boolean;
  nombreOriginal?: string | null; tipoDocumento?: string | null; expedienteNumero?: string | null; referencia?: string | null;
  expedienteId?: string;
  visorInterno?: boolean;
  title?: string;
  /** Acciones propias del documento, junto a Cerrar; no cambia el visor compartido. */
  accionesPie?: (cerrar: () => void) => React.ReactNode;
};

/** One read-only preview for every saved file. Signing starts only after opening. */
export function DocumentoPreviewButton({ path, bucket = "documentos", label = "Ver", variant = "outline", size = "sm", className,
  children, icon, restringido = false, nombreOriginal, tipoDocumento, expedienteNumero, referencia, expedienteId, visorInterno = false, title, accionesPie }: Props) {
  const [open, setOpen] = useState(false);
  const [pantallaCompleta, setPantallaCompleta] = useState(false);
  useEffect(() => { programarPrecargaVisorPdf(); }, []);
  const expedienteOrigen = expedienteId || (bucket === "documentos" && /^[0-9a-f]{8}-[0-9a-f-]{27}$/i.test(path.split("/")[0] ?? "") ? path.split("/")[0] : undefined);
  const nombre = nombreOriginal || nombreOriginalVistaPrevia(path);
  const { data: metadata } = useQuery({
    queryKey: ["vista-previa-nombre", bucket, path], enabled: open && bucket === "documentos" && !expedienteNumero && !referencia,
    staleTime: 5 * 60_000,
    queryFn: async () => {
      const { data: doc } = await supabase.from("documentos").select("tipo,expedientes(numero)").eq("storage_path", path).limit(1).maybeSingle();
      if (doc?.expedientes?.numero) return { tipo: doc.tipo, numero: doc.expedientes.numero };
      if (!doc) {
        const { data: factura } = await supabase.from("facturas_ecf").select("encf,expedientes(numero)").eq("pdf_url", path).limit(1).maybeSingle();
        if (factura) return { tipo: "Factura e-CF", numero: factura.expedientes?.[0]?.numero || factura.encf };
      }
      // Historical paths keep the expediente UUID even when the current document
      // points at a later version. Reads remain under the viewer's existing RLS.
      const id = path.split("/")[0];
      if (id && /^[0-9a-f]{8}-[0-9a-f-]{27}$/i.test(id)) {
        const { data: exp } = await supabase.from("expedientes").select("numero").eq("id", id).maybeSingle();
        return { tipo: doc?.tipo, numero: exp?.numero };
      }
      return { tipo: doc?.tipo, numero: undefined };
    },
  });
  const titulo = [tipoDocumento || metadata?.tipo || "Documento", expedienteNumero || referencia || metadata?.numero, nombre].filter(Boolean).join(" · ");
  const esPaquete = /^paquete\b/i.test(tipoDocumento || metadata?.tipo || nombre);
  const obtenerUrl = useMemo(() => crearEnlaceVistaPrevia(async () => {
    const { data, error } = await supabase.storage.from(bucket).createSignedUrl(path, VIGENCIA_VISTA_PREVIA_S);
    if (error || !data?.signedUrl) throw new Error("No se pudo generar el enlace del archivo.");
    return data.signedUrl;
  }), [bucket, path, open]);
  return <Dialog open={open} onOpenChange={(v) => { setOpen(v); if (!v) setPantallaCompleta(false); }}>
    <DialogTrigger asChild><Button variant={variant} size={size} className={className} title={title}>{children ?? <>{icon ?? <Eye className="mr-1 h-3.5 w-3.5" />}{label}</>}</Button></DialogTrigger>
    <DialogContent data-paquete-visor={esPaquete ? "" : undefined} className={esPaquete
      ? `flex h-[92dvh] w-[92vw] max-w-none flex-col gap-0 overflow-hidden p-0 ${pantallaCompleta ? "h-[100dvh] w-[100vw] rounded-none" : ""}`
      : "flex h-[85vh] w-[95vw] max-w-5xl flex-col gap-0 p-0"} aria-describedby={undefined}>
      <DialogHeader className="shrink-0 border-b px-5 py-2 pr-12">
        <div className="flex min-w-0 items-center gap-2">
          <DialogTitle className="min-w-0 flex-1 break-words text-[14px]" title={titulo}>{titulo}</DialogTitle>
          {esPaquete && <Button type="button" size="icon-sm" variant="ghost" aria-label={pantallaCompleta ? "Restaurar tamaño" : "Pantalla completa"} onClick={() => setPantallaCompleta((v) => !v)}>{pantallaCompleta ? <Minimize /> : <Maximize />}</Button>}
        </div>
      </DialogHeader>
      {open && <div className="flex min-h-0 min-w-0 flex-1 flex-col" onContextMenu={(e) => { if (restringido) e.preventDefault(); }}>
        <DocumentoVistaPrevia key={`${bucket}/${path}`} obtenerUrl={obtenerUrl} nombre={nombre} titulo={titulo} tipo={tipoVistaPrevia(nombre)} restringido={restringido} barraUnica={esPaquete} visorInterno={visorInterno} visorGuardado={{ bucket, path }} {...(expedienteOrigen ? { expedienteId: expedienteOrigen } : {})} />
      </div>}
      <DialogFooter className="shrink-0 border-t px-5 py-2">
        {accionesPie?.(() => setOpen(false))}
        <Button size="sm" onClick={() => setOpen(false)}>Cerrar</Button>
      </DialogFooter>
    </DialogContent>
  </Dialog>;
}
export default DocumentoPreviewButton;
