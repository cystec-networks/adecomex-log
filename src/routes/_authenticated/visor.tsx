import { createFileRoute } from "@tanstack/react-router";
import { useCallback, useEffect, useMemo, useState } from "react";
import { FileWarning } from "lucide-react";
import { DocumentoVistaPrevia } from "@/components/documento-vista-previa";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { crearEnlaceVistaPrevia, tipoVistaPrevia, VIGENCIA_VISTA_PREVIA_S } from "@/lib/documento-vista-previa";
import { consumirDocumentoLocal } from "@/lib/visor-documento-local";

type BusquedaVisor = {
  modo?: "local" | "guardado";
  id?: string;
  bucket?: string;
  path?: string;
  nombre?: string;
  titulo?: string;
};

export const Route = createFileRoute("/_authenticated/visor")({
  ssr: false,
  validateSearch: (s: Record<string, unknown>): BusquedaVisor => ({
    ...(s.modo === "local" || s.modo === "guardado" ? { modo: s.modo } : {}),
    ...(typeof s.id === "string" ? { id: s.id } : {}),
    ...(typeof s.bucket === "string" ? { bucket: s.bucket } : {}),
    ...(typeof s.path === "string" ? { path: s.path } : {}),
    ...(typeof s.nombre === "string" ? { nombre: s.nombre } : {}),
    ...(typeof s.titulo === "string" ? { titulo: s.titulo } : {}),
  }),
  component: PaginaVisorDocumento,
  head: () => ({
    meta: [
      { title: "Visor de documentos | ADECOMEX" },
      { name: "description", content: "Lectura protegida de documentos con PDF.js, navegación, zoom, descarga e impresión." },
      { property: "og:title", content: "Visor de documentos | ADECOMEX" },
      { property: "og:description", content: "Lectura protegida de documentos con PDF.js, navegación, zoom, descarga e impresión." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
});

function PaginaVisorDocumento() {
  const busqueda = Route.useSearch();
  const local = busqueda.modo === "local";
  const [documentoLocal, setDocumentoLocal] = useState<{ bytes: Uint8Array; nombre: string; titulo: string } | null>(null);
  const [cargandoLocal, setCargandoLocal] = useState(local);
  const [errorLocal, setErrorLocal] = useState<string | null>(null);

  useEffect(() => {
    if (!local) return;
    let vivo = true;
    if (!busqueda.id) {
      setErrorLocal("Falta la referencia del documento temporal. Vuelve a la ventana original y ábrelo de nuevo.");
      setCargandoLocal(false);
      return;
    }
    void consumirDocumentoLocal(busqueda.id).then((registro) => {
      if (!vivo) return;
      if (!registro) {
        setErrorLocal("El documento temporal ya no está disponible porque fue consumido o caducó. Vuelve a la ventana original, genera el PDF de nuevo y ábrelo otra vez.");
      } else {
        setDocumentoLocal({ bytes: new Uint8Array(registro.bytes), nombre: registro.nombre, titulo: registro.titulo });
      }
      setCargandoLocal(false);
    }).catch((error) => {
      if (!vivo) return;
      setErrorLocal(`No se pudo recuperar el documento temporal: ${error instanceof Error ? error.message : "error desconocido"}`);
      setCargandoLocal(false);
    });
    return () => { vivo = false; };
  }, [local, busqueda.id]);

  const bucket = busqueda.bucket || "documentos";
  const path = busqueda.path || "";
  const obtenerUrl = useMemo(() => crearEnlaceVistaPrevia(async () => {
    if (!path) throw new Error("Falta la ruta del documento.");
    const { data, error } = await supabase.storage.from(bucket).createSignedUrl(path, VIGENCIA_VISTA_PREVIA_S);
    if (error || !data?.signedUrl) throw new Error(error?.message || "No se pudo generar el enlace del archivo.");
    return data.signedUrl;
  }), [bucket, path]);
  const obtenerBytes = useCallback(async () => {
    if (!documentoLocal) throw new Error("El documento temporal ya no está disponible.");
    // PDF.js transfiere los bytes al worker y desconecta ese ArrayBuffer. La copia
    // maestra nunca se entrega: cada lectura, descarga o reintento recibe otra.
    const copia = new Uint8Array(documentoLocal.bytes.byteLength);
    copia.set(documentoLocal.bytes);
    return copia;
  }, [documentoLocal]);

  if (local && cargandoLocal) return <EstadoVisor texto="Recuperando documento temporal…" />;
  if (local && errorLocal) return <EstadoVisor texto={errorLocal} error />;
  if (!local && !path) return <EstadoVisor texto="Falta la referencia del documento. Vuelve a la pantalla original y ábrelo de nuevo." error />;

  const nombre = local ? documentoLocal?.nombre || "Documento.pdf" : busqueda.nombre || path.split("/").pop() || "Documento";
  const titulo = local ? documentoLocal?.titulo || nombre : busqueda.titulo || nombre;
  return <div className="flex h-[calc(100dvh-7rem)] min-h-[32rem] flex-col overflow-hidden rounded-lg border bg-card">
    <div className="shrink-0 border-b px-4 py-3">
      <h1 className="break-words text-[14px] font-semibold">{titulo}</h1>
      <p className="mt-0.5 text-[11px] text-muted-foreground">Visor interno · PDF.js</p>
    </div>
    <div className="flex min-h-0 min-w-0 flex-1 flex-col">
      <DocumentoVistaPrevia
        key={local ? busqueda.id : `${bucket}/${path}`}
        obtenerUrl={obtenerUrl}
        nombre={nombre}
        tipo={tipoVistaPrevia(nombre)}
        generado={local}
        enPagina
        {...(local ? { obtenerBytes } : {})}
      />
    </div>
  </div>;
}

function EstadoVisor({ texto, error = false }: { texto: string; error?: boolean }) {
  return <div className="flex min-h-[28rem] flex-col items-center justify-center gap-4 rounded-lg border bg-card px-6 text-center" role={error ? "alert" : "status"}>
    {error && <FileWarning className="h-8 w-8 text-destructive" />}
    <p className="max-w-xl text-[13px] text-muted-foreground">{texto}</p>
    {error && <Button variant="outline" size="sm" onClick={() => window.close()}>Cerrar esta pestaña</Button>}
  </div>;
}
