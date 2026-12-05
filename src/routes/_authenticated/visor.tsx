import { createFileRoute, Link } from "@tanstack/react-router";
import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { ArrowLeft, FileWarning, X } from "lucide-react";
import { DocumentoVistaPrevia } from "@/components/documento-vista-previa";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { crearEnlaceVistaPrevia, tipoVistaPrevia, VIGENCIA_VISTA_PREVIA_S } from "@/lib/documento-vista-previa";
import { consumirDocumentoLocal, guardarDocumentoLocal } from "@/lib/visor-documento-local";
import { registrarPreparacionRecarga } from "@/lib/actualizacion-app";

type BusquedaVisor = {
  modo?: "local" | "guardado";
  id?: string;
  bucket?: string;
  path?: string;
  nombre?: string;
  titulo?: string;
  expedienteId?: string;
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
    ...(typeof s.expedienteId === "string" ? { expedienteId: s.expedienteId } : {}),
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
  const [documentoLocal, setDocumentoLocal] = useState<{ bytes: Uint8Array; nombre: string; titulo: string; expedienteId?: string } | null>(null);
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
        setDocumentoLocal({
          bytes: new Uint8Array(registro.bytes), nombre: registro.nombre, titulo: registro.titulo,
          ...(registro.expedienteId ? { expedienteId: registro.expedienteId } : {}),
        });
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
    // PDF.js transfiere los bytes al worker; cada lectura recibe una copia nueva.
    const copia = new Uint8Array(documentoLocal.bytes.byteLength);
    copia.set(documentoLocal.bytes);
    return copia;
  }, [documentoLocal]);

  const expedienteId = local ? documentoLocal?.expedienteId : busqueda.expedienteId;
  const volver = useCallback(() => {
    if (expedienteId) window.location.assign(`/expedientes/${expedienteId}`);
    else if (window.history.length > 1) window.history.back();
    else window.location.assign("/expedientes");
  }, [expedienteId]);
  const cerrar = useCallback(() => {
    window.close();
    // Los navegadores solo permiten close() en ciertas pestañas abiertas por script.
    window.setTimeout(() => { if (!window.closed) volver(); }, 120);
  }, [volver]);

  useEffect(() => {
    const alTeclar = (evento: KeyboardEvent) => {
      if (evento.key !== "Escape") return;
      evento.preventDefault();
      cerrar();
    };
    window.addEventListener("keydown", alTeclar);
    return () => window.removeEventListener("keydown", alTeclar);
  }, [cerrar]);

  const nombre = local ? documentoLocal?.nombre || "Documento.pdf" : busqueda.nombre || path.split("/").pop() || "Documento";
  const titulo = local ? documentoLocal?.titulo || nombre : busqueda.titulo || nombre;
  useEffect(() => {
    if (!local || !documentoLocal) return;
    return registrarPreparacionRecarga(async () => {
      const bytes = await obtenerBytes();
      const id = await guardarDocumentoLocal({
        bytes, nombre, titulo, ...(expedienteId ? { expedienteId } : {}),
      });
      return `/visor?modo=local&id=${encodeURIComponent(id)}`;
    });
  }, [local, documentoLocal, obtenerBytes, nombre, titulo, expedienteId]);
  let contenido: ReactNode;
  if (local && cargandoLocal) contenido = <EstadoVisor texto="Recuperando documento temporal…" />;
  else if (local && errorLocal) contenido = <EstadoVisor texto={errorLocal} error />;
  else if (!local && !path) contenido = <EstadoVisor texto="Falta la referencia del documento. Vuelve a la pantalla original y ábrelo de nuevo." error />;
  else contenido = <DocumentoVistaPrevia
    key={local ? busqueda.id : `${bucket}/${path}`}
    obtenerUrl={obtenerUrl}
    nombre={nombre}
    tipo={tipoVistaPrevia(nombre)}
    generado={local}
    enPagina
    {...(expedienteId ? { expedienteId } : {})}
    {...(local ? { obtenerBytes } : {})}
  />;

  return <div className="flex h-dvh min-h-[24rem] w-full flex-col overflow-hidden bg-background">
    <header className="flex shrink-0 flex-wrap items-center gap-3 border-b bg-card px-4 py-2.5">
      <h1 className="min-w-0 flex-1 break-words text-[14px] font-semibold" title={titulo}>{titulo}</h1>
      <nav className="flex shrink-0 items-center gap-2" aria-label="Salida del visor">
        {expedienteId ? <Button asChild variant="ghost" size="sm">
          <Link to="/expedientes/$id" params={{ id: expedienteId }}><ArrowLeft className="mr-1 h-4 w-4" />Volver al expediente</Link>
        </Button> : <Button variant="ghost" size="sm" onClick={volver}><ArrowLeft className="mr-1 h-4 w-4" />Volver</Button>}
        <Button variant="outline" size="sm" onClick={cerrar} title="Cerrar (Esc)"><X className="mr-1 h-4 w-4" />Cerrar</Button>
      </nav>
    </header>
    <main className="flex min-h-0 min-w-0 flex-1 flex-col">{contenido}</main>
  </div>;
}

function EstadoVisor({ texto, error = false }: { texto: string; error?: boolean }) {
  return <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-4 px-6 text-center" role={error ? "alert" : "status"}>
    {error && <FileWarning className="h-8 w-8 text-destructive" />}
    <p className="max-w-xl text-[13px] text-muted-foreground">{texto}</p>
  </div>;
}
