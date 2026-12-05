import { supabase } from "@/integrations/supabase/client";
import { descargarDocumentoPaquete } from "@/lib/paquete-descarga";

export function descargarFuentePaquete(nombre: string, ruta: string) {
  const original = ruta.split("/").pop() ?? ruta;
  return descargarDocumentoPaquete(`${nombre} · ${original}`, async () => {
    const { data, error } = await supabase.storage.from("documentos").createSignedUrl(ruta, 3600);
    if (error) throw new Error(error.message);
    if (!data?.signedUrl) throw new Error("No se pudo obtener un enlace para el archivo");
    return data.signedUrl;
  });
}