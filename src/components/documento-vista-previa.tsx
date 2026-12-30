import { Component, useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { useRouter } from "@tanstack/react-router";
import { Download, ExternalLink, Loader2, RotateCw } from "lucide-react";
import { toast } from "@/lib/avisos";
import { Button } from "@/components/ui/button";
import { VisorPdf } from "@/components/normativa/visor-pdf";
import {
  accionesVistaPrevia,
  ESPERA_VISTA_PREVIA_MS,
  motorInicialVistaPrevia,
  pedirArchivoVistaPrevia,
  siguienteEstrategiaGuardado,
  UMBRAL_DESCARGA_COMPLETA_PDF,
  type EstrategiaPdf,
  type FaseVisorPdf,
  type TipoVistaPrevia,
} from "@/lib/documento-vista-previa";
import { guardarDocumentoLocal } from "@/lib/visor-documento-local";
import { esFalloModuloDinamico, recargarPorModuloDesactualizado } from "@/lib/modulos-dinamicos";
import { esDiscrepanciaVersionPdf, mensajeDiscrepanciaPdf } from "@/lib/pdfjs-version";

type Props = {
  obtenerUrl: (renovar: boolean) => Promise<string>;
  obtenerBytes?: () => Promise<Uint8Array>;
  nombre: string;
  titulo?: string;
  tipo: TipoVistaPrevia;
  restringido?: boolean;
  generado?: boolean;
  visorInterno?: boolean;
  visorGuardado?: { bucket: string; path: string };
  expedienteId?: string;
  enPagina?: boolean;
  barraUnica?: boolean;
};

class ErrorVisorLocal extends Component<{ children: ReactNode; onError: (error: unknown) => void }, { fallo: boolean }> {
  state = { fallo: false };
  static getDerivedStateFromError() { return { fallo: true }; }
  componentDidCatch(error: Error) { this.props.onError(error); }
  render() { return this.state.fallo ? null : this.props.children; }
}

/** Mounted only while a preview is open; never writes documents or backend storage. */
export function DocumentoVistaPrevia({
  obtenerUrl, obtenerBytes, nombre, titulo, tipo, restringido = false, generado = false,
  visorInterno = false, visorGuardado, expedienteId, enPagina = false, barraUnica = /^paquete\b/i.test(titulo || nombre),
}: Props) {
  const router = useRouter();
  const [url, setUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [listo, setListo] = useState(tipo === "other");
  const [pdfjs, setPdfjs] = useState(motorInicialVistaPrevia(generado, Boolean(obtenerBytes)) === "pdfjs");
  const [modoSimple, setModoSimple] = useState(false);
  const [estrategiaForzada, setEstrategiaForzada] = useState<EstrategiaPdf | null>(null);
  const [intento, setIntento] = useState(0);
  const [descargando, setDescargando] = useState(false);
  const [recuperando, setRecuperando] = useState(false);
  const listoRef = useRef(false);
  const inicioMostrar = useRef(0);
  const faseRef = useRef<FaseVisorPdf | "preparacion">("preparacion");
  const estrategiaActualRef = useRef<EstrategiaPdf | null>(null);
  const temporizadorRef = useRef<number | null>(null);
  const permisos = accionesVistaPrevia(tipo, restringido);

  const limpiarTemporizador = useCallback(() => {
    if (temporizadorRef.current !== null) window.clearTimeout(temporizadorRef.current);
    temporizadorRef.current = null;
  }, []);
  const fallar = useCallback((mensaje: string) => {
    listoRef.current = true;
    limpiarTemporizador();
    setRecuperando(false);
    setError(mensaje);
    console.error("[visor] Error de visualización", mensaje);
  }, [limpiarTemporizador]);
  const marcarListo = useCallback(() => {
    listoRef.current = true;
    limpiarTemporizador();
    setRecuperando(false);
    setListo(true);
    setError(null);
    setAviso(null);
    console.debug("[visor] Primera página o imagen lista", { ms: Math.round(performance.now() - inicioMostrar.current) });
  }, [limpiarTemporizador]);

  const armarLimiteLectura = useCallback(() => {
    limpiarTemporizador();
    temporizadorRef.current = window.setTimeout(() => {
      if (listoRef.current) return;
      const fase = faseRef.current === "pintado" ? "Pintado del PDF" : "Lectura del PDF";
      fallar(`${fase}: pasaron 10 segundos desde que terminó la descarga y la primera página aún no está lista. Reintenta con otra estrategia, abre el visor interno o descarga el documento.`);
    }, ESPERA_VISTA_PREVIA_MS);
  }, [fallar, limpiarTemporizador]);

  const cambiarFase = useCallback((fase: FaseVisorPdf) => {
    faseRef.current = fase;
    // El límite de lectura/pintado comienza únicamente cuando ya hay bytes que PDF.js puede leer.
    if (fase === "lectura" && pdfjs) armarLimiteLectura();
  }, [armarLimiteLectura, pdfjs]);

  const recuperarModulo = useCallback(async (motivoVersion?: unknown) => {
    if (recuperando) return;
    listoRef.current = true;
    limpiarTemporizador();
    setRecuperando(true);
    setError(null);
    try {
      let destino: string | undefined;
      if (obtenerBytes) {
        const bytes = await obtenerBytes();
        const id = await guardarDocumentoLocal({
          bytes, nombre, titulo: titulo || nombre, ...(expedienteId ? { expedienteId } : {}),
        });
        destino = router.buildLocation({ to: "/visor", search: { modo: "local", id } }).href;
      } else if (!enPagina && visorGuardado) {
        destino = router.buildLocation({
          to: "/visor",
          search: {
            modo: "guardado", bucket: visorGuardado.bucket, path: visorGuardado.path,
            nombre, titulo: titulo || nombre, ...(expedienteId ? { expedienteId } : {}),
          },
        }).href;
      }
      if (!recargarPorModuloDesactualizado(destino)) {
        fallar(motivoVersion !== undefined
          ? `Lectura del PDF: ${mensajeDiscrepanciaPdf(motivoVersion)}`
          : "La actualización todavía no está disponible. Espera unos segundos y vuelve a abrir el documento.");
      }
    } catch (motivo) {
      fallar(`No se pudo reabrir el documento tras actualizar: ${motivo instanceof Error ? motivo.message : "error desconocido"}`);
    }
  }, [recuperando, obtenerBytes, nombre, titulo, expedienteId, router, enPagina, visorGuardado, fallar, limpiarTemporizador]);

  const procesarErrorVisor = useCallback((motivo: unknown) => {
    if (esFalloModuloDinamico(motivo)) {
      void recuperarModulo();
      return;
    }
    // Visor y lector de versiones distintas: una recarga automática (conservando el documento) antes de avisar.
    if (esDiscrepanciaVersionPdf(motivo)) {
      void recuperarModulo(motivo);
      return;
    }
    fallar(typeof motivo === "string" ? motivo : `Lectura del PDF: ${motivo instanceof Error ? motivo.message : "error desconocido"}`);
  }, [recuperarModulo, fallar]);

  useEffect(() => {
    let cancelado = false;
    inicioMostrar.current = performance.now();
    listoRef.current = tipo === "other";
    faseRef.current = "preparacion";
    estrategiaActualRef.current = null;
    setListo(tipo === "other");
    setError(null);
    if (!pdfjs) setAviso(null);
    limpiarTemporizador();
    const metodo = tipo === "pdf" ? (pdfjs ? (modoSimple ? "PDF.js por páginas" : estrategiaForzada === "completo" ? "PDF.js archivo completo" : estrategiaForzada === "partes" ? "PDF.js por partes" : "PDF.js") : "nativo") : tipo;
    console.debug("[visor] Mostrando…", { metodo, intento });
    if (tipo !== "other" && (!pdfjs || tipo === "image")) {
      temporizadorRef.current = window.setTimeout(() => {
        if (listoRef.current) return;
        if (generado && tipo === "pdf" && !pdfjs) {
          setPdfjs(true);
          setAviso("El visor del navegador no confirmó la visualización en 10 segundos. Abriendo con PDF.js.");
        } else {
          fallar("No se pudo mostrar el archivo en 10 segundos. Reintenta, abre el visor interno o descarga el documento.");
        }
      }, ESPERA_VISTA_PREVIA_MS);
    }
    if (tipo === "image" || (tipo === "pdf" && !pdfjs)) {
      void obtenerUrl(false).then((u) => { if (!cancelado) setUrl(u); }).catch((motivo) => {
        if (!cancelado) fallar(`Enlace firmado: ${motivo instanceof Error ? motivo.message : "error desconocido"}`);
      });
    }
    return () => { cancelado = true; limpiarTemporizador(); };
  }, [obtenerUrl, tipo, intento, generado, pdfjs, modoSimple, estrategiaForzada, fallar, limpiarTemporizador]);

  const abrir = async () => {
    if (visorInterno && visorGuardado) {
      const href = router.buildLocation({
        to: "/visor",
        search: {
          modo: "guardado", bucket: visorGuardado.bucket, path: visorGuardado.path,
          nombre, titulo: titulo || nombre, ...(expedienteId ? { expedienteId } : {}),
        },
      }).href;
      const ventana = window.open(href, "_blank", "noopener,noreferrer");
      if (!ventana) toast.error("El navegador bloqueó la pestaña nueva. Permite las ventanas emergentes o descarga el archivo.");
      return;
    }
    if (visorInterno && generado && obtenerBytes) {
      const ventana = window.open("about:blank", "_blank");
      if (ventana) ventana.opener = null;
      try {
        const bytes = await obtenerBytes();
        const id = await guardarDocumentoLocal({ bytes, nombre, titulo: titulo || nombre, ...(expedienteId ? { expedienteId } : {}) });
        const href = router.buildLocation({ to: "/visor", search: { modo: "local", id } }).href;
        if (ventana) ventana.location.replace(href);
        else {
          toast.error("El navegador bloqueó la pestaña nueva. El documento sigue disponible para descargar.");
          const { eliminarDocumentoLocal } = await import("@/lib/visor-documento-local");
          await eliminarDocumentoLocal(id).catch(() => undefined);
        }
      } catch (motivo) {
        ventana?.close();
        toast.error(motivo instanceof Error ? motivo.message : "No se pudo preparar el visor interno. Puedes descargar el documento.");
      }
      return;
    }
    const ventana = window.open("about:blank", "_blank");
    if (ventana) ventana.opener = null;
    try {
      const enlace = await obtenerUrl(true);
      if (ventana) ventana.location.replace(enlace);
      else toast.error("El navegador bloqueó la pestaña nueva. Permite las ventanas emergentes o descarga el archivo.");
    } catch {
      ventana?.close();
      toast.error("No se pudo obtener el enlace. Vuelve a intentarlo.");
    }
  };

  const descargar = async () => {
    setDescargando(true);
    const abortar = new AbortController();
    const timer = window.setTimeout(() => abortar.abort(), 30_000);
    try {
      let blob: Blob;
      if (obtenerBytes) {
        const bytes = await obtenerBytes();
        const copia = new Uint8Array(bytes.byteLength);
        copia.set(bytes);
        blob = new Blob([copia.buffer], { type: "application/pdf" });
      } else {
        blob = await (await pedirArchivoVistaPrevia(obtenerUrl, { signal: abortar.signal })).blob();
      }
      const local = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = local; a.download = nombre;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.setTimeout(() => URL.revokeObjectURL(local), 60_000);
    } catch (motivo) {
      toast.error(`No se pudo descargar el archivo: ${motivo instanceof Error ? motivo.message : "error desconocido"}`);
    } finally { window.clearTimeout(timer); setDescargando(false); }
  };

  const reintentar = async () => {
    setError(null);
    setListo(false);
    listoRef.current = false;
    limpiarTemporizador();
    if (generado) {
      setModoSimple(true);
      setPdfjs(true);
    } else {
      setEstrategiaForzada(siguienteEstrategiaGuardado(estrategiaActualRef.current));
      void obtenerUrl(true).catch(() => undefined);
    }
    setIntento((n) => n + 1);
  };

  const acciones = permisos.abrir && !enPagina && <>
    <Button variant="outline" size="sm" onClick={() => void abrir()}><ExternalLink className="mr-1 h-4 w-4" />Abrir en pestaña nueva</Button>
  </>;
  const descarga = permisos.descargar && <Button variant="outline" size="sm" disabled={descargando} onClick={() => void descargar()}>
    {descargando ? <Loader2 className="mr-1 h-4 w-4 animate-spin" /> : <Download className="mr-1 h-4 w-4" />}Descargar
  </Button>;
  if (recuperando) return <div className="flex min-h-0 flex-1 items-center justify-center gap-2 px-4 text-center text-[13px] text-muted-foreground" role="status">
    <Loader2 className="h-4 w-4 animate-spin" />Actualizando el visor y retomando el documento…
  </div>;
  if (error) return <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-4 overflow-auto px-4 py-5 text-center text-[13px]" role="alert">
    <p className="max-w-2xl">{error}</p>
    <div className="flex flex-wrap justify-center gap-2">{acciones}{descarga}
      <Button variant="ghost" size="sm" onClick={() => void reintentar()} title={generado ? "Cambiar a PDF.js simplificado por páginas" : "Renovar el enlace y alternar entre archivo completo y lectura por partes"}><RotateCw className="mr-1 h-4 w-4" />Reintentar</Button>
    </div>
  </div>;
  if (tipo === "pdf" && pdfjs) return <div className="flex min-h-0 min-w-0 flex-1 flex-col">
    {aviso && !listo && <div className="shrink-0 border-b px-4 py-2 text-[12px]" role="status"><p>{aviso}</p><div className="mt-2 flex flex-wrap gap-2">{acciones}{descarga}</div></div>}
    <ErrorVisorLocal key={intento} onError={procesarErrorVisor}><VisorPdf
      claveArchivo={`documento-${intento}`}
      obtenerUrl={obtenerUrl}
      cacheGuardado={!restringido && !generado && !obtenerBytes}
      {...(obtenerBytes ? { obtenerBytes } : {})}
      sinRangos={generado || estrategiaForzada === "completo"}
      forzarRangos={!generado && estrategiaForzada === "partes"}
      umbralCargaPorPartes={UMBRAL_DESCARGA_COMPLETA_PDF}
      modoSimple={modoSimple}
      onFase={cambiarFase}
      onEstrategia={(estrategia) => { estrategiaActualRef.current = estrategia; }}
      onListo={marcarListo}
      onError={procesarErrorVisor}
      className="min-w-0 flex-1"
      barraUnica={barraUnica}
      {...(barraUnica && permisos.abrir && !enPagina ? { onAbrir: () => void abrir() } : {})}
      extraPie={barraUnica ? undefined : acciones}
      {...(!restringido ? { onDescargar: () => void descargar(), descargando } : {})}
    /></ErrorVisorLocal>
  </div>;
  return <div className="flex min-h-0 min-w-0 flex-1 flex-col">
    <div className="relative flex min-h-0 flex-1 items-center justify-center overflow-auto bg-muted/30" onContextMenu={(e) => { if (restringido) e.preventDefault(); }}>
      {tipo === "pdf" && url && <iframe src={url.split("#")[0]} title={nombre} className="h-full w-full border-0" onError={() => setPdfjs(true)} />}
      {tipo === "image" && url && <img src={url} alt={nombre} className="max-h-full max-w-full object-contain" onLoad={marcarListo} onError={() => fallar("No se pudo mostrar la imagen: el archivo no respondió o su formato no es compatible.")} />}
      {tipo === "image" && !listo && <p className="absolute flex items-center gap-2 text-[13px] text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" />Cargando imagen…</p>}
      {tipo === "other" && <p className="p-6 text-center text-[13px] text-muted-foreground">{restringido ? "Este archivo no se puede previsualizar en este portal." : "Este archivo está disponible para descargar."}</p>}
    </div>
    {!restringido && <div className="flex flex-wrap gap-2 border-t px-4 py-2.5">{acciones}{descarga}</div>}
  </div>;
}

export function DocumentoGeneradoVistaPrevia({ url, nombre, titulo, obtenerBytes, visorInterno = false, expedienteId, barraUnica = false }: {
  url?: string;
  nombre: string;
  titulo?: string;
  obtenerBytes?: () => Promise<Uint8Array>;
  visorInterno?: boolean;
  expedienteId?: string;
  barraUnica?: boolean;
}) {
  const obtenerUrl = useCallback(async () => {
    if (!url) throw new Error("Este documento se lee directamente desde sus bytes; no tiene enlace temporal.");
    return url.split("#")[0] ?? url;
  }, [url]);
  return <DocumentoVistaPrevia
    obtenerUrl={obtenerUrl}
    {...(obtenerBytes ? { obtenerBytes } : {})}
    nombre={nombre}
    {...(titulo ? { titulo } : {})}
    tipo="pdf"
    generado
    barraUnica={barraUnica}
    visorInterno={visorInterno}
    {...(expedienteId ? { expedienteId } : {})}
  />;
}
