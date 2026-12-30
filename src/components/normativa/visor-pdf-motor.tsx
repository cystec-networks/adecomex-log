// Motor del visor PDF (solo navegador). Los documentos guardados de hasta 25 MB
// se descargan completos con progreso; los mayores pueden usar rangos validados.
import { useEffect, useImperativeHandle, useRef, useState, forwardRef } from "react";
import { cargarVisorPdfjs, pdfjs, prepararPdfjs, recursosPdfjs, type ModuloVisorPdfjs } from "@/lib/pdfjs-navegador";
import "./pdf-visor.css";

import { BYTES_INICIALES_PDF, TAMANO_PARTE_PDF, UMBRAL_CARGA_POR_PARTES } from "@/lib/normativa-visor";
import {
  leerCuerpoCompleto,
  mensajeErrorPdf,
  pedirArchivoVistaPrevia,
  respuestaRangoValida,
  type EstrategiaPdf,
  type EventosPedidoArchivo,
  type FaseVisorPdf,
} from "@/lib/documento-vista-previa";
import { imprimirDocumentoPdf } from "./visor-pdf-impresion";
import { importarModuloConReintento } from "@/lib/modulos-dinamicos";
import { abrirCachePdf, claveCachePdf, guardarPdfCache, leerPdfCache, puedeUsarCachePdf, versionArchivoPdf } from "@/lib/pdf-cache-navegador";
import { LIMITES_LIENZO_PDF } from "@/lib/pdf-render-nitido";
import { supabase } from "@/integrations/supabase/client";

type ViewerMod = ModuloVisorPdfjs;
let modViewer: Promise<ViewerMod> | null = null;
function cargarViewer(): Promise<ViewerMod> {
  if (!modViewer) {
    modViewer = importarModuloConReintento(() => cargarVisorPdfjs()).catch((error) => {
      modViewer = null;
      throw error;
    });
  }
  return modViewer;
}

export function precargarMotorPdf(): Promise<ViewerMod> {
  return cargarViewer();
}

export type EstadoBusqueda = "inactiva" | "buscando" | "encontrada" | "sin-resultados" | "vuelta";

export type MotorPdfApi = {
  irAPagina: (n: number) => void;
  buscar: (texto: string, opciones?: { anterior?: boolean; repetir?: boolean }) => void;
  limpiarBusqueda: () => void;
  establecerZoom: (escala: number) => void;
  zoom: (accion: "mas" | "menos" | "ancho") => void;
  imprimir: (progreso?: (actual: number, total: number) => void) => Promise<void>;
};

export type MotorPdfProps = {
  obtenerUrl: (renovar: boolean) => Promise<string>;
  obtenerBytes?: () => Promise<Uint8Array>;
  cacheGuardado?: boolean;
  bytes?: number | null;
  sinRangos?: boolean;
  forzarRangos?: boolean;
  umbralCargaPorPartes?: number;
  paginaInicial?: number | null;
  onZoom?: (escala: number | "ancho") => void;
  onPaginas: (total: number) => void;
  onPagina: (n: number) => void;
  onBusqueda: (estado: EstadoBusqueda, actual: number, total: number) => void;
  onError: (mensaje: string) => void;
  onListo: () => void;
  onFase?: (fase: FaseVisorPdf) => void;
  onEstrategia?: (estrategia: EstrategiaPdf) => void;
  onProgresoDescarga?: (descargados: number, total: number) => void;
};

async function pedirRango(
  obtenerUrl: MotorPdfProps["obtenerUrl"],
  desde: number,
  hasta: number,
  signal: AbortSignal,
  eventos?: EventosPedidoArchivo,
) {
  return pedirArchivoVistaPrevia(obtenerUrl, { headers: { Range: `bytes=${desde}-${hasta - 1}` }, signal }, fetch, eventos);
}

async function tamanoArchivo(obtenerUrl: MotorPdfProps["obtenerUrl"], eventos: EventosPedidoArchivo): Promise<number | null> {
  const r = await pedirArchivoVistaPrevia(obtenerUrl, { method: "HEAD" }, fetch, eventos);
  const n = Number(r.headers.get("content-length"));
  return r.ok && n > 0 ? n : null;
}

