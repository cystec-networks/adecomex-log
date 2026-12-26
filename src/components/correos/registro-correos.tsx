import { useEffect, useMemo, useState } from "react";
import { Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Clock, Eye, FilePlus2, Info, ListChecks, Loader2, Paperclip, Replace, Trash2, X } from "lucide-react";
import { DocumentoPreviewButton } from "@/components/documento-preview-dialog";
import { nombreOriginalVistaPrevia } from "@/lib/documento-vista-previa";
import { avisoInformativoCorreo, motivoSinAvisoInformativo } from "@/lib/correo-cliente";
import { toast } from "@/lib/avisos";
import { supabase } from "@/integrations/supabase/client";
import { TarjetaTabla, ContenidoTabla, ZonaTabla, BarraTabla } from "@/components/tabla-zona";
import { ColumnasTablaMenu, useColumnasTabla } from "@/components/tabla-columnas";
import { BotonResumenTabla, CuerpoResumenTabla, useResumenTabla } from "@/components/tabla-resumen";
import type { ColumnaTabla } from "@/lib/tabla-columnas";
import { useCurrentUser } from "@/lib/auth-hooks";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { Checkbox } from "@/components/ui/checkbox";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { DESCARTE_BREVE, type CategoriaDescarte } from "@/lib/correo-expediente";
import {
  DIAS_ADJUNTOS_DESCARTADOS, DIAS_REGISTRO_DESCARTADOS, RESULTADO_CORREO, conflictosPendientes, correoAtascado, diasRestantes, prioridadDescarte, registroCorreos,
  type CorreoRecibido,
} from "@/lib/correos-recibidos";
import { SimularLimpieza } from "@/components/correos/simular-limpieza";
import { crearSolicitudDesdeCorreo, procesarColaCorreosAhora, quitarCorreosDelRegistro, resolverConflictoCorreo } from "@/lib/correos-recibidos.functions";
import { textoCola } from "@/lib/correos-cola";

const FILTROS = [
  { id: "principal", etiqueta: "Errores + Creadas + Adjuntadas" },
  { id: "error", etiqueta: "Errores" },
  { id: "en_cola", etiqueta: "En cola (IA)" },
  { id: "creada", etiqueta: "Creadas" },
  { id: "adjuntada", etiqueta: "Adjuntadas a Expediente" },
  { id: "descartada", etiqueta: "Descartadas" },
] as const;

const TONO: Record<string, string> = {
  ok: "bg-[var(--success)]/15 text-[var(--success)] border-transparent",
  info: "bg-[var(--info)]/15 text-[var(--info)] border-transparent",
  aviso: "bg-[var(--warning)]/25 text-[var(--warning-foreground)] border-transparent",
  error: "bg-destructive/15 text-destructive border-transparent",
};

const GRUPO_DESCARTE = ["Con PDF (remitente no ignorado)", "Sin PDF", "Remitentes ignorados"] as const;

const fechaHora = (s: string) => new Date(s).toLocaleString("es-DO", { timeZone: "America/Santo_Domingo", dateStyle: "short", timeStyle: "short" });
const dias = (n: number) => (n === 0 ? "hoy" : `en ${n} día${n === 1 ? "" : "s"}`);

function Retencion({ c }: { c: CorreoRecibido }) {
  const respaldo = Array.isArray(c.adjuntos_respaldo) ? c.adjuntos_respaldo.length : 0;
  const linea = diasRestantes(c.descartado_en, DIAS_REGISTRO_DESCARTADOS);
  const adj = diasRestantes(c.descartado_en, DIAS_ADJUNTOS_DESCARTADOS);
  if (linea == null) return null;
  return (
    <div className="text-[11px] text-muted-foreground flex items-start gap-1">
      <Clock className="h-3 w-3 mt-0.5 shrink-0" />
      <span>
        {c.adjuntos_borrados_en ? "Adjuntos borrados. " : respaldo > 0 && adj != null ? `Adjuntos se borran ${dias(adj)}. ` : ""}
        Se quita del registro {dias(linea)}.
      </span>
    </div>
  );
}

/** Remitente/Asunto y Destino (enlace o «Crear solicitud») siempre a la vista; el resto lo elige cada persona. */
const COLUMNAS = [
  { id: "intento", etiqueta: "Último intento" },
  { id: "remitente", etiqueta: "Remitente / Asunto", fija: true },
  { id: "resultado", etiqueta: "Resultado" },
  { id: "motivo", etiqueta: "Motivo" },
  { id: "intentos", etiqueta: "Intentos" },
  { id: "destino", etiqueta: "Destino", fija: true },
] as const satisfies readonly ColumnaTabla[];

