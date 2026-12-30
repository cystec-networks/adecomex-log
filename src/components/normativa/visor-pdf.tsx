// Visor PDF integrado genérico: cabecera con búsqueda de texto, navegación por
// páginas y zoom, área de páginas (pdf.js por partes) y pie con «Descargar
// original». Lo usan la «Base normativa» y los avisos PDF de «Novedades».
import { lazy, Suspense, useEffect, useRef, useState, type ReactNode } from "react";
import { esDiscrepanciaVersionPdf } from "@/lib/pdfjs-version";
import { recargarPorModuloDesactualizado } from "@/lib/modulos-dinamicos";
import { ChevronDown, ChevronLeft, ChevronRight, ChevronUp, Download, ExternalLink, Loader2, Maximize2, Printer, Search, X, ZoomIn, ZoomOut } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import type { EstadoBusqueda, MotorPdfApi } from "./visor-pdf-motor";
import { importarModuloConReintento } from "@/lib/modulos-dinamicos";
import type { EstrategiaPdf, FaseVisorPdf } from "@/lib/documento-vista-previa";

const MotorPdf = lazy(() => importarModuloConReintento(() => import("./visor-pdf-motor")));
const MotorPdfSimple = lazy(() => importarModuloConReintento(() => import("./visor-pdf-simple")));

let precarga: Promise<unknown> | null = null;
/** Calienta ambos motores y pdf_viewer sin abrir archivos ni bloquear la pantalla. */
export function precargarVisorPdf(): Promise<unknown> {
  if (typeof window === "undefined") return Promise.resolve();
  if (!precarga) {
    precarga = Promise.all([
      import("./visor-pdf-motor").then((modulo) => modulo.precargarMotorPdf()),
      import("./visor-pdf-simple"),
    ]).catch((error) => {
      precarga = null;
      throw error;
    });
  }
  return precarga;
}

export function programarPrecargaVisorPdf() {
  if (typeof window === "undefined") return;
  const iniciar = () => { void precargarVisorPdf().catch(() => undefined); };
  const idle = (window as unknown as { requestIdleCallback?: (callback: () => void) => number }).requestIdleCallback;
  if (idle) idle.call(window, iniciar);
  else globalThis.setTimeout(iniciar, 300);
}

export type VisorPdfProps = {
  /** Identifica el archivo cargado; `null` mientras no hay archivo listo. */
  claveArchivo: string | null;
  obtenerUrl: (renovar: boolean) => Promise<string>;
  obtenerBytes?: () => Promise<Uint8Array>;
  cacheGuardado?: boolean;
  modoSimple?: boolean;
  bytes?: number | null;
  /** Archivo completo en memoria (URL local): se abre sin pedir partes. */
  sinRangos?: boolean;
  forzarRangos?: boolean;
  umbralCargaPorPartes?: number;
  onFase?: (fase: FaseVisorPdf) => void;
  onEstrategia?: (estrategia: EstrategiaPdf) => void;
  onProgresoDescarga?: (descargados: number, total: number) => void;
  paginasIniciales?: number | null;
  pagina?: number | null;
  /** Se está preparando el archivo (antes de que el motor pueda abrirlo). */
  cargando?: boolean;
  mensajeCargando?: string;
  /** Error que impide mostrar el documento. */
  errorCarga?: ReactNode | null;
  onDescargar?: () => void;
  /** Paquetes: todas las herramientas en una sola barra, sin pie adicional. */
  barraUnica?: boolean;
  onAbrir?: () => void;
  descargando?: boolean;
  /** Acciones adicionales del pie (p. ej. «Abrir en el sitio oficial»). */
  extraPie?: ReactNode;
  onCerrar?: () => void;
  className?: string;
  onError?: (mensaje: string) => void;
  onListo?: () => void;
};