function textoMb(bytes: number): string {
  return (bytes / (1024 * 1024)).toLocaleString("es-DO", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
}

export const MotorPdf = forwardRef<MotorPdfApi, MotorPdfProps>(function MotorPdf(props, ref) {
  const contenedor = useRef<HTMLDivElement>(null);
  const interior = useRef<HTMLDivElement>(null);
  const viewerRef = useRef<InstanceType<ViewerMod["PDFViewer"]> | null>(null);
  const busRef = useRef<InstanceType<ViewerMod["EventBus"]> | null>(null);
  const pdfRef = useRef<import("pdfjs-dist").PDFDocumentProxy | null>(null);
  const consulta = useRef("");
  const cb = useRef(props);
  cb.current = props;
  const [cargando, setCargando] = useState(true);
  const [mensajeCarga, setMensajeCarga] = useState("Preparando documento…");

  useImperativeHandle(ref, () => ({
    irAPagina: (n) => {
      const v = viewerRef.current;
      if (v && n >= 1 && n <= v.pagesCount) v.currentPageNumber = n;
    },
    buscar: (texto, op) => {
      const bus = busRef.current;
      const q = texto.trim();
      if (!bus) return;
      if (!q) {
        consulta.current = "";
        bus.dispatch("findbarclose", { source: null });
        cb.current.onBusqueda("inactiva", 0, 0);
        return;
      }
      const repetir = op?.repetir && q === consulta.current;
      consulta.current = q;
      bus.dispatch("find", {
        source: null,
        type: repetir ? "again" : "",
        query: q,
        caseSensitive: false,
        entireWord: false,
        highlightAll: true,
        findPrevious: !!op?.anterior,
        matchDiacritics: false,
      });
    },
    limpiarBusqueda: () => {
      consulta.current = "";
      busRef.current?.dispatch("findbarclose", { source: null });
    },
    establecerZoom: (escala) => {
      const v = viewerRef.current;
      if (v) v.currentScale = Math.min(4, Math.max(0.4, escala));
    },
    zoom: (accion) => {
      const v = viewerRef.current;
      if (!v) return;
      if (accion === "ancho") v.currentScaleValue = "page-width";
      else v.currentScale = Math.min(4, Math.max(0.4, v.currentScale * (accion === "mas" ? 1.2 : 1 / 1.2)));
    },
    imprimir: async (progreso) => {
      if (!pdfRef.current) throw new Error("El documento todavía no está listo para imprimir.");
      await imprimirDocumentoPdf(pdfRef.current, progreso);
    },
  }));

  useEffect(() => {
    let cancelado = false;
    const abortar = new AbortController();
    let observarTamano: ResizeObserver | null = null;
    let tarea: ReturnType<typeof pdfjs.getDocument> | null = null;
    let faseActual: FaseVisorPdf | "preparacion" = "preparacion";
    let inicioFase = performance.now();
    const inicioApertura = inicioFase;

    const marcarFase = (fase: FaseVisorPdf) => {
      const ahora = performance.now();
      console.debug("[visor] fase", {
        faseAnterior: faseActual,
        fase,
        msFaseAnterior: Math.round(ahora - inicioFase),
        msDesdeApertura: Math.round(ahora - inicioApertura),
      });
      faseActual = fase;
      inicioFase = ahora;
      setMensajeCarga(fase === "enlace" ? "Obteniendo enlace firmado…" : fase === "descarga" ? "Descargando documento…" : fase === "lectura" ? "Mostrando… · Leyendo PDF…" : "Mostrando… · Pintando primera página…");
      cb.current.onFase?.(fase);
    };
    const eventos: EventosPedidoArchivo = { alCambiarFase: marcarFase };
    const progreso = (descargados: number, total: number) => {
      if (cancelado) return;
      setMensajeCarga(total > 0 ? `Descargando ${textoMb(descargados)} de ${textoMb(total)} MB` : `Descargando ${textoMb(descargados)} MB…`);
      cb.current.onProgresoDescarga?.(descargados, total);
    };

    (async () => {
      try {
        const v = await cargarViewer();
        if (cancelado || !contenedor.current || !interior.current) return;
        const bus = new v.EventBus();
        const linkService = new v.PDFLinkService({ eventBus: bus, externalLinkTarget: v.LinkTarget.BLANK });
        const findController = new v.PDFFindController({ eventBus: bus, linkService });
        const viewer = new v.PDFViewer({
          container: contenedor.current,
          viewer: interior.current,
          eventBus: bus,
          linkService,
          findController,
          textLayerMode: 1,
          // El límite dependiente del área de pantalla activaba un lienzo reducido
          // a la mitad al ampliar. Render completo a DPR, acotado por píxeles.
          ...LIMITES_LIENZO_PDF,
          capCanvasAreaFactor: -1,
          enableDetailCanvas: false,
        });
        linkService.setViewer(viewer);
        viewerRef.current = viewer;
        busRef.current = bus;

        bus.on("scalechanging", (e: { scale: number; presetValue?: string }) => {
          cb.current.onZoom?.(e.presetValue === "page-width" ? "ancho" : e.scale);
        });
        observarTamano = new ResizeObserver(() => {
          if (viewer.pagesCount && viewer.currentScaleValue === "page-width") viewer.currentScaleValue = "page-width";
        });
        observarTamano.observe(contenedor.current);
        bus.on("pagesinit", () => {
          viewer.currentScaleValue = "page-width";
          const p = cb.current.paginaInicial;
          if (p && p >= 1 && p <= viewer.pagesCount) viewer.currentPageNumber = p;
        });
        let primeraPaginaLista = false;
        bus.on("pagerendered", (e: { error?: unknown }) => {
          if (e.error) {
            cb.current.onError(mensajeErrorPdf(e.error, "pintado"));
            setCargando(false);
            return;
          }
          if (primeraPaginaLista) return;
          primeraPaginaLista = true;
          console.debug("[visor] pintado", { msDesdeApertura: Math.round(performance.now() - inicioApertura), msLecturaYPintado: Math.round(performance.now() - inicioFase) });
          setCargando(false);
          cb.current.onListo();
        });
        bus.on("pagechanging", (e: { pageNumber: number }) => cb.current.onPagina(e.pageNumber));
        const informar = (e: { state?: number; matchesCount?: { current: number; total: number } }) => {
          const total = e.matchesCount?.total ?? 0;
          const actual = e.matchesCount?.current ?? 0;
          if (!consulta.current) return;
          const estado: EstadoBusqueda = e.state === v.FindState.PENDING
            ? "buscando"
            : e.state === v.FindState.NOT_FOUND
              ? "sin-resultados"
              : e.state === v.FindState.WRAPPED
                ? "vuelta"
                : total > 0
                  ? "encontrada"
                  : e.state === undefined
                    ? "buscando"
                    : "sin-resultados";
          cb.current.onBusqueda(estado, actual, total);
        };
        bus.on("updatefindcontrolstate", informar);
        bus.on("updatefindmatchescount", informar);

        const obtener = cb.current.obtenerUrl;
        let bytes = cb.current.bytes ?? null;
        let cache: Awaited<ReturnType<typeof abrirCachePdf>> = null;
        let clave = "";
        let version: ReturnType<typeof versionArchivoPdf> = null;
        let bytesCache: Uint8Array | null = null;
        if (cb.current.cacheGuardado && !cb.current.obtenerBytes) {
          // Revalidate both access and version on every open, including /visor.
          const { data: sesion } = await supabase.auth.getSession();
          const usuario = sesion.session?.user.id;
          if (usuario && puedeUsarCachePdf(usuario, !cb.current.cacheGuardado)) {
            let urlArchivo = "";
            const head = await pedirArchivoVistaPrevia(async (renovar) => {
              urlArchivo = await obtener(renovar);
              return urlArchivo;
            }, { method: "HEAD", cache: "no-store", signal: abortar.signal }, fetch, eventos).catch(() => null);
            if (head) {
              bytes = Number(head.headers.get("content-length")) || bytes;
              version = versionArchivoPdf(head);
              if (version) {
                cache = await abrirCachePdf();
                if (cache) {
                  clave = await claveCachePdf(usuario, urlArchivo);
                  bytesCache = await leerPdfCache(cache, clave, version);
                }
              }
            }
          }
        }
        const umbral = cb.current.umbralCargaPorPartes ?? UMBRAL_CARGA_POR_PARTES;
        if (!cb.current.obtenerBytes && !cb.current.sinRangos && (!bytes || bytes <= 0)) {
          bytes = await tamanoArchivo(obtener, eventos).catch(() => null);
        }
        // Worker propio de la misma versión; se retira cualquier lector ajeno antes de abrir.
        prepararPdfjs();
        const comun = { ...recursosPdfjs(), disableAutoFetch: true, rangeChunkSize: TAMANO_PARTE_PDF };

        if (bytesCache) {
          if (cancelado) return;
          console.debug("[visor] caché de PDF validada", { bytes: bytesCache.byteLength });
          cb.current.onEstrategia?.("completo");
          marcarFase("lectura");
          tarea = pdfjs.getDocument({ ...comun, data: bytesCache });
        } else if (cb.current.obtenerBytes) {
          cb.current.onEstrategia?.("completo");
          marcarFase("lectura");
          const data = await cb.current.obtenerBytes();
          if (cancelado) return;
          tarea = pdfjs.getDocument({ ...comun, data });
        } else {
          const usarRangos = !cb.current.sinRangos && Boolean(cb.current.forzarRangos || (bytes && bytes > umbral));
          cb.current.onEstrategia?.(usarRangos ? "partes" : "completo");
          if (!usarRangos) {
            const inicioDescarga = performance.now();
            const respuesta = await pedirArchivoVistaPrevia(obtener, { signal: abortar.signal, cache: "no-store" }, fetch, eventos);
            const data = await leerCuerpoCompleto(respuesta, progreso);
            if (cancelado) return;
            if (version) await guardarPdfCache(cache, clave, version, respuesta, data, performance.now() - inicioDescarga);
            if (cancelado) return;
            marcarFase("lectura");
            tarea = pdfjs.getDocument({ ...comun, data });
          } else {
            const total = bytes ?? 0;
            if (total <= 0) throw new Error("Descarga: no se pudo determinar el tamaño necesario para leer por partes.");
            const hasta = Math.min(total, BYTES_INICIALES_PDF);
            const primera = await pedirRango(obtener, 0, hasta, abortar.signal, eventos);
            const datos = await leerCuerpoCompleto(primera, progreso);
            if (cancelado) return;
            if (primera.status === 200) {
              cb.current.onEstrategia?.("completo");
              marcarFase("lectura");
              tarea = pdfjs.getDocument({ ...comun, data: datos });
            } else {
              if (!respuestaRangoValida(primera, 0, hasta, datos.byteLength)) {
                throw new Error("Descarga: el almacenamiento no confirmó correctamente la lectura parcial (se esperaba HTTP 206 y Content-Range). Reintenta con el archivo completo.");
              }
              marcarFase("lectura");
              class TransporteRangos extends pdfjs.PDFDataRangeTransport {
                requestDataRange(desde: number, hastaSolicitado: number) {
                  const limite = Math.min(hastaSolicitado, total);
                  pedirRango(obtener, desde, limite, abortar.signal)
                    .then(async (r) => {
                      const b = await leerCuerpoCompleto(r);
                      if (!respuestaRangoValida(r, desde, limite, b.byteLength)) {
                        throw new Error("Descarga: una lectura parcial no devolvió el intervalo solicitado. Reintenta con el archivo completo.");
                      }
                      return b;
                    })
                    .then((b) => { if (!cancelado) this.onDataRange(desde, b); })
                    .catch((e) => {
                      if (!cancelado && (e as Error).name !== "AbortError") {
                        cb.current.onError(mensajeErrorPdf(e, "descarga"));
                        setCargando(false);
                      }
                    });
                }
                abort() { abortar.abort(); }
              }
              tarea = pdfjs.getDocument({ ...comun, range: new TransporteRangos(total, datos) });
            }
          }
        }
        const pdf = await tarea.promise;
        if (cancelado) {
          void pdf.destroy();
          return;
        }
        pdfRef.current = pdf;
        cb.current.onPaginas(pdf.numPages);
        marcarFase("pintado");
        viewer.setDocument(pdf);
        linkService.setDocument(pdf, null);
      } catch (e) {
        if (cancelado) return;
        const msg = e instanceof Error ? e.message : String(e);
        console.error("[visor] no se pudo abrir el PDF", { fase: faseActual, msg });
        cb.current.onError(mensajeErrorPdf(e, faseActual === "preparacion" ? "lectura" : faseActual));
        setCargando(false);
      }
    })();

    return () => {
      cancelado = true;
      abortar.abort();
      observarTamano?.disconnect();
      void tarea?.destroy();
      pdfRef.current = null;
      viewerRef.current?.cleanup?.();
      viewerRef.current = null;
      busRef.current = null;
    };
  }, []);

  return (
    <div className="relative h-full w-full bg-muted/40">
      <div ref={contenedor} className="absolute inset-0 overflow-auto" tabIndex={0} aria-label="Páginas del documento">
        <div ref={interior} className="pdfViewer" />
      </div>
      {cargando && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center px-4 text-center text-[13px] text-muted-foreground" role="status" aria-live="polite">
          {mensajeCarga}
        </div>
      )}
    </div>
  );
});

export default MotorPdf;
