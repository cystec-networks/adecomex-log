import { useCallback, useEffect, useRef, useState } from "react";
import { iniciarTareaLarga } from "@/lib/sesion-inactividad";
import { CheckCircle2, ChevronDown, ChevronUp, Info, Loader2, Maximize, Minimize, RotateCw, Save, XCircle } from "lucide-react";
import { toast } from "@/lib/avisos";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { DocumentoGeneradoVistaPrevia } from "@/components/documento-vista-previa";
import { copiarBytesPdf, mensajeErrorGeneracion } from "@/lib/pdf-generado";
import { programarPrecargaVisorPdf } from "@/components/normativa/visor-pdf";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export type ProgresoPaquete = (actual: number, total: number, nombre: string) => void;

/** Resultado de armar un paquete en memoria; nada se guarda hasta llamar a `guardar`. */
export type PaqueteArmado = {
  titulo: string;
  nombre: string;
  bytes: Uint8Array | null;
  incluidos: string[];
  faltantes: string[];
  noAplica?: string[];
  /** Motivo por el que no se puede guardar (faltantes obligatorios). */
  bloqueo?: string;
  avisos?: string[];
  guardar?: () => Promise<{ avisoPapelera: string | null }>;
};

export function usePaqueteVistaPrevia(expedienteId: string) {
  const qc = useQueryClient();
  const opcionesNumero = { queryKey: ["paquete-numero", expedienteId], queryFn: async () => {
    const { data, error } = await supabase.from("expedientes").select("numero").eq("id", expedienteId).single();
    if (error) throw new Error("No se pudo consultar el número del Expediente. Revisa la conexión.");
    return data.numero;
  } };
  const { data: numero } = useQuery(opcionesNumero);
  useEffect(() => { programarPrecargaVisorPdf(); }, []);
  const [abierto, setAbierto] = useState(false);
  const [generando, setGenerando] = useState(false);
  const [progreso, setProgreso] = useState<{ actual: number; total: number; nombre: string } | null>(null);
  // Los bytes (hasta decenas de MB) quedan fuera del estado de React: así las herramientas de
  // inspección no recorren el arreglo en cada render (bloqueaba la página ~12 s con 11 MB).
  const [paqueteVisible, setPaqueteVisible] = useState<(Omit<PaqueteArmado, "bytes"> & { tieneBytes: boolean; tamano: number }) | null>(null);
  const bytesRef = useRef<Uint8Array | null>(null);
  const setPaquete = (p: PaqueteArmado | null) => {
    bytesRef.current = p?.bytes ?? null;
    if (!p) { setPaqueteVisible(null); return; }
    const { bytes, ...resto } = p;
    setPaqueteVisible({ ...resto, tieneBytes: !!bytes, tamano: bytes?.byteLength ?? 0 });
  };
  const [error, setError] = useState<string | null>(null);
  const secuencia = useRef(0);

  const generar = useCallback(async (fn: (progreso: ProgresoPaquete) => Promise<PaqueteArmado>) => {
    try { await qc.ensureQueryData(opcionesNumero); }
    catch (e) { toast.error(mensajeErrorGeneracion(e)); return; }
    const actual = ++secuencia.current;
    setAbierto(true); setGenerando(true); setPaquete(null); setError(null); setProgreso(null);
    const inicio = performance.now();
    const terminarTarea = iniciarTareaLarga();
    try {
      const res = await fn((a, t, n) => { if (actual === secuencia.current) setProgreso({ actual: a, total: t, nombre: n }); });
      if (actual !== secuencia.current) return;
      console.debug("[paquete] armado", { ms: Math.round(performance.now() - inicio), bytes: res.bytes?.byteLength ?? 0 });
      setPaquete(res);
    } catch (motivo) {
      if (actual === secuencia.current) setError(`No se pudo generar el paquete: ${mensajeErrorGeneracion(motivo)}`);
    } finally {
      terminarTarea();
      if (actual === secuencia.current) setGenerando(false);
    }
  }, [qc, expedienteId]);

  const cerrar = useCallback(() => {
    secuencia.current += 1;
    setAbierto(false); setGenerando(false); setPaquete(null); setError(null); setProgreso(null);
  }, []);

  const leerBytes = useCallback(() => bytesRef.current, []);
  return { abierto, generando, progreso, paquete: paqueteVisible, leerBytes, error, generar, cerrar, numero };
}