/** Auditoría: cada correo entregado por el script con su resultado, para comprobar que ninguno se pierde. */
export function RegistroCorreos({ filtroInicial, correoDestacado }: { filtroInicial?: string; correoDestacado?: string }) {
  const [filtro, setFiltro] = useState<string>(correoDestacado ? "enlazado" : FILTROS.some((f) => f.id === filtroInicial) ? filtroInicial! : "principal");
  const [seleccion, setSeleccion] = useState<Set<string>>(new Set());
  const [confirmarQuitar, setConfirmarQuitar] = useState(false);
  const { user: usuarioActual } = useCurrentUser();
  const columnas = useColumnasTabla(usuarioActual?.id, "correos-registro", COLUMNAS);
  const { ve } = columnas;
  const notaTabla = useResumenTabla(usuarioActual?.id, "correos-registro");
  useEffect(() => { if (filtroInicial || correoDestacado) document.getElementById("registro-correos")?.scrollIntoView({ block: "start" }); }, [filtroInicial, correoDestacado]);
  useEffect(() => { setSeleccion(new Set()); }, [filtro]);
  const { data = [], isLoading, isError } = useQuery({ queryKey: ["registro-correos", filtro, correoDestacado], refetchInterval: 60_000,
    queryFn: async () => {
      if (filtro !== "enlazado" || !correoDestacado) return registroCorreos(supabase, filtro);
      const { data: fila, error } = await supabase.from("correos_recibidos").select("*").eq("id", correoDestacado).maybeSingle();
      if (error) throw error;
      return (fila ? [fila] : []) as Awaited<ReturnType<typeof registroCorreos>>;
    },
  });
  const qc = useQueryClient();
  const refrescar = () => {
    qc.invalidateQueries({ queryKey: ["registro-correos"] });
    qc.invalidateQueries({ queryKey: ["solicitudes-correo"] });
    qc.invalidateQueries({ queryKey: ["correos-pendientes-kpi"] });
    qc.invalidateQueries({ queryKey: ["alertas-correo"] });
  };
  const crear = useServerFn(crearSolicitudDesdeCorreo);
  const quitar = useServerFn(quitarCorreosDelRegistro);
  const resolver = useServerFn(resolverConflictoCorreo);
  const procesarCola = useServerFn(procesarColaCorreosAhora);
  const { data: enCola = 0 } = useQuery({
    queryKey: ["registro-correos", "cola"],
    refetchInterval: 60_000,
    queryFn: async () => {
      const { count } = await supabase.from("correos_recibidos").select("id", { count: "exact", head: true }).not("en_cola_desde", "is", null).in("resultado", ["en_cola", "procesando"]);
      return count ?? 0;
    },
  });
  const atenderCola = useMutation({
    mutationFn: () => procesarCola(),
    onSuccess: (r) => {
      if (r.ocupado) toast.info("La cola ya se está procesando; espera unos minutos.");
      else if (r.procesados === 0 && r.pausa) toast.warning(r.pausa === "creditos_ia" ? "Los créditos de IA siguen agotados; los correos siguen en cola." : "El límite diario de IA sigue alcanzado; los correos siguen en cola.");
      else toast.success(`${r.procesados} correo${r.procesados === 1 ? "" : "s"} procesado${r.procesados === 1 ? "" : "s"}${r.pendientes ? `; quedan ${r.pendientes} en cola` : ""}.`);
      refrescar();
    },
    onError: (e: Error) => toast.error(e.message || "No se pudo procesar la cola"),
  });
  const crearSolicitud = useMutation({
    mutationFn: (registroId: string) => crear({ data: { registroId } }),
    onSuccess: (r) => {
      if (r.resultado === "adjuntada") toast.success(`El correo corresponde al Expediente ${r.expediente_numero}; sus documentos se adjuntaron allí.`);
      else toast.success(r.resultado === "actualizada" ? "Se actualizó la solicitud pendiente de este remitente." : "Solicitud creada. Revísala en la bandeja de solicitudes.");
      refrescar();
    },
    onError: (e: Error) => toast.error(e.message || "No se pudo crear la solicitud"),
  });
  const quitarSeleccion = useMutation({
    mutationFn: (ids: string[]) => quitar({ data: { ids } }),
    onSuccess: (r) => { toast.success(`${r.quitados} correo${r.quitados === 1 ? "" : "s"} quitado${r.quitados === 1 ? "" : "s"} del registro.`); setSeleccion(new Set()); refrescar(); },
    onError: (e: Error) => toast.error(e.message || "No se pudo quitar del registro"),
  });
  const decidir = useMutation({
    mutationFn: (v: { registroId: string; ruta: string; accion: "reemplazar" | "descartar" }) => resolver({ data: v }),
    onSuccess: (r) => { toast.success(r.accion === "reemplazar" ? "Documento reemplazado en el Expediente." : "Archivo descartado; el Expediente no cambió."); refrescar(); },
    onError: (e: Error) => toast.error(e.message || "No se pudo aplicar la decisión"),
  });

  const [descarte, setDescarte] = useState<{ registroId: string; ruta: string; nombre: string; tipo: string } | null>(null);
  const [reemplazo, setReemplazo] = useState<{ registroId: string; ruta: string; nombre: string; tipo: string; expedienteId: string | null } | null>(null);
  // Mismo documento que el reemplazo cambiará en el servidor: el más reciente de esa casilla con archivo. Solo lectura, bajo los permisos de quien mira.
  const actualReemplazo = useQuery({
    queryKey: ["correo-casilla-actual", reemplazo?.expedienteId, reemplazo?.tipo], enabled: !!reemplazo?.expedienteId, staleTime: 0,
    queryFn: async () => {
      const { data: d, error } = await supabase.from("documentos").select("storage_path").eq("expediente_id", reemplazo!.expedienteId!).eq("tipo", reemplazo!.tipo).not("storage_path", "is", null).order("created_at", { ascending: false }).limit(1);
      if (error) throw error;
      return d?.[0]?.storage_path ? nombreOriginalVistaPrevia(d[0].storage_path) : null;
    },
  });
  const ids = useMemo(() => data.map((c) => c.id), [data]);
  const todos = ids.length > 0 && ids.every((i) => seleccion.has(i));
  const [asuntosAbiertos, setAsuntosAbiertos] = useState<Set<string>>(new Set());
  const alternarAsunto = (id: string) => setAsuntosAbiertos((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  const alternar = (id: string) => setSeleccion((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; });

  return (
    <section className="tabla-tramo" id="registro-correos">
      <TarjetaTabla>
      <BarraTabla>
        <h2 className="font-display text-[14px] font-bold flex items-center gap-2"><ListChecks className="h-4 w-4" />Registro de correos recibidos</h2>
        <div className="flex flex-wrap gap-1">
          {correoDestacado && (
            <Button size="sm" variant={filtro === "enlazado" ? "default" : "outline"} className="h-7 px-2 text-[12px]" onClick={() => setFiltro("enlazado")}>Correo enlazado</Button>
          )}
          {FILTROS.map((f) => (
            <Button key={f.id} size="sm" variant={filtro === f.id ? "default" : "outline"} className="h-7 px-2 text-[12px]" onClick={() => setFiltro(f.id)}>{f.etiqueta}</Button>
          ))}
        </div>
        <SimularLimpieza />
        {enCola > 0 && (
          <Button size="sm" variant="outline" className="h-7 px-2 text-[12px]" disabled={atenderCola.isPending} onClick={() => atenderCola.mutate()}
            title="Procesa ahora los correos en cola, en orden de llegada (por ejemplo, después de subir el límite de IA)">
            {atenderCola.isPending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Clock className="h-3.5 w-3.5" />}
            Procesar cola ahora ({enCola})
          </Button>
        )}
        {seleccion.size > 0 && (
          <Button size="sm" variant="destructive" className="h-7 px-2 text-[12px] ml-auto" disabled={quitarSeleccion.isPending} onClick={() => setConfirmarQuitar(true)}>
            {quitarSeleccion.isPending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Trash2 className="h-3.5 w-3.5" />}
            Quitar del registro ({seleccion.size})
          </Button>
        )}
        <div className={`flex items-center gap-2 ${seleccion.size > 0 ? "" : "ml-auto"}`}><BotonResumenTabla resumen={notaTabla} nombre="nota" /><ColumnasTablaMenu {...columnas} /></div>
      </BarraTabla>
      <CuerpoResumenTabla resumen={notaTabla}>
      <p className="px-3 pb-2 text-[11px] text-muted-foreground">
        Últimos 200 correos que el buzón entregó a la plataforma. Solo crean solicitud los correos con documentos de importación en PDF que no corresponden a un Expediente. Un correo con error se reintenta automáticamente. Si la IA está detenida (límite diario o créditos agotados), el correo y sus PDF quedan «En cola» y se procesan solos en orden de llegada.
        {filtro === "descartada" && ` Si un correo descartado sí era un embarque, usa «Crear solicitud». Los adjuntos guardados se borran a los ${DIAS_ADJUNTOS_DESCARTADOS} días y la línea a los ${DIAS_REGISTRO_DESCARTADOS}.`}
      </p>
      </CuerpoResumenTabla>
        <ContenidoTabla className="p-0">
          {isLoading ? <p className="p-6 text-sm text-muted-foreground">Cargando…</p> : isError ? <p className="p-6 text-sm text-destructive">No se pudo cargar el registro.</p> : data.length === 0 ? (
            <p className="p-6 text-sm text-muted-foreground text-center">Sin correos registrados con este filtro.</p>
          ) : (
            <ZonaTabla aria-label="Registro de correos recibidos">
            <table className="w-full text-[12px]">
              <thead className="text-left text-muted-foreground">
                <tr>
                  <th className="pl-2 py-1.5 w-6"><Checkbox aria-label="Seleccionar todos" checked={todos} onCheckedChange={(v) => setSeleccion(v ? new Set(ids) : new Set())} /></th>
                  {ve("intento") && <th className="px-2 py-1.5">Último intento</th>}<th className="px-2 py-1.5">Remitente / Asunto</th>{ve("resultado") && <th className="px-2">Resultado</th>}{ve("motivo") && <th className="px-2">Motivo</th>}{ve("intentos") && <th className="px-2 text-center">Intentos</th>}<th data-tabla-acciones className="px-2 text-left">Destino</th>
                </tr>
              </thead>
              <tbody>
                {data.map((c, i) => {
                  const atascado = correoAtascado(c);
                  const r = atascado ? { etiqueta: "Interrumpido", tono: "error" as const } : c.resultado === "en_cola" ? { etiqueta: textoCola(c.cola_causa).replace(/^en cola/, "En cola"), tono: "aviso" as const } : RESULTADO_CORREO[c.resultado] ?? { etiqueta: c.resultado, tono: "aviso" as const };
                  const breve = !!c.descarte_categoria && DESCARTE_BREVE.includes(c.descarte_categoria as CategoriaDescarte);
                  const recuperable = !c.adjuntos_borrados_en && !breve && (c.resultado === "descartada" || (c.resultado === "error" && !atascado && (c.cuerpo || c.asunto)));
                  const pendientes = conflictosPendientes(c.conflictos);
                  const grupoDe = (f: CorreoRecibido) => (f as { prioridad?: 0 | 1 | 2 }).prioridad ?? prioridadDescarte(f);
                  const grupo = filtro === "descartada" ? grupoDe(c) : null;
                  const nuevoGrupo = grupo != null && (i === 0 || grupoDe(data[i - 1]) !== grupo);
                  return [
                    nuevoGrupo ? (
                      <tr key={`g-${grupo}`} data-tabla-fila="grupo"><td colSpan={columnas.cantidad + 1} className="px-2 py-1 text-[11px] font-medium text-muted-foreground"><div className="tabla-grupo-contenido">{GRUPO_DESCARTE[grupo!]}</div></td></tr>
                    ) : null,
                    <tr key={c.id} className={`align-top ${filtro === "enlazado" ? "bg-primary/5" : ""}`}>
                      <td className="pl-2 py-1.5"><Checkbox aria-label="Seleccionar correo" checked={seleccion.has(c.id)} onCheckedChange={() => alternar(c.id)} /></td>
                      {ve("intento") && <td className="px-2 py-1.5 whitespace-nowrap">
                        {fechaHora(c.ultimo_intento_at)}
                        {c.fecha_correo && <div className="text-[11px] text-muted-foreground" title="Fecha y hora en que llegó el correo a Gmail">Llegó {fechaHora(c.fecha_correo)}</div>}
                      </td>}
                      <td className="px-2 py-1.5 min-w-[18rem] max-w-[36rem]">
                        <div className="text-[11px] text-muted-foreground truncate" title={c.remitente}>{c.remitente_correo ?? c.remitente}</div>
                        {/* Asunto a dos líneas para que quepan más correos; un clic lo muestra completo. */}
                        <button type="button" className={`w-full text-left break-words ${asuntosAbiertos.has(c.id) ? "block" : "line-clamp-2"}`} aria-expanded={asuntosAbiertos.has(c.id)}
                          title={asuntosAbiertos.has(c.id) ? "Mostrar menos" : c.asunto || undefined} onClick={() => alternarAsunto(c.id)}>{c.asunto || "(sin asunto)"}</button>
                        {(c.advertencias ?? []).filter((a) => !a.startsWith("La casilla «")).slice(0, 3).map((a) => avisoInformativoCorreo(a)
                          ? <div key={a} className="flex gap-1 text-[11px] text-muted-foreground"><Info className="mt-px h-3 w-3 shrink-0" /><span>Informativo: {a}</span></div>
                          : <div key={a} className="text-[11px] text-warning-foreground">⚠ {a}</div>)}
                      </td>
                      {ve("resultado") && <td className="px-2 py-1.5"><Badge className={`text-[11px] whitespace-nowrap ${TONO[r.tono]}`}>{r.etiqueta}</Badge></td>}
                      {ve("motivo") && <td className="px-2 py-1.5 w-[21rem] min-w-[14rem] max-w-[360px] break-words space-y-1">
                        <div>{atascado ? "El proceso se interrumpió sin terminar; se reintentará." : motivoSinAvisoInformativo(c.motivo) || "—"}</div>
                        {c.resultado === "descartada" && <Retencion c={c} />}
                        {/* Casilla ocupada: una línea por archivo, con las tres decisiones como iconos con nombre. */}
                        {pendientes.length > 0 && <div data-correo-casillas className="w-0 min-w-full rounded-md border border-warning/40 bg-warning/10 px-1 py-0.5">
                          {pendientes.map((p) => (
                            <div key={p.storage_path} data-correo-casilla className="flex items-center gap-0.5">
                              <Tooltip><TooltipTrigger asChild><span className="inline-flex shrink-0">
                                <DocumentoPreviewButton path={p.storage_path} nombreOriginal={p.nombre} tipoDocumento={p.tipo} expedienteNumero={c.expediente_numero} size="icon" variant="ghost" className="h-6 w-6" title={`Ver ${p.nombre}`}><Eye className="h-3.5 w-3.5" /></DocumentoPreviewButton>
                              </span></TooltipTrigger><TooltipContent>Ver</TooltipContent></Tooltip>
                              <Tooltip><TooltipTrigger asChild>
                                <Button size="icon" variant="ghost" className="h-6 w-6 shrink-0" aria-label={`Reemplazar el archivo de ${p.tipo} por ${p.nombre}`} disabled={decidir.isPending} data-correo-reemplazar onClick={() => setReemplazo({ registroId: c.id, ruta: p.storage_path, nombre: p.nombre, tipo: p.tipo, expedienteId: c.expediente_id ?? null })}><Replace className="h-3.5 w-3.5" /></Button>
                              </TooltipTrigger><TooltipContent>Reemplazar</TooltipContent></Tooltip>
                              <span className="ml-1 min-w-0 flex-1 truncate text-[11px]" title={`La casilla ${p.tipo} ya tiene un archivo. Llegó ${p.nombre}`}><b>{p.tipo}</b>: {p.nombre}</span>
                              {/* Descartar: rojo, separado de Ver y Reemplazar, y siempre con confirmación. */}
                              <Tooltip><TooltipTrigger asChild>
                                <Button data-correo-descartar size="icon" variant="ghost" className="ml-2 h-6 w-6 shrink-0 text-destructive hover:bg-destructive/10 hover:text-destructive" aria-label={`Descartar ${p.nombre}`} disabled={decidir.isPending} onClick={() => setDescarte({ registroId: c.id, ruta: p.storage_path, nombre: p.nombre, tipo: p.tipo })}><X className="h-3.5 w-3.5" /></Button>
                              </TooltipTrigger><TooltipContent>Descartar</TooltipContent></Tooltip>
                            </div>
                          ))}
                        </div>}
                      </td>}
                      {ve("intentos") && <td className="px-2 py-1.5 text-center">{c.intentos}</td>}
                      <td data-tabla-acciones className="px-2 py-1.5 whitespace-nowrap">
                        {c.expediente_id && c.resultado === "adjuntada" ? <Link to="/expedientes/$id" params={{ id: c.expediente_id }} search={{ ficha: "docs" }} className="text-primary hover:underline expediente-numero">{c.expediente_numero}</Link>
                          : c.solicitud_id && c.resultado !== "descartada" ? <span className="text-muted-foreground">Solicitud por correo</span>
                          : c.resultado === "en_cola" ? (
                            <div className="text-[11px] text-muted-foreground flex items-center gap-1"><Paperclip className="h-3 w-3" />{Array.isArray(c.adjuntos_respaldo) ? c.adjuntos_respaldo.length : 0} PDF guardado{Array.isArray(c.adjuntos_respaldo) && c.adjuntos_respaldo.length === 1 ? "" : "s"}</div>
                          )
                          : recuperable ? (
                            <div className="space-y-1">
                              <Button size="sm" variant="outline" className="h-7 px-2 text-[12px]" disabled={crearSolicitud.isPending}
                                onClick={() => crearSolicitud.mutate(c.id)} title={c.solicitud_id ? "Restaurar la solicitud descartada en la bandeja" : "Crear la solicitud con el texto y los PDF guardados de este correo"}>
                                {crearSolicitud.isPending && crearSolicitud.variables === c.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <FilePlus2 className="h-3.5 w-3.5" />}
                                Crear solicitud
                              </Button>
                              {Array.isArray(c.adjuntos_respaldo) && c.adjuntos_respaldo.length > 0 && (
                                <div className="text-[11px] text-muted-foreground flex items-center gap-1"><Paperclip className="h-3 w-3" />{c.adjuntos_respaldo.length} adjunto{c.adjuntos_respaldo.length === 1 ? "" : "s"} guardado{c.adjuntos_respaldo.length === 1 ? "" : "s"}</div>
                              )}
                            </div>
                          ) : "—"}
                      </td>
                    </tr>,
                  ];
                })}
              </tbody>
            </table>
            </ZonaTabla>
          )}
        </ContenidoTabla>
      </TarjetaTabla>
      <AlertDialog open={!!reemplazo} onOpenChange={(o) => { if (!o) setReemplazo(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>¿Reemplazar el archivo de {reemplazo?.tipo}?</AlertDialogTitle>
            <AlertDialogDescription asChild>
              <div className="space-y-1.5 text-[13px] text-muted-foreground">
                <div>Archivo actual: <b data-reemplazo-actual className="break-all text-foreground">{actualReemplazo.isLoading ? "Consultando…" : actualReemplazo.isError ? "No se pudo consultar el nombre" : actualReemplazo.data ?? "La casilla ya no tiene archivo; se cargará como nuevo"}</b></div>
                <div>Archivo nuevo del correo: <b data-reemplazo-nuevo className="break-all text-foreground">{reemplazo?.nombre}</b></div>
                <div>El archivo actual se conserva en el Historial de versiones del documento.</div>
              </div>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={() => { if (reemplazo) decidir.mutate({ registroId: reemplazo.registroId, ruta: reemplazo.ruta, accion: "reemplazar" }); setReemplazo(null); }}>Reemplazar</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      <AlertDialog open={!!descarte} onOpenChange={(o) => { if (!o) setDescarte(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>¿Descartar este archivo?</AlertDialogTitle>
            <AlertDialogDescription>
              Se descartará <b className="break-all">{descarte?.nombre}</b>, que llegó para la casilla <b>{descarte?.tipo}</b>. El Expediente no cambia y conserva el archivo que ya tiene.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction className="bg-destructive text-destructive-foreground hover:bg-destructive/90" onClick={() => { if (descarte) decidir.mutate({ registroId: descarte.registroId, ruta: descarte.ruta, accion: "descartar" }); setDescarte(null); }}>Descartar</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      <AlertDialog open={confirmarQuitar} onOpenChange={setConfirmarQuitar}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>¿Quitar {seleccion.size} correo{seleccion.size === 1 ? "" : "s"} del registro?</AlertDialogTitle>
            <AlertDialogDescription>
              Se borran las líneas seleccionadas y sus adjuntos guardados en el registro. Las solicitudes y los documentos ya agregados a Expedientes no cambian.
              Si Gmail vuelve a enviar uno de estos correos, se procesará como nuevo.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={() => quitarSeleccion.mutate([...seleccion])}>Quitar del registro</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  );
}
