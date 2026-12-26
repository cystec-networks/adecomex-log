import { FileBadge, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { PdfGeneradoDialog, usePdfGeneradoPreview } from "@/components/pdf-generado-preview-button";

export function PortadaOrdenButton({ ordenId, disabled = false, soloIcono = false }: { ordenId: string; disabled?: boolean; /** Barra de acciones: solo icono con nombre. */ soloIcono?: boolean }) {
  const estado = usePdfGeneradoPreview();
  const generar = () => void estado.generar(async () => {
    const [{ data: auth, error: authError }, ordenRes, productosRes] = await Promise.all([
      supabase.auth.getUser(),
      supabase.from("ordenes").select("*, clientes(nombre,rnc)").eq("id", ordenId).single(),
      supabase.from("orden_productos").select("*").eq("orden_id", ordenId).is("deleted_at", null).order("item_no"),
    ]);
    if (authError) throw authError;
    if (!auth.user) throw new Error("Inicia sesión para generar la portada");
    if (ordenRes.error) throw ordenRes.error;
    if (productosRes.error) throw productosRes.error;
    const ids = [...new Set([auth.user.id, ordenRes.data.vendedor_id].filter((id): id is string => Boolean(id)))];
    const perfiles = await supabase.from("profiles").select("id,nombre").in("id", ids);
    if (perfiles.error) throw perfiles.error;
    const nombre = (id: string | null) => perfiles.data.find((p) => p.id === id)?.nombre ?? null;
    const { generarPortadaOrdenPdf } = await import("@/lib/pdf-portada-orden");
    const blob = await generarPortadaOrdenPdf({
      orden: ordenRes.data,
      cliente: ordenRes.data.clientes,
      productos: productosRes.data,
      gestor: nombre(ordenRes.data.vendedor_id),
      usuario: nombre(auth.user.id) || auth.user.email || "—",
      generado: new Date(),
    });
    const numero = ordenRes.data.numero ?? "Sin número";
    return {
      bytes: new Uint8Array(await blob.arrayBuffer()),
      nombre: `Portada Orden de Compra ${numero}.pdf`,
      titulo: `Portada de Orden de Compra · ${numero}`,
    };
  });

  return <>
    <Button type="button" variant="outline" size="sm" iconOnly={soloIcono} aria-label={soloIcono ? "Portada (PDF)" : undefined} className={soloIcono ? "h-8 w-8 shrink-0 p-0 [&_svg]:m-0" : undefined} onClick={generar} disabled={disabled || estado.generando} title={disabled ? "Guarda los cambios antes de generar la portada" : soloIcono ? "Portada (PDF)" : "Generar Portada de la Orden de Compra"}>
      {estado.generando ? <Loader2 className="mr-1 h-4 w-4 animate-spin" /> : <FileBadge className="mr-1 h-4 w-4" />}
      {!soloIcono && (estado.generando ? "Generando…" : "Portada (PDF)")}
    </Button>
    <PdfGeneradoDialog estado={estado} titulo="Portada de la Orden de Compra" onReintentar={generar} />
  </>;
}
