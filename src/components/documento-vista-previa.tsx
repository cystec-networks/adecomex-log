import { Component, useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { Download, ExternalLink, Loader2, RotateCw } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { VisorPdf } from "@/components/normativa/visor-pdf";
import { accionesVistaPrevia, ESPERA_VISTA_PREVIA_MS, motorInicialVistaPrevia, pedirArchivoVistaPrevia, type TipoVistaPrevia } from "@/lib/documento-vista-previa";

type Props = {
  obtenerUrl: (renovar: boolean) => Promise<string>;
  nombre: string;
  tipo: TipoVistaPrevia;
  restringido?: boolean;
  generado?: boolean;
};

class ErrorVisorLocal extends Component<{ children: ReactNode; onError: (mensaje: string) => void }, { fallo: boolean }> {
  state = { fallo: false };
  static getDerivedStateFromError() { return { fallo: true }; }
  componentDidCatch() { this.props.onError("No se pudo iniciar el visor local. Puedes abrir el archivo o descargarlo."); }
  render() { return this.state.fallo ? null : this.props.children; }
}

/** Mounted only while a preview is open; never writes documents or storage. */
export function DocumentoVistaPrevia({ obtenerUrl, nombre, tipo, restringido = false, generado = false }: Props) {
  const [url, setUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [listo, setListo] = useState(tipo === "other");
  const [pdfjs, setPdfjs] = useState(motorInicialVistaPrevia(generado) === "pdfjs");
  const [intento, setIntento] = useState(0);
  const [descargando, setDescargando] = useState(false);
  const listoRef = useRef(false);
  const permisos = accionesVistaPrevia(tipo, restringido);

  useEffect(() => {
    let cancelado = false;
    listoRef.current = tipo === "other";
    setListo(tipo === "other");
    setError(null);
    if (!pdfjs) setAviso(null);
    const timer = tipo === "other" ? null : window.setTimeout(() => {
      if (listoRef.current) return;
      if (generado && tipo === "pdf" && !pdfjs) {
        // PDF plugins don't expose actual paint success. Even an iframe load
        // can be blank: conservatively move to the verifiable local renderer.
        setPdfjs(true);
        setAviso("El visor del navegador no confirmó la visualización en 10 segundos. Abriendo con el visor local.");
      } else {
        setError("La vista previa tardó más de 10 segundos. Puedes abrir el archivo en otra pestaña o descargarlo.");
      }
    }, ESPERA_VISTA_PREVIA_MS);
    if (tipo === "image" || (tipo === "pdf" && !pdfjs)) {
      void obtenerUrl(false).then((u) => { if (!cancelado) setUrl(u); }).catch(() => {
        if (!cancelado) setError("No se pudo obtener el archivo. Intenta abrirlo o descargarlo.");
      });
    }
    return () => { cancelado = true; if (timer !== null) window.clearTimeout(timer); };
  }, [obtenerUrl, tipo, intento, generado, pdfjs]);

  const marcarListo = useCallback(() => { listoRef.current = true; setListo(true); setError(null); }, []);
  const abrir = async () => {
    const ventana = window.open("about:blank", "_blank");
    if (ventana) ventana.opener = null;
    try {
      const enlace = await obtenerUrl(true);
      if (ventana) ventana.location.replace(enlace);
      else toast.error("El navegador bloqueó la pestaña nueva. Permite las ventanas emergentes o descarga el archivo.");
    } catch { ventana?.close(); toast.error("No se pudo obtener el enlace. Vuelve a intentarlo."); }
  };
  const descargar = async () => {
    setDescargando(true);
    const abortar = new AbortController();
    const timer = window.setTimeout(() => abortar.abort(), 30_000);
    try {
      const r = await pedirArchivoVistaPrevia(obtenerUrl, { signal: abortar.signal });
      const blob = await r.blob();
      const local = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = local; a.download = nombre; a.click();
      window.setTimeout(() => URL.revokeObjectURL(local), 60_000);
    } catch { toast.error("No se pudo descargar el archivo. Vuelve a intentarlo."); }
    finally { window.clearTimeout(timer); setDescargando(false); }
  };
  const acciones = permisos.abrir && <>
    <Button variant="outline" size="sm" onClick={() => void abrir()}><ExternalLink className="mr-1 h-4 w-4" />Abrir en pestaña nueva</Button>
  </>;
  const descarga = permisos.descargar && <Button variant="outline" size="sm" disabled={descargando} onClick={() => void descargar()}>
    {descargando ? <Loader2 className="mr-1 h-4 w-4 animate-spin" /> : <Download className="mr-1 h-4 w-4" />}Descargar
  </Button>;
  if (error) return <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-4 overflow-auto px-4 py-5 text-center text-[13px]" role="alert">
    <p>{error}</p>
    <div className="flex flex-wrap justify-center gap-2">{acciones}{descarga}
      <Button variant="ghost" size="sm" onClick={() => setIntento((n) => n + 1)}><RotateCw className="mr-1 h-4 w-4" />Reintentar</Button>
    </div>
  </div>;
  if (tipo === "pdf" && pdfjs) return <div className="flex min-h-0 min-w-0 flex-1 flex-col">
    {aviso && !listo && <div className="shrink-0 border-b px-4 py-2 text-[12px]" role="status"><p>{aviso}</p><div className="mt-2 flex flex-wrap gap-2">{acciones}{descarga}</div></div>}
    <ErrorVisorLocal key={intento} onError={setError}><VisorPdf claveArchivo={`documento-${intento}`} obtenerUrl={obtenerUrl} sinRangos={generado}
      onListo={marcarListo} onError={setError} className="min-w-0 flex-1" extraPie={acciones}
      {...(!restringido ? { onDescargar: () => void descargar(), descargando } : {})} /></ErrorVisorLocal>
  </div>;
  return <div className="flex min-h-0 min-w-0 flex-1 flex-col">
    <div className="relative flex min-h-0 flex-1 items-center justify-center overflow-auto bg-muted/30" onContextMenu={(e) => { if (restringido) e.preventDefault(); }}>
      {tipo === "pdf" && url && <iframe src={url.split("#")[0]} title={nombre} className="h-full w-full border-0" onError={() => setPdfjs(true)} />}
      {tipo === "image" && url && <img src={url} alt={nombre} className="max-h-full max-w-full object-contain" onLoad={marcarListo} onError={() => setError("No se pudo mostrar la imagen. Puedes abrirla o descargarla.")} />}
      {tipo === "image" && !listo && <p className="absolute flex items-center gap-2 text-[13px] text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" />Cargando imagen…</p>}
      {tipo === "other" && <p className="p-6 text-center text-[13px] text-muted-foreground">{restringido ? "Este archivo no se puede previsualizar en este portal." : "Este archivo está disponible para descargar."}</p>}
    </div>
    {!restringido && <div className="flex flex-wrap gap-2 border-t px-4 py-2.5">{acciones}{descarga}</div>}
  </div>;
}

export function DocumentoGeneradoVistaPrevia({ url, nombre }: { url: string; nombre: string }) {
  const obtenerUrl = useCallback(async () => url.split("#")[0] ?? url, [url]);
  return <DocumentoVistaPrevia obtenerUrl={obtenerUrl} nombre={nombre} tipo="pdf" generado />;
}