export function VisorPdf({
  claveArchivo,
  obtenerUrl,
  obtenerBytes,
  cacheGuardado,
  modoSimple = false,
  bytes,
  sinRangos,
  forzarRangos,
  umbralCargaPorPartes,
  onFase,
  onEstrategia,
  onProgresoDescarga,
  paginasIniciales,
  pagina,
  cargando,
  mensajeCargando = "Cargando documento…",
  errorCarga,
  onDescargar,
  barraUnica = false,
  onAbrir,
  descargando,
  extraPie,
  onCerrar,
  className,
  onError,
  onListo,
}: VisorPdfProps) {
  const motor = useRef<MotorPdfApi>(null);
  const [zoomTexto, setZoomTexto] = useState("ancho");
  const [total, setTotal] = useState<number | null>(paginasIniciales ?? null);
  const [actual, setActual] = useState<number>(pagina ?? 1);
  const [paginaTexto, setPaginaTexto] = useState(String(pagina ?? 1));
  const [error, setError] = useState<string | null>(null);
  // Visor y lector de PDF de versiones distintas: se recarga una vez antes de mostrar el error.
  // Quien recibe `onError` (vista previa de documentos) decide la recarga para conservar el documento.
  const alErrorMotor = (mensaje: string) => {
    if (esDiscrepanciaVersionPdf(mensaje)) {
      if (onError) { onError(mensaje); return; }
      if (recargarPorModuloDesactualizado()) return;
    }
    setError(mensaje);
    onError?.(mensaje);
  };
  const [listo, setListo] = useState(false);
  const [busqueda, setBusqueda] = useState("");
  const [resultado, setResultado] = useState<{ estado: EstadoBusqueda; actual: number; total: number }>({
    estado: "inactiva",
    actual: 0,
    total: 0,
  });
  const [impresion, setImpresion] = useState<string | null>(null);

  const imprimir = async () => {
    if (!motor.current) return;
    setImpresion("Preparando impresión…");
    try {
      await motor.current.imprimir((pagina, totalPaginas) => setImpresion(`Preparando página ${pagina} de ${totalPaginas}…`));
    } catch (error) {
      setImpresion(null);
      setError(`No se pudo imprimir: ${error instanceof Error ? error.message : "error desconocido"}`);
      return;
    }
    setImpresion(null);
  };

  // Una cita nueva sobre el documento ya abierto salta a su página.
  useEffect(() => {
    if (pagina && listo) motor.current?.irAPagina(pagina);
  }, [pagina, listo]);

  useEffect(() => setPaginaTexto(String(actual)), [actual]);

  const irA = (n: number) => {
    if (!total) return;
    const p = Math.min(total, Math.max(1, Math.round(n)));
    motor.current?.irAPagina(p);
    setPaginaTexto(String(p));
  };

  const textoResultado =
    resultado.estado === "buscando"
      ? "Buscando…"
      : resultado.estado === "sin-resultados"
        ? "Sin resultados"
        : resultado.total > 0
          ? `${resultado.actual} de ${resultado.total}${resultado.estado === "vuelta" ? " · desde el inicio" : ""}`
          : "";

  return (
    <div className={cn("flex min-h-0 flex-col", className)}>
      <div data-barra-visor className={cn("shrink-0 flex items-center gap-x-2 gap-y-1 border-b px-3 py-1.5", barraUnica ? "overflow-x-auto" : "flex-wrap")}>
        <form
          className={cn("flex items-center gap-1", barraUnica ? "min-w-[170px] flex-1" : "min-w-0 basis-full lg:basis-auto lg:flex-1")}
          onSubmit={(e) => {
            e.preventDefault();
            motor.current?.buscar(busqueda, { repetir: true });
          }}
        >
          <div className="relative min-w-0 flex-1">
            <Search className="absolute left-2 top-2 h-4 w-4 text-muted-foreground" />
            <Input
              value={busqueda}
              onChange={(e) => {
                setBusqueda(e.target.value);
                motor.current?.buscar(e.target.value);
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter" && e.shiftKey) {
                  e.preventDefault();
                  motor.current?.buscar(busqueda, { repetir: true, anterior: true });
                }
              }}
              placeholder="Buscar en el documento…"
              aria-label="Buscar en el documento"
              className="h-8 pl-8 pr-7 text-[13px]"
              disabled={!listo || modoSimple}
            />
            {busqueda && (
              <button
                type="button"
                className="absolute right-1.5 top-1.5 rounded p-0.5 text-muted-foreground hover:text-foreground"
                aria-label="Borrar búsqueda"
                onClick={() => {
                  setBusqueda("");
                  motor.current?.buscar("");
                }}
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>
          <Button
            type="button"
            size="icon"
            variant="ghost"
            className="h-8 w-8"
            title="Resultado anterior (Mayús + Intro)"
            aria-label="Resultado anterior"
            disabled={!busqueda.trim() || !listo || modoSimple}
            onClick={() => motor.current?.buscar(busqueda, { repetir: true, anterior: true })}
          >
            <ChevronUp className="h-4 w-4" />
          </Button>
          <Button
            type="submit"
            size="icon"
            variant="ghost"
            className="h-8 w-8"
            title="Resultado siguiente (Intro)"
            aria-label="Resultado siguiente"
            disabled={!busqueda.trim() || !listo || modoSimple}
          >
            <ChevronDown className="h-4 w-4" />
          </Button>
          <span
            className={cn(
              barraUnica ? "sr-only" : "hidden min-w-[5.5rem] whitespace-nowrap text-[12px] text-muted-foreground sm:inline",
              resultado.estado === "sin-resultados" && "text-destructive",
            )}
            aria-live="polite"
          >
            {busqueda.trim() ? textoResultado : ""}
          </span>
        </form>

        <div className={cn("flex items-center gap-1", barraUnica ? "shrink-0" : "max-w-full flex-wrap")}>
          <Button
            size="icon"
            variant="ghost"
            className="h-8 w-8"
            aria-label="Página anterior"
            disabled={!listo || actual <= 1}
            onClick={() => irA(actual - 1)}
          >
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <form
            className="flex items-center gap-1 text-[12px]"
            onSubmit={(e) => {
              e.preventDefault();
              const n = Number.parseInt(paginaTexto, 10);
              if (Number.isFinite(n)) irA(n);
              else setPaginaTexto(String(actual));
            }}
          >
            <span className={barraUnica ? "sr-only" : "text-muted-foreground"}>Página</span>
            <Input
              value={paginaTexto}
              onChange={(e) => setPaginaTexto(e.target.value.replace(/\D/g, ""))}
              onBlur={() => setPaginaTexto(String(actual))}
              inputMode="numeric"
              aria-label="Ir a la página"
              className="h-8 w-14 px-1 text-center text-[13px]"
              disabled={!listo}
            />
            <span className="whitespace-nowrap text-muted-foreground">de {total ?? "…"}</span>
          </form>
          <Button
            size="icon"
            variant="ghost"
            className="h-8 w-8"
            aria-label="Página siguiente"
            disabled={!listo || !total || actual >= total}
            onClick={() => irA(actual + 1)}
          >
            <ChevronRight className="h-4 w-4" />
          </Button>
          <span className="mx-1 h-5 w-px bg-border" />
          <Button size="icon" variant="ghost" className="h-8 w-8" aria-label="Reducir" disabled={!listo} onClick={() => motor.current?.zoom("menos")}>
            <ZoomOut className="h-4 w-4" />
          </Button>
          <Button size="icon" variant="ghost" className="h-8 w-8" aria-label="Ampliar" disabled={!listo} onClick={() => motor.current?.zoom("mas")}>
            <ZoomIn className="h-4 w-4" />
          </Button>
          <Button
            size="icon"
            variant="ghost"
            className="h-8 w-8"
            title="Ajustar al ancho"
            aria-label="Ajustar al ancho"
            disabled={!listo}
            onClick={() => { setZoomTexto("ancho"); motor.current?.zoom("ancho"); }}
          >
            <Maximize2 className="h-4 w-4" />
          </Button>
          {barraUnica && <>
            <select aria-label="Zoom del documento" className="h-8 w-[100px] rounded border bg-background px-1 text-[12px]" value={zoomTexto} disabled={!listo} onChange={(e) => {
              setZoomTexto(e.target.value);
              if (e.target.value === "ancho") motor.current?.zoom("ancho");
              else motor.current?.establecerZoom(Number(e.target.value) / 100);
            }}>
              <option value="ancho">Al ancho</option>
              {!["ancho", "100", "125", "150", "200"].includes(zoomTexto) && <option value={zoomTexto}>{zoomTexto} %</option>}
              {[100, 125, 150, 200].map((n) => <option key={n} value={n}>{n} %</option>)}
            </select>
            <span className="mx-1 h-5 w-px bg-border" />
            <Button size="icon-sm" variant="ghost" aria-label="Imprimir" disabled={!listo || !!impresion} onClick={() => void imprimir()}>{impresion ? <Loader2 className="animate-spin" /> : <Printer />}</Button>
            {onDescargar && <Button size="icon-sm" variant="ghost" aria-label="Descargar original" onClick={onDescargar} disabled={!claveArchivo || !!errorCarga || descargando}>{descargando ? <Loader2 className="animate-spin" /> : <Download />}</Button>}
            {onAbrir && <Button size="icon-sm" variant="ghost" aria-label="Abrir en pestaña nueva" onClick={onAbrir}><ExternalLink /></Button>}
            {impresion && <span className="sr-only" role="status">{impresion}</span>}
          </>}
        </div>
      </div>

      <div className="relative min-h-0 flex-1">
        {cargando && (
          <div className="flex h-full items-center justify-center gap-2 text-[13px] text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin" /> {mensajeCargando}
          </div>
        )}
        {!cargando && errorCarga && (
          <div className="flex h-full items-center justify-center px-6 text-center text-[13px] text-destructive">
            {errorCarga}
          </div>
        )}
        {error && (
          <div className="absolute inset-x-0 top-0 z-10 border-b bg-destructive/10 px-4 py-2 text-[12px] text-destructive">
            {error}
          </div>
        )}
        {!cargando && !errorCarga && !error && claveArchivo && (
          <Suspense
            fallback={
              <div className="flex h-full items-center justify-center gap-2 text-[13px] text-muted-foreground">
                <Loader2 className="h-4 w-4 animate-spin" /> Mostrando…
              </div>
            }
          >
            {modoSimple ? <MotorPdfSimple
              key={claveArchivo}
              ref={motor}
              obtenerUrl={obtenerUrl}
              {...(obtenerBytes ? { obtenerBytes } : {})}
              onZoom={(n) => setZoomTexto(n === "ancho" ? "ancho" : String(Math.round(n * 100)))}
              onPaginas={setTotal}
              onPagina={setActual}
              onError={alErrorMotor}
              onListo={() => { setListo(true); onListo?.(); }}
              onFase={onFase}
            /> : <MotorPdf
              key={claveArchivo}
              ref={motor}
              obtenerUrl={obtenerUrl}
              {...(obtenerBytes ? { obtenerBytes } : {})}
              cacheGuardado={cacheGuardado}
              bytes={bytes}
              sinRangos={sinRangos}
              forzarRangos={forzarRangos}
              umbralCargaPorPartes={umbralCargaPorPartes}
              onFase={onFase}
              onEstrategia={onEstrategia}
              onProgresoDescarga={onProgresoDescarga}
              paginaInicial={pagina}
              onZoom={(n) => setZoomTexto(n === "ancho" ? "ancho" : String(Math.round(n * 100)))}
              onPaginas={setTotal}
              onPagina={setActual}
              onBusqueda={(estado, a, t) => setResultado({ estado, actual: a, total: t })}
              onError={alErrorMotor}
              onListo={() => { setListo(true); onListo?.(); }}
            />}
          </Suspense>
        )}
      </div>

      {!barraUnica && <div data-pie-visor className="flex flex-wrap items-center justify-between gap-2 border-t px-4 py-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" size="sm" onClick={() => void imprimir()} disabled={!listo || !!impresion}>
            {impresion ? <Loader2 className="mr-1 h-4 w-4 animate-spin" /> : <Printer className="mr-1 h-4 w-4" />}
            {impresion || "Imprimir"}
          </Button>
          {onDescargar && (
            <Button variant="outline" size="sm" onClick={onDescargar} disabled={!claveArchivo || !!errorCarga || descargando}>
              {descargando ? <Loader2 className="mr-1 h-4 w-4 animate-spin" /> : <Download className="mr-1 h-4 w-4" />}
              Descargar original
            </Button>
          )}
          {extraPie}
        </div>
        {onCerrar && (
          <Button size="sm" onClick={onCerrar}>
            Cerrar
          </Button>
        )}
      </div>}
    </div>
  );
}
