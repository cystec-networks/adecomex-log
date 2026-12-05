import { useQueryClient } from "@tanstack/react-query";
import { unirPdfsRectificacion } from "@/lib/rectificacion-pdf";
import { FileStack, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { OFICIO_RECTIFICACION } from "@/lib/oficios";
import { generarPaqueteExclusivo, PAQUETE_TIPO_DOCUMENTO } from "@/lib/paquete-rectificacion";
import { describirPaqueteAnterior, guardarPaqueteRevisado } from "@/lib/paquete-guardado";
import { PaqueteVistaPreviaDialog, usePaqueteVistaPrevia, type PaqueteArmado, type ProgresoPaquete } from "@/components/paquete-vista-previa";
import { nombreArchivoStorage } from "@/lib/nombre-archivo-storage";
export { PAQUETE_TIPO_DOCUMENTO } from "@/lib/paquete-rectificacion";

/** Orden fijo del paquete. `tipos` = tipos de documento aceptados (el primero es el oficial). */
const ORDEN: { etiqueta: string; tipos: string[]; grupo?: string }[] = [
  { etiqueta: "Oficio de Rectificación Técnica", tipos: [OFICIO_RECTIFICACION.tipoDocumento] },
  { etiqueta: "Declaración Única Aduanera (DUA)", tipos: ["Declaración Única Aduanera (DUA)", "DUA"] },
  { etiqueta: "Reporte de Liquidación de Impuestos", tipos: ["Reporte de Liquidación de Impuestos"] },
  { etiqueta: "Conocimiento de embarque (BL)", tipos: ["Bill of Lading"] },
  { etiqueta: "Factura comercial", tipos: ["Factura comercial"] },
  { etiqueta: "Certificado de origen", tipos: ["Certificado de origen"] },
  // Sanitario y análisis se incluyen ambos si existen; basta con uno de los dos.
  { etiqueta: "Certificado Sanitario/Fitosanitario", tipos: ["Certificado Sanitario/Fitosanitario", "Certificado sanitario", "Certificado fitosanitario"], grupo: "sanitario-analisis" },
  { etiqueta: "Certificado de análisis", tipos: ["Certificado de análisis"], grupo: "sanitario-analisis" },
];

const esPdf = (p?: string | null) => !!p && p.toLowerCase().endsWith(".pdf");

export function PaqueteRectificacionButton({ expedienteId }: { expedienteId: string }) {
  const qc = useQueryClient();
  const vista = usePaqueteVistaPrevia();

  /** Arma el paquete en memoria; solo `guardar` sube el archivo y reemplaza el anterior. */
  const armar = async (progreso: ProgresoPaquete): Promise<PaqueteArmado> => {
    const [docsRes, permRes, expRes] = await Promise.all([
      supabase.from("documentos").select("tipo, storage_path, created_at").eq("expediente_id", expedienteId).order("created_at", { ascending: false }),
      supabase.from("permisos").select("tipo, documento_url, created_at").eq("expediente_id", expedienteId).is("eliminado_en", null).order("created_at", { ascending: false }),
      supabase.from("expedientes").select("numero").eq("id", expedienteId).maybeSingle(),
    ]);
    if (docsRes.error) throw docsRes.error;
    const docs = docsRes.data ?? [];
    const faltan: string[] = [];
    const fuentesRuta: { etiqueta: string; ruta: string }[] = [];
    const gruposFaltantes = new Map<string, string[]>();
    const gruposPresentes = new Set<string>();
    for (const item of ORDEN) {
      const d = item.tipos.map((t) => docs.find((x) => x.tipo === t && esPdf(x.storage_path))).find(Boolean);
      if (d?.storage_path) {
        fuentesRuta.push({ etiqueta: item.etiqueta, ruta: d.storage_path });
        if (item.grupo) gruposPresentes.add(item.grupo);
      } else if (item.grupo) gruposFaltantes.set(item.grupo, [...(gruposFaltantes.get(item.grupo) ?? []), item.etiqueta]);
      else faltan.push(item.etiqueta);
    }
    for (const [grupo, etiquetas] of gruposFaltantes) {
      if (!gruposPresentes.has(grupo)) faltan.push(etiquetas.join(" o "));
    }
    const permisos = (permRes.data ?? []).filter((p) => esPdf(p.documento_url));
    const permiso =
      permisos.find((p) => p.tipo === "agricola") ?? permisos.find((p) => p.tipo === "fitosanitario") ?? permisos[0];
    if (permiso?.documento_url) fuentesRuta.push({ etiqueta: "Permiso VUCE de Agricultura", ruta: permiso.documento_url });
    else faltan.push("Permiso VUCE de Agricultura (módulo Permisos)");

    const numero = expRes.data?.numero ?? "";
    const titulo = `${PAQUETE_TIPO_DOCUMENTO} · ${numero}`;
    const incluidos = fuentesRuta.map((f) => f.etiqueta);
    if (faltan.length) {
      return { titulo, nombre: "", bytes: null, incluidos, faltantes: faltan, bloqueo: "No se puede generar el paquete: faltan documentos en PDF. Cárgalos y vuelve a generar." };
    }

    const fuentes: { nombre: string; bytes: Uint8Array }[] = [];
    for (const [i, f] of fuentesRuta.entries()) {
      progreso(i + 1, fuentesRuta.length + 1, f.etiqueta);
      const { data, error } = await supabase.storage.from("documentos").download(f.ruta);
      if (error || !data) throw new Error(`No se pudo descargar ${f.etiqueta} (${f.ruta.split("/").pop()}). Revisa la conexión y pulsa Reintentar.`);
      fuentes.push({ nombre: f.etiqueta, bytes: new Uint8Array(await data.arrayBuffer()) });
    }
    progreso(fuentesRuta.length + 1, fuentesRuta.length + 1, "Uniendo páginas");
    const bytes = await unirPdfsRectificacion(fuentes);
    const hoy = new Date().toLocaleDateString("en-CA", { timeZone: "America/Santo_Domingo" });
    const nombre = `Paquete Rectificacion Tecnica ${numero} ${hoy}`.replace(/\s+/g, " ").trim();
    const avisos = await describirPaqueteAnterior(expedienteId, PAQUETE_TIPO_DOCUMENTO);
    return {
      titulo, nombre: `${nombre}.pdf`, bytes, incluidos, faltantes: [], avisos,
      guardar: async () => {
        let res: { avisoPapelera: string | null } = { avisoPapelera: null };
        const ok = await generarPaqueteExclusivo(expedienteId, async () => {
          try {
            res = await guardarPaqueteRevisado({
              expedienteId, tipo: PAQUETE_TIPO_DOCUMENTO, bytes,
              path: `${expedienteId}/${Date.now()}_${nombreArchivoStorage(nombre).replace(/\s+/g, "_")}.pdf`,
              registro: { estado: "recibido", fecha_recepcion: hoy, observaciones: `${PAQUETE_TIPO_DOCUMENTO} - ${hoy} (${fuentesRuta.length} documentos)` },
            });
          } finally {
            qc.invalidateQueries({ queryKey: ["documentos", expedienteId] });
          }
        });
        if (!ok) throw new Error("Ya se está guardando otro paquete de este Expediente; espera a que termine.");
        return res;
      },
    };
  };

  return (
    <>
      <Button type="button" variant="outline" size="sm" onClick={() => void vista.generar(armar)} disabled={vista.generando}>
        {vista.generando ? <Loader2 className="h-4 w-4 mr-1 animate-spin" /> : <FileStack className="h-4 w-4 mr-1" />}
        Generar Paquete Completo (PDF)
      </Button>
      <PaqueteVistaPreviaDialog estado={vista} titulo={PAQUETE_TIPO_DOCUMENTO} expedienteId={expedienteId} onReintentar={() => void vista.generar(armar)} />
    </>
  );
}