function descargarBytes(bytes: Uint8Array, nombre: string) {
  const url = URL.createObjectURL(new Blob([bytes as BlobPart], { type: "application/pdf" }));
  const a = document.createElement("a"); a.href = url; a.download = nombre; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}

export function PaqueteVistaPreviaDialog({ estado, titulo, expedienteId, onReintentar, onGuardado, accionesFaltantes }: {
  estado: ReturnType<typeof usePaqueteVistaPrevia>;
  titulo: string;
  expedienteId: string;
  onReintentar: () => void;
  onGuardado?: () => void;
  accionesFaltantes?: (nombre: string) => React.ReactNode;
}) {
  const { abierto, generando, progreso, paquete, error, cerrar, leerBytes } = estado;
  const [resumenAbierto, setResumenAbierto] = useState(false);
  const [pantallaCompleta, setPantallaCompleta] = useState(false);
  useEffect(() => {
    setResumenAbierto(Boolean(paquete?.faltantes.length));
  }, [paquete]);
  useEffect(() => { if (!abierto) setPantallaCompleta(false); }, [abierto]);
  const [guardando, setGuardando] = useState(false);
  const [cargandoFaltante, setCargandoFaltante] = useState(false);
  useEffect(() => {
    const abrirCarga = (event: Event) => {
      if ((event as CustomEvent<{ expedienteId: string }>).detail?.expedienteId === expedienteId) setCargandoFaltante(true);
    };
    const cerrarCarga = (event: Event) => {
      if ((event as CustomEvent<{ expedienteId: string }>).detail?.expedienteId === expedienteId) setCargandoFaltante(false);
    };
    window.addEventListener("paquete-cargar-documento", abrirCarga);
    window.addEventListener("paquete-carga-cerrada", cerrarCarga);
    return () => { window.removeEventListener("paquete-cargar-documento", abrirCarga); window.removeEventListener("paquete-carga-cerrada", cerrarCarga); };
  }, [expedienteId]);

  const guardar = async () => {
    const bytes = leerBytes();
    if (!bytes || !paquete?.guardar) return;
    setGuardando(true);
    try {
      const { avisoPapelera } = await paquete.guardar();
      descargarBytes(bytes, paquete.nombre);
      if (avisoPapelera) toast.warning(avisoPapelera, { duration: 10000 });
      else toast.success("Paquete guardado en Documentos y descargado");
      onGuardado?.();
      cerrar();
    } catch (e) {
      toast.error(`No se pudo guardar el paquete: ${mensajeErrorGeneracion(e)}`, { duration: 10000 });
    } finally { setGuardando(false); }
  };

  return (
    <Dialog open={abierto} modal={!cargandoFaltante} onOpenChange={(o) => { if (!o && !guardando && !cargandoFaltante) cerrar(); }}>
      <DialogContent data-paquete-visor className={cargandoFaltante ? "hidden" : `flex h-[92dvh] w-[92vw] max-w-none flex-col gap-0 overflow-hidden p-0 ${pantallaCompleta ? "h-[100dvh] w-[100vw] rounded-none" : ""}`} onInteractOutside={(e) => { if (cargandoFaltante) e.preventDefault(); }} aria-describedby={undefined}>
        <DialogHeader className="shrink-0 border-b px-5 py-2 pr-12">
          <div className="flex min-w-0 items-center gap-2">
            <DialogTitle className="min-w-0 flex-1 break-words text-[14px]">{paquete?.titulo ?? `${titulo} · ${estado.numero}`}</DialogTitle>
            <Button type="button" size="icon-sm" variant="ghost" aria-label={pantallaCompleta ? "Restaurar tamaño" : "Pantalla completa"} onClick={() => setPantallaCompleta((v) => !v)}>{pantallaCompleta ? <Minimize /> : <Maximize />}</Button>
          </div>
        </DialogHeader>
        {paquete && (
          <div className={`max-h-[30dvh] shrink-0 overflow-y-auto border-b px-5 py-1 text-[12px] ${paquete.faltantes.length ? "border-amber-500 bg-amber-50 text-amber-950 dark:bg-amber-950/40 dark:text-amber-100" : "bg-muted/40"}`} role="status">
            <button type="button" className="flex w-full items-center gap-2 py-1 text-left font-medium" aria-expanded={resumenAbierto} onClick={() => setResumenAbierto((v) => !v)}>
              {resumenAbierto ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
              {paquete.incluidos.length} incluidos · {paquete.faltantes.length} faltan
              {!!paquete.avisos?.length && <Info className="h-3.5 w-3.5 text-muted-foreground" aria-hidden="true" />}
            </button>
            {resumenAbierto && <>
            {paquete.bloqueo && <p className="mb-1.5 font-medium text-destructive">{paquete.bloqueo}</p>}
            <div className="grid gap-x-6 gap-y-1 sm:grid-cols-2">
              <div className="min-w-0">
                <p className="font-medium">Incluidos ({paquete.incluidos.length})</p>
                <ul className="space-y-0.5">{paquete.incluidos.map((d) => <li key={d} className="flex items-start gap-1"><CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-green-600" /><span className="min-w-0 break-words">{d}</span></li>)}</ul>
              </div>
              <div className="min-w-0">
                <p className="font-medium">Faltan ({paquete.faltantes.length})</p>
                {paquete.faltantes.length
                  ? <ul className="space-y-0.5">{paquete.faltantes.map((d) => <li key={d} className="flex flex-wrap items-start gap-1"><XCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600" /><span className="min-w-0 break-words">{d}</span>{accionesFaltantes?.(d)}</li>)}</ul>
                  : <p className="text-muted-foreground">Ninguno</p>}
              </div>
            </div>
            {!!paquete.noAplica?.length && <p className="mt-1 text-muted-foreground">No aplica: {paquete.noAplica.join(" · ")}</p>}
            {paquete.avisos?.map((a) => <p key={a} className="mt-1.5 flex items-start gap-1.5 text-muted-foreground"><Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />{a}</p>)}
            </>}
          </div>
        )}
        <div className="flex min-h-0 min-w-0 flex-1 flex-col bg-muted/30">
          {generando && (
            <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-2 px-5 text-center text-[13px] text-muted-foreground" role="status">
              <span className="inline-flex items-center gap-2"><Loader2 className="h-4 w-4 animate-spin" />Generando paquete…</span>
              {progreso && (
                <>
                  <span>Documento {progreso.actual} de {progreso.total}: {progreso.nombre}</span>
                  <div className="h-1.5 w-64 max-w-full overflow-hidden rounded bg-muted"><div className="h-full bg-primary transition-all" style={{ width: `${Math.round((progreso.actual / Math.max(progreso.total, 1)) * 100)}%` }} /></div>
                </>
              )}
            </div>
          )}
          {!generando && error && (
            <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-4 px-5 py-6 text-center text-[13px]" role="alert">
              <p className="max-w-2xl">{error}</p>
              <Button type="button" variant="outline" size="sm" onClick={onReintentar}><RotateCw className="mr-1 h-4 w-4" />Reintentar</Button>
            </div>
          )}
          {!generando && !error && paquete?.tieneBytes && (
            <DocumentoGeneradoVistaPrevia
              key={`${paquete.nombre}-${paquete.tamano}`}
              nombre={paquete.nombre}
              titulo={paquete.titulo}
              obtenerBytes={async () => { const b = leerBytes(); if (!b) throw new Error("El paquete ya no está en memoria; vuelve a generarlo."); return copiarBytesPdf(b); }}
              visorInterno
              barraUnica
              expedienteId={expedienteId}
            />
          )}
          {!generando && !error && paquete && !paquete.tieneBytes && (
            <div className="flex min-h-0 flex-1 items-center justify-center px-5 text-center text-[13px] text-muted-foreground">No se generó vista previa. Carga los documentos que faltan y vuelve a generar.</div>
          )}
        </div>
        <DialogFooter className="shrink-0 gap-2 border-t px-5 py-2">
          <Button size="sm" variant="outline" onClick={cerrar} disabled={guardando}>Descartar</Button>
          {!generando && !!paquete?.faltantes.length && <Button size="sm" variant="outline" onClick={onReintentar}>Revisar documentos de nuevo</Button>}
          <Button size="sm" onClick={guardar} disabled={guardando || generando || !paquete?.tieneBytes || !paquete.guardar || !!paquete.bloqueo}>
            {guardando ? <Loader2 className="mr-1 h-4 w-4 animate-spin" /> : <Save className="mr-1 h-4 w-4" />}Guardar y descargar
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
