import { SearchInput, ListadoSinResultados } from "@/components/busqueda";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { ChevronDown, ChevronRight, ChevronsDownUp, ChevronsUpDown, Repeat2, Trash2, AlarmClock, Plus, Copy, AlertTriangle, Check, X, Maximize2, Minimize2, Layers, ListFilter } from "lucide-react";
import { duplicarExpediente } from "@/lib/duplicar-expediente";
import { Toggle } from "@/components/ui/toggle";
import { WhatsAppButton } from "@/components/whatsapp-button";
import { HerramientasDgaVuceMenu, RastreosEnvioMenu } from "@/components/accesos-rapidos-expediente";
import { EmailButton } from "@/components/email-button";
import { TruncatedCell } from "@/components/truncated-cell";
import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useListadoExpedientesPreview } from "@/components/use-listado-expedientes-preview";
import { useInterfazEscritorioPreview } from "@/components/use-interfaz-escritorio-preview";
import { ExpedientesListadoHeader } from "@/components/expedientes-listado-header";
import { ExpedientesColumnas, useColumnasExpedientes } from "@/components/expedientes-columnas";
import { EncabezadosExpedientesOrdenables, FilaEncabezadosExpedientesOrdenables, ThExpedienteOrdenable } from "@/components/expedientes-arrastre-columnas";
import { ExpedientesTextoCompleto } from "@/components/expedientes-texto-completo";
import { ExpedientesPaginador } from "@/components/expedientes-paginador";
import { claveGrupoExpediente, normalizarFilasPorPagina, paginarExpedientes } from "@/lib/expedientes-paginacion";
import { ANCHOS_COLUMNAS_FIJAS, anchoTablaFija, COLUMNAS_ANTERIORES, COLUMNAS_MOVIBLES, coincidenciasEnCompletados, hayFiltrosListado, tonoAtrasoEta, type ColumnaExpediente } from "@/lib/listado-expedientes-presentacion";
import { identificadoresExpediente, indiceBusquedaExpediente, leerExpedientesCompletos } from "@/lib/expedientes-busqueda";
import { coincideBusqueda, indiceIdentificadores, normalizarTextoBusqueda, prepararBusqueda } from "@/lib/busqueda-identificadores";
import { toast } from "sonner";
import { ESTADO_LABEL, ESTADOS_FILTRO } from "@/lib/estados-expediente";
import { CierreLoteBoton } from "@/components/cierre-expediente";
import { alertaDeclaracionTardia } from "@/lib/alerta-168-21";
import { alertasExpedienteCompartidas } from "@/lib/alertas-expediente-compartidas";
import { useDatosAlertasListado } from "@/lib/use-alertas-expediente";
import { usePlazosRegimen, plazoEfectivo } from "@/lib/plazo-presentacion";
import { daysFromToday, habilesRestantesPlazo } from "@/lib/dates";

type TipoFilter = "importacion" | "exportacion" | "facturados" | "completados" | "todos";

export const Route = createFileRoute("/_authenticated/expedientes/")({
  head: () => ({ meta: [
    { title: "Todos los Expedientes | ADECOMEX" },
    { name: "description", content: "Listado y seguimiento de expedientes aduanales de ADECOMEX." },
    { property: "og:title", content: "Todos los Expedientes | ADECOMEX" },
    { property: "og:description", content: "Listado y seguimiento de expedientes aduanales de ADECOMEX." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  validateSearch: (s: Record<string, unknown>): { tipo?: TipoFilter; estado?: string; eta?: number } => {
    const t = s.tipo;
    const tipo = t === "importacion" || t === "exportacion" || t === "facturados" || t === "completados" || t === "todos" ? t : undefined;
    const estadosValidos = new Set<string>(ESTADOS_FILTRO);
    const estado = typeof s.estado === "string"
      ? s.estado.split(",").filter((value) => estadosValidos.has(value)).join(",") || undefined
      : undefined;
    const eta = typeof s.eta === "string" && /^\d+$/.test(s.eta) ? parseInt(s.eta, 10) : undefined;
    return { ...(tipo ? { tipo } : {}), ...(estado ? { estado } : {}), ...(eta ? { eta } : {}) };
  },
  component: Expedientes,
});

function Expedientes() {
  const preview = useListadoExpedientesPreview();
  const interfazEscritorio = useInterfazEscritorioPreview(false);
  const preferenciasColumnas = useColumnasExpedientes(preview.activa ? preview.usuarioId : undefined);
  const columnas = preview.activa ? preferenciasColumnas.columnas : COLUMNAS_ANTERIORES;
  const escritorioFijo = preview.activa && interfazEscritorio.activa && interfazEscritorio.modo === "escritorio";
  const paginaRef = useRef<HTMLDivElement>(null);
  const tablaRef = useRef<HTMLDivElement>(null);
  const scrollSesion = useRef({ top: 0, left: 0 });
  useEffect(() => {
    if (!preview.activa) return;
    const pagina = paginaRef.current;
    const main = pagina?.closest("main");
    if (!pagina || !main) return;
    // En la composición fija, la tabla es la única zona de desplazamiento.
    const anteriorX = main.style.overflowX;
    const anteriorY = main.style.overflowY;
    main.style.overflowX = "hidden";
    if (escritorioFijo) main.style.overflowY = "hidden";
    main.scrollLeft = 0;
    main.scrollTop = 0;
    const observer = new ResizeObserver(() => { main.scrollLeft = 0; });
    observer.observe(pagina);
    return () => {
      observer.disconnect();
      main.style.overflowX = anteriorX;
      main.style.overflowY = anteriorY;
    };
  }, [escritorioFijo, preview.activa]);
  const { tipo = "todos", estado: estadoParam, eta: etaParam } = Route.useSearch();
  const navigate = useNavigate({ from: "/expedientes/" });
  const [q, setQ] = useState("");
  const [estado, setEstado] = useState(estadoParam ?? "todos");
  const [etaFilter, setEtaFilter] = useState(etaParam ? String(etaParam) : "all");
  const [toTrash, setToTrash] = useState<{ id: string; numero: string } | null>(null);
  const { data: pendientesCorreo = 0 } = useQuery({
    queryKey: ["solicitudes-correo", "conteo"],
    queryFn: async () => (await supabase.from("solicitudes_correo").select("id", { count: "exact", head: true }).eq("estado", "pendiente")).count ?? 0,
  });
  const [soloUrgentes, setSoloUrgentes] = useState(false);
  const [paginas, setPaginas] = useState<Record<string, number>>({});
  const [colapsadosAnteriores, setColapsadosAnteriores] = useState<Record<string, boolean>>(() => {
    try {
      const raw = localStorage.getItem("expedientes-grupos-colapsados");
      return raw ? JSON.parse(raw) : {};
    } catch { return {}; }
  });
  const colapsados = preview.activa ? preferenciasColumnas.colapsados : colapsadosAnteriores;
  const qc = useQueryClient();

  useEffect(() => setEstado(estadoParam ?? "todos"), [estadoParam]);
  useEffect(() => setEtaFilter(etaParam ? String(etaParam) : "all"), [etaParam]);

  const toggleGrupo = (key: string) => {
    if (preview.activa) {
      preferenciasColumnas.guardarColapsados({ ...preferenciasColumnas.colapsados, [key]: !preferenciasColumnas.colapsados[key] });
      return;
    }
    setColapsadosAnteriores((prev) => {
      const next = { ...prev, [key]: !prev[key] };
      localStorage.setItem("expedientes-grupos-colapsados", JSON.stringify(next));
      return next;
    });
  };

  const { data, isPending, isError, refetch } = useQuery({
    queryKey: preview.activa ? ["expedientes", "listado-previo", preview.usuarioId] : ["expedientes"],
    queryFn: async () => {
      // lectura-acotada: `leerExpedientesCompletos` la pide página a página más abajo.
      const consulta = () => supabase
      .from("expedientes")
      .select("id,cliente_id,factura_ecf_id,fecha_presentacion_real,numero,estado,bl_awb,factura_comercial,fecha_compromiso,fecha_llegada_real,created_at,updated_at,medio_transporte,naviera,suplidor,pais_origen,pais_procedencia,incoterm,puerto_salida,puerto_arribo,puerto_arribo_codigo,numero_dua,numero_vuce,numero_igra,descripcion_mercancia,numeros_contenedores,numero_certificado_origen,tipo_operacion,tipo_carga,regimen_aduanero,plazo_presentar_override,observaciones,total_fob,total_cif,liq_siga_numero,liq_siga_termino_at,liq_siga_fecha_pago, clientes(nombre,telefono,email), expediente_endosos(activo, endosado:clientes!expediente_endosos_consignatario_endosado_id_fkey(nombre)), solicitudes(tipo_operacion), expediente_hitos(hito_codigo, fecha_programada, fecha_cumplimiento), mercancia_items(item_no, detalle_producto, deleted_at)", preview.activa ? { count: "exact" } : {})
      .is("eliminado_en", null)
      .order("created_at", { ascending: false });
      // Las dos versiones del listado leen todas las páginas; solo difiere cómo buscan.
      return leerExpedientesCompletos((desde, hasta) => consulta().order("id").range(desde, hasta));
    },
  });

  // El listado nuevo busca en campos explícitos; el anterior, en la fila completa. Los códigos se comparan igual en ambos.
  const indiceBusqueda = useMemo(() => new Map((data ?? []).map((e: any) => [e.id, {
    texto: preview.activa ? indiceBusquedaExpediente(e) : normalizarTextoBusqueda(JSON.stringify(e)),
    identificadores: indiceIdentificadores(identificadoresExpediente(e)),
  }])), [data, preview.activa]);
  const busqueda = useMemo(() => prepararBusqueda(q), [q]);

  const trashMut = useMutation({
    mutationFn: async (id: string) => {
      const { data: u } = await supabase.auth.getUser();
      const { error } = await supabase
        .from("expedientes")
        .update({ eliminado_en: new Date().toISOString(), eliminado_por: u.user?.id ?? null })
        .eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Expediente movido a la papelera");
      qc.invalidateQueries({ queryKey: ["expedientes"] });
      qc.invalidateQueries({ queryKey: ["expedientes-papelera"] });
      setToTrash(null);
    },
    onError: (e: any) => toast.error(e.message ?? "No se pudo mover a papelera"),
  });

  const duplicarMut = useMutation({
    mutationFn: (id: string) => duplicarExpediente(id),
    onSuccess: (nuevoId) => {
      qc.invalidateQueries({ queryKey: ["expedientes"] });
      toast.success("Expediente duplicado — completa los datos del nuevo embarque (BL, fechas, contenedores).");
      navigate({ to: "/expedientes/$id", params: { id: nuevoId }, search: { nuevo: "1" } as any });
    },
    onError: (e: any) => toast.error(e.message ?? "No se pudo duplicar el expediente"),
  });

  const norm = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

  // Parse YYYY-MM-DD (or ISO with time) as LOCAL date to avoid UTC->local day shift
  const parseLocalDate = (v: any): Date | null => {
    if (!v) return null;
    const s = String(v);
    const m = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (m) return new Date(+m[1], +m[2] - 1, +m[3]);
    const d = new Date(s);
    return isNaN(d.getTime()) ? null : d;
  };

  const diasRestantes = (e: any) => {
    if (e.estado === "despachado" || e.estado === "entregado" || e.estado === "facturar" || e.estado === "completado" || !e.fecha_compromiso) return null;
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const eta = parseLocalDate(e.fecha_compromiso);
    if (!eta) return null;
    eta.setHours(0, 0, 0, 0);
    const diff = Math.round((eta.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
    if (diff > 5) return { text: `${diff}`, full: `${diff} días`, tone: "success" as const };
    if (diff >= 0) return { text: `${diff}`, full: diff === 0 ? "Hoy" : `${diff} días`, tone: "warning" as const };
    return { text: `${diff}`, full: `${Math.abs(diff)} días de atraso`, tone: "danger" as const };
  };

  const detectTipo = (e: any): "importacion" | "exportacion" | "facturados" | "completados" | "otros" => {
    if (e.estado === "completado") return "completados";
    if (e.estado === "facturar") return "facturados";
    const t = norm(e.tipo_operacion ?? "");
    if (t.includes("import")) return "importacion";
    if (t.includes("export")) return "exportacion";
    return "otros";
  };

  type Nivel = "critico" | "urgente" | "atencion";
  const nivelUrgencia = (e: any): Nivel | null => {
    if (["despachado", "entregado", "facturar", "completado"].includes(e.estado)) return null;
    if (e.fecha_llegada_real) {
      const restantes = habilesRestantesPlazo(e.fecha_llegada_real, 5);
      if (restantes <= 1) return "critico";
      if (restantes <= 5) return "atencion";
    }
    if (e.fecha_compromiso) {
      const diff = daysFromToday(e.fecha_compromiso);
      if (!isNaN(diff) && diff < 3) return "urgente";
    }
    return null;
  };
  const NIVEL_ORDEN: Record<Nivel, number> = { critico: 0, urgente: 1, atencion: 2 };
  const esUrgente = (e: any) => nivelUrgencia(e) !== null;

  const filtered = (data ?? []).filter((e: any) => {
    const estados = estado === "todos" ? [] : estado.split(",");
    if (estados.length > 0 && !estados.includes(e.estado)) return false;
    // Completados: fuera de las listas activas salvo en su pestaña o filtrando ese estado.
    if (e.estado === "completado" && tipo !== "completados" && !estados.includes("completado")) return false;
    if (tipo !== "todos" && detectTipo(e) !== tipo) return false;
    if (soloUrgentes && !esUrgente(e)) return false;
    if (etaParam === 7) {
      if (!e.fecha_compromiso || ["facturar", "entregado", "completado"].includes(e.estado)) return false;
      const d = daysFromToday(e.fecha_compromiso);
      if (isNaN(d) || d < 0 || d > 7) return false;
    }
    const indice = indiceBusqueda.get(e.id);
    if (q && !coincideBusqueda(busqueda, indice?.texto ?? "", indice?.identificadores ?? "")) return false;
    return true;
  });

  const filtrosActivos = hayFiltrosListado(q, estado, etaFilter, soloUrgentes);
  const totalPestana = (data ?? []).filter(e => tipo === "completados" ? e.estado === "completado" : e.estado !== "completado" && (tipo === "todos" || detectTipo(e) === tipo)).length;
  const completadosCoincidentes = preview.activa && tipo !== "completados" ? coincidenciasEnCompletados(data ?? [], q).length : 0;
  const quitarFiltros = () => {
    setQ(""); setEstado("todos"); setEtaFilter("all"); setSoloUrgentes(false);
    void navigate({ search: prev => ({ ...prev, estado: undefined, eta: undefined }) });
  };
  const filtrosFranja = [estado !== "todos", etaFilter !== "all", soloUrgentes].filter(Boolean).length;
  const limpiarFiltrosPanel = () => {
    setEstado("todos"); setEtaFilter("all"); setSoloUrgentes(false);
    void navigate({ search: prev => ({ ...prev, estado: undefined, eta: undefined }) });
  };
  const verCompletados = () => {
    setEstado("todos"); setEtaFilter("all"); setSoloUrgentes(false);
    void navigate({ search: { tipo: "completados" } });
  };

  const tipoLabel = tipo === "importacion" ? "Importaciones" : tipo === "exportacion" ? "Exportaciones" : tipo === "facturados" ? "Facturados" : tipo === "completados" ? "Completados" : "Todos los expedientes";

  type SortKey = "numero" | "cliente" | "numero_dua" | "bl_awb" | "fecha_compromiso" | "puerto_arribo" | "numero_vuce" | "numero_igra" | "estado";
  const [sort, setSort] = useState<{ key: SortKey; dir: "asc" | "desc" } | null>(null);
  const toggleSort = (key: SortKey) => {
    setSort((s) => {
      if (!s || s.key !== key) return { key, dir: "asc" };
      if (s.dir === "asc") return { key, dir: "desc" };
      return null;
    });
  };
  const sesionCargada = useRef<string | null>(null);
  const [sesionVersion, setSesionVersion] = useState(0);
  const restaurarScroll = useRef(false);
  const posicionScrollPendiente = useRef<{ top: number; left: number } | null>(null);
  const omitirReinicioFiltros = useRef(false);
  const claveSesion = preview.usuarioId ? `adecomex:expedientes-sesion:v1:${preview.usuarioId}` : null;

  useEffect(() => {
    if (!preview.activa || !preview.usuarioId || !claveSesion || sesionCargada.current === preview.usuarioId) return;
    sesionCargada.current = preview.usuarioId;
    try {
      const raw = sessionStorage.getItem(claveSesion);
      if (!raw) { setSesionVersion(v => v + 1); return; }
      const sesion = JSON.parse(raw) as {
        q?: unknown; soloUrgentes?: unknown; paginas?: unknown; sort?: { key?: unknown; dir?: unknown } | null;
        scroll?: { top?: unknown; left?: unknown }; tipo?: unknown; estado?: unknown; etaFilter?: unknown;
      };
      omitirReinicioFiltros.current = true;
      if (typeof sesion.q === "string") setQ(sesion.q);
      if (typeof sesion.soloUrgentes === "boolean") setSoloUrgentes(sesion.soloUrgentes);
      const claves: SortKey[] = ["numero", "cliente", "numero_dua", "bl_awb", "fecha_compromiso", "puerto_arribo", "numero_vuce", "numero_igra", "estado"];
      if (sesion.sort === null) setSort(null);
      else if (sesion.sort && claves.includes(sesion.sort.key as SortKey) && (sesion.sort.dir === "asc" || sesion.sort.dir === "desc")) {
        setSort({ key: sesion.sort.key as SortKey, dir: sesion.sort.dir });
      }
      if (sesion.paginas && typeof sesion.paginas === "object" && !Array.isArray(sesion.paginas)) {
        setPaginas(Object.fromEntries(Object.entries(sesion.paginas).filter((entrada): entrada is [string, number] => typeof entrada[1] === "number" && Number.isFinite(entrada[1]) && entrada[1] >= 1).map(([clave, pagina]) => [clave, Math.trunc(pagina)])));
      }
      posicionScrollPendiente.current = {
        top: typeof sesion.scroll?.top === "number" ? sesion.scroll.top : 0,
        left: typeof sesion.scroll?.left === "number" ? sesion.scroll.left : 0,
      };
      restaurarScroll.current = true;
      const tipoSesion = ["todos", "importacion", "exportacion", "facturados", "completados"].includes(String(sesion.tipo)) ? sesion.tipo as TipoFilter : tipo;
      const estadoSesion = typeof sesion.estado === "string" ? sesion.estado : estado;
      const etaSesion = sesion.etaFilter === "7" ? "7" : "all";
      setEstado(estadoSesion);
      setEtaFilter(etaSesion);
      if (tipoSesion !== tipo || estadoSesion !== estado || etaSesion !== etaFilter) {
        void navigate({ replace: true, search: { tipo: tipoSesion, ...(estadoSesion !== "todos" ? { estado: estadoSesion } : {}), ...(etaSesion === "7" ? { eta: 7 } : {}) } });
      }
    } catch { /* Una sesión inválida no impide usar el listado. */ }
    setSesionVersion(v => v + 1);
  }, [claveSesion, navigate, preview.activa, preview.usuarioId]);

  const guardarSesionActual = useCallback(() => {
    if (!preview.activa || !claveSesion || sesionCargada.current !== preview.usuarioId) return;
    try {
      sessionStorage.setItem(claveSesion, JSON.stringify({ q, soloUrgentes, paginas, sort, scroll: scrollSesion.current, tipo, estado, etaFilter }));
    } catch { /* La navegación y los datos no dependen del almacenamiento local. */ }
  }, [claveSesion, estado, etaFilter, paginas, preview.activa, preview.usuarioId, q, soloUrgentes, sort, tipo]);

  useEffect(() => {
    guardarSesionActual();
    window.addEventListener("pagehide", guardarSesionActual);
    return () => {
      window.removeEventListener("pagehide", guardarSesionActual);
      guardarSesionActual();
    };
  }, [guardarSesionActual]);

  useEffect(() => {
    if (!restaurarScroll.current || !data || !tablaRef.current || preferenciasColumnas.sincronizacion === "cargando") return;
    restaurarScroll.current = false;
    const destino = posicionScrollPendiente.current ?? { top: 0, left: 0 };
    posicionScrollPendiente.current = null;
    requestAnimationFrame(() => requestAnimationFrame(() => {
      if (!tablaRef.current) return;
      scrollSesion.current = destino;
      tablaRef.current.scrollTop = destino.top;
      tablaRef.current.scrollLeft = destino.left;
    }));
  }, [data, preferenciasColumnas.sincronizacion, sesionVersion]);

  const firmaFiltros = JSON.stringify([q, estado, etaFilter, soloUrgentes, tipo, sort?.key, sort?.dir, preferenciasColumnas.filasPorPagina]);
  const firmaFiltrosAnterior = useRef(firmaFiltros);
  useEffect(() => {
    if (omitirReinicioFiltros.current) {
      omitirReinicioFiltros.current = false;
      firmaFiltrosAnterior.current = firmaFiltros;
      return;
    }
    if (firmaFiltrosAnterior.current === firmaFiltros) return;
    firmaFiltrosAnterior.current = firmaFiltros;
    setPaginas({});
    if (tablaRef.current) tablaRef.current.scrollTop = 0;
  }, [firmaFiltros, sesionVersion]);

  const activeSort = sort ?? { key: "fecha_compromiso" as SortKey, dir: "asc" as const };
  const getVal = (e: any, k: SortKey) => k === "cliente" ? (e.clientes?.nombre ?? "") : (e[k] ?? "");
  const cmp = (a: any, b: any) => {
    const terminado = (x: any) => ["despachado", "entregado", "facturar", "completado"].includes(x.estado);
    const aD = terminado(a) ? 1 : 0;
    const bD = terminado(b) ? 1 : 0;
    if (aD !== bD) return aD - bD;
    if (soloUrgentes) {
      const an = nivelUrgencia(a); const bn = nivelUrgencia(b);
      const ar = an ? NIVEL_ORDEN[an] : 3;
      const br = bn ? NIVEL_ORDEN[bn] : 3;
      if (ar !== br) return ar - br;
    }
    const av = getVal(a, activeSort.key);
    const bv = getVal(b, activeSort.key);
    const aEmpty = av === "" || av == null;
    const bEmpty = bv === "" || bv == null;
    if (aEmpty && bEmpty) return 0;
    if (aEmpty) return 1;
    if (bEmpty) return -1;
    let r = 0;
    if (activeSort.key === "fecha_compromiso") { const ad = parseLocalDate(av); const bd = parseLocalDate(bv); r = (ad?.getTime() ?? 0) - (bd?.getTime() ?? 0); }
    else r = String(av).localeCompare(String(bv), "es", { numeric: true });
    return activeSort.dir === "asc" ? r : -r;
  };

  const grupos: Record<string, any[]> = { importacion: [], exportacion: [], facturados: [], completados: [], otros: [] };
  filtered.forEach((e: any) => grupos[detectTipo(e)].push(e));
  // no se ordena aquí; cada subgrupo por estado se ordena dentro del render

  const isActive = (k: SortKey) => !!sort && sort.key === k;
  const isDefault = (k: SortKey) => !sort && k === "fecha_compromiso";
  const Th = ({ k, columna, children, align = "center", className = "" }: { k: SortKey; columna: ColumnaExpediente; children: React.ReactNode; align?: "left" | "right" | "center"; className?: string }) => {
    const active = isActive(k);
    const def = isDefault(k);
    const icon = active ? (sort?.dir === "asc" ? "▲" : "▼") : def ? "▲" : "↕";
    const alignClass = align === "right" ? "text-right" : align === "center" ? "text-center" : "text-left";
    const botonOrden = <button
      type="button"
      onClick={() => toggleSort(k)}
      title={active ? `Ordenado ${sort?.dir === "asc" ? "ascendente" : "descendente"} · clic para ${sort?.dir === "asc" ? "descendente" : "quitar orden"}` : def ? "Orden por defecto: ETA ascendente · clic para cambiar" : "Clic para ordenar"}
      className={`inline-flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider whitespace-nowrap transition-colors ${active ? "text-primary" : def ? "text-foreground/80" : "text-muted-foreground hover:text-foreground"}`}
    >
      {children}
      <span className={`text-[10px] ${active ? "opacity-100" : def ? "opacity-70" : "opacity-40"}`}>{icon}</span>
    </button>;
    if (escritorioFijo && COLUMNAS_MOVIBLES.includes(columna)) {
      return <ThExpedienteOrdenable id={columna} align={align} className={`px-2 py-1.5 ${className}`}>{botonOrden}</ThExpedienteOrdenable>;
    }
    return <th data-columna-id={columna} className={`px-4 py-1.5 ${alignClass} ${className}`}>{botonOrden}</th>;
  };

  const ThSimple = ({ columna, children, className = "" }: { columna: ColumnaExpediente; children: React.ReactNode; className?: string }) => {
    const contenido = <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground whitespace-nowrap">{children}</span>;
    if (escritorioFijo && COLUMNAS_MOVIBLES.includes(columna)) {
      return <ThExpedienteOrdenable id={columna} className={`px-2 py-1.5 ${className}`}>{contenido}</ThExpedienteOrdenable>;
    }
    return <th className={`px-2 py-1.5 text-center text-[11px] font-semibold uppercase tracking-wider text-muted-foreground whitespace-nowrap ${className}`}>{children}</th>;
  };

  const gruposVisibles = (
    tipo === "importacion" ? ["importacion"] :
    tipo === "exportacion" ? ["exportacion"] :
    tipo === "facturados" ? ["facturados"] :
    tipo === "completados" ? ["completados"] :
    ["importacion", "exportacion", "facturados", "otros", "completados"]
  ) as Array<keyof typeof grupos>;
  // Facturados/Completados son etapas, no un segundo tipo de operación.
  const tiposOperacionConDatos = new Set(filtered.map(e => {
    const operacion = norm(e.tipo_operacion ?? "");
    return operacion.includes("import") ? "importacion" : operacion.includes("export") ? "exportacion" : "otros";
  }));
  const mostrarBarrasTipo = !preview.activa || tiposOperacionConDatos.size > 1;

  const grupoLabel: Record<string, string> = {
    importacion: "Importaciones",
    exportacion: "Exportaciones",
    facturados: "Facturados",
    completados: "Completados",
    otros: "Otros",
  };

  const countAll = (data ?? []).filter((e: any) => e.estado !== "completado").length;
  const countComp = (data ?? []).filter((e: any) => e.estado === "completado").length;
  const countImp = (data ?? []).filter((e: any) => detectTipo(e) === "importacion").length;
  const countExp = (data ?? []).filter((e: any) => detectTipo(e) === "exportacion").length;
  const countFact = (data ?? []).filter((e: any) => detectTipo(e) === "facturados").length;

  const estadoBadge = (estadoRaw: string | null) => {
    const label = ESTADO_LABEL[estadoRaw ?? ""] ?? (estadoRaw ?? "");
    const variants: Record<string, string> = {
      digitar: "bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700",
      en_transito: "bg-cyan-50 text-cyan-700 border-cyan-100 dark:bg-cyan-950/40 dark:text-cyan-300 dark:border-cyan-900",
      manifestado: "bg-indigo-100 text-indigo-800 border-indigo-200 dark:bg-indigo-900/60 dark:text-indigo-200 dark:border-indigo-800",
      presentar: "bg-blue-50 text-blue-700 border-blue-100 dark:bg-blue-950/40 dark:text-blue-300 dark:border-blue-900",
      verificar: "bg-amber-50 text-amber-700 border-amber-100 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-900",
      despachado: "bg-emerald-50 text-emerald-700 border-emerald-100 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-900",
      entregado: "bg-teal-50 text-teal-700 border-teal-100 dark:bg-teal-950/40 dark:text-teal-300 dark:border-teal-900",
      facturar: "bg-purple-50 text-purple-700 border-purple-100 dark:bg-purple-950/40 dark:text-purple-300 dark:border-purple-900",
      completado: "bg-[var(--success)]/15 text-foreground border-[var(--success)]/40",
    };
    return (
      <span
        data-estado={estadoRaw ?? "digitar"}
        className={`expedientes-estado-etiqueta inline-flex items-center py-0.5 rounded-full font-medium border whitespace-nowrap ${preview.activa ? "px-2 text-[12px]" : `px-2.5 text-[11px] ${variants[estadoRaw ?? ""] ?? variants.digitar}`}`}
      >
        {label}
      </span>
    );
  };

  const rowHighlight = (e: any) => {
    if (preview.activa) {
      const dias = diasRestantes(e) && e.fecha_compromiso ? daysFromToday(e.fecha_compromiso) : null;
      return `expedientes-fila-clara expedientes-atraso-${tonoAtrasoEta(dias)}`;
    }
    const dias = e.fecha_compromiso ? daysFromToday(e.fecha_compromiso) : null;
    const transitoUrgente = e.estado === "en_transito" && dias != null && !isNaN(dias) && dias < 7;

    if (transitoUrgente) {
      return "bg-orange-200 dark:bg-orange-900/60 [&>td:first-child]:border-l-4 [&>td:first-child]:border-l-orange-600 dark:[&>td:first-child]:border-l-orange-400";
    }

    // Color de fondo por estado — cada estado con su propio tono:
    const porEstado: Record<string, string> = {
      digitar: "bg-sky-50 dark:bg-sky-950/30 [&>td:first-child]:border-l-4 [&>td:first-child]:border-l-sky-400",
      en_transito: "bg-purple-50 dark:bg-purple-950/30 [&>td:first-child]:border-l-4 [&>td:first-child]:border-l-purple-400",
      manifestado: "bg-indigo-200 dark:bg-indigo-900/50 [&>td:first-child]:border-l-[6px] [&>td:first-child]:border-l-indigo-500 dark:[&>td:first-child]:border-l-indigo-300",
      presentar: "bg-amber-100 dark:bg-amber-950/40 [&>td:first-child]:border-l-4 [&>td:first-child]:border-l-amber-500 dark:[&>td:first-child]:border-l-amber-400",
      verificar: "bg-red-100 dark:bg-red-950/40 [&>td:first-child]:border-l-4 [&>td:first-child]:border-l-red-500 dark:[&>td:first-child]:border-l-red-400",
      despachado: "bg-slate-200 dark:bg-slate-900/60 [&>td:first-child]:border-l-4 [&>td:first-child]:border-l-slate-600 dark:[&>td:first-child]:border-l-slate-500",
      entregado: "bg-emerald-50 dark:bg-emerald-950/30 [&>td:first-child]:border-l-4 [&>td:first-child]:border-l-emerald-500",
      facturar: "bg-teal-50 dark:bg-teal-950/30 [&>td:first-child]:border-l-4 [&>td:first-child]:border-l-teal-500",
      completado: "bg-muted/40 [&>td:first-child]:border-l-4 [&>td:first-child]:border-l-[var(--success)]",
    };

    return porEstado[e.estado] ?? "";
  };

  const fechaVerificacion = (e: any) => {
    const hito = (e.expediente_hitos ?? []).find((h: any) => h.hito_codigo === "turno_verificacion_puerto");
    return hito?.fecha_programada ?? hito?.fecha_cumplimiento ?? null;
  };


  const MercanciaCell = ({ items }: { items: any[] }) => {
    const active = (items ?? [])
      .filter((it: any) => it.deleted_at == null)
      .sort((a: any, b: any) => (a.item_no ?? 0) - (b.item_no ?? 0));
    if (preview.activa && active.length > 0) return <ExpedientesTextoCompleto texto={active.map((it: any) => it.detalle_producto ?? "—").join("\n")}><span className="text-muted-foreground">{active[0]?.detalle_producto ?? "—"}{active.length > 1 ? ` +${active.length - 1} más` : ""}</span></ExpedientesTextoCompleto>;
    if (active.length === 0) return <span className="text-muted-foreground">—</span>;
    const first = active[0].detalle_producto ?? "—";
    if (active.length === 1) {
      return <TruncatedCell value={first} className="text-muted-foreground" />;
    }
    const all = active.map((it: any) => it.detalle_producto ?? "—").join("\n");
    return (
      <span title={all} className="block truncate max-w-[160px]">
        <span className="text-muted-foreground">{first}</span>
        <span className="text-[10px] text-muted-foreground/70 ml-1">+{active.length - 1} más</span>
      </span>
    );
  };

  const ESTADO_GRUPO_1 = ["digitar", "manifestado", "presentar", "verificar"];
  const ESTADO_GRUPO_3 = ["despachado", "entregado"];
  const subgruposDe = (tipo: keyof typeof grupos, filas: any[]) => [
    { id: "por_procesar", anterior: "digitar_g1", etiqueta: "Por Procesar", filas: filas.filter(e => ESTADO_GRUPO_1.includes(e.estado)) },
    { id: "en_transito", anterior: "en_transito", etiqueta: "En Tránsito", filas: filas.filter(e => e.estado === "en_transito") },
    { id: "despachado_entregado", anterior: "despachado_g3", etiqueta: "Despachado / Entregado", filas: filas.filter(e => ESTADO_GRUPO_3.includes(e.estado)) },
    { id: "facturados", anterior: "facturados", etiqueta: "Facturados", filas: filas.filter(e => e.estado === "facturar") },
    { id: "completados", anterior: "completados", etiqueta: "Completados", filas: filas.filter(e => e.estado === "completado") },
  ].filter(grupo => grupo.filas.length > 0).map(grupo => ({ ...grupo, clave: preview.activa ? claveGrupoExpediente(tipo, grupo.id) : grupo.anterior }));
  const gruposNavegacion = gruposVisibles.flatMap(tipo => subgruposDe(tipo, grupos[tipo]).map(grupo => ({
    ...grupo,
    etiquetaChip: mostrarBarrasTipo ? `${grupoLabel[tipo]} · ${grupo.etiqueta}` : grupo.etiqueta,
  })));

  const irAGrupo = (clave: string) => {
    requestAnimationFrame(() => {
      const contenedor = tablaRef.current;
      const destino = contenedor ? Array.from(contenedor.querySelectorAll<HTMLElement>("[data-grupo-expediente]")).find(elemento => elemento.dataset.grupoExpediente === clave) : null;
      if (!contenedor || !destino) return;
      const posicion = destino.getBoundingClientRect().top - contenedor.getBoundingClientRect().top + contenedor.scrollTop;
      contenedor.scrollTop = Math.max(0, posicion - 56);
    });
  };
  const enfoque = preview.activa && escritorioFijo && preferenciasColumnas.modoEnfoque;
  const salirEnfoque = preferenciasColumnas.guardarModoEnfoque;
  useEffect(() => {
    if (!enfoque) return;
    const raiz = document.documentElement;
    raiz.dataset.expedientesEnfoque = "true";
    const alPulsar = (evento: KeyboardEvent) => {
      if (evento.key !== "Escape" || evento.defaultPrevented) return;
      if (document.querySelector('[role="dialog"],[role="menu"],[role="listbox"],[data-radix-popper-content-wrapper]')) return;
      salirEnfoque(false);
    };
    window.addEventListener("keydown", alPulsar);
    return () => { delete raiz.dataset.expedientesEnfoque; window.removeEventListener("keydown", alPulsar); };
  }, [enfoque, salirEnfoque]);
  const abrirDesdeGrupo = (clave: string) => {
    if (colapsados[clave]) toggleGrupo(clave);
    irAGrupo(clave);
  };
  const colapsarTodos = (valor: boolean) => {
    preferenciasColumnas.guardarColapsados({ ...preferenciasColumnas.colapsados, ...Object.fromEntries(gruposNavegacion.map(grupo => [grupo.clave, valor])) });
  };
  const cambiarPagina = (clave: string, pagina: number) => {
    setPaginas(anteriores => ({ ...anteriores, [clave]: pagina }));
    irAGrupo(clave);
  };

  const EstadoDivider = ({ label, groupKey, count }: { label: string; groupKey: string; count: number }) => {
    const colapsado = !!colapsados[groupKey];
    return (
      <tr data-grupo-expediente={groupKey} className={`exp-fila-grupo bg-muted/40 cursor-pointer hover:bg-muted/60 ${preview.activa ? "h-6" : ""}`} onClick={() => toggleGrupo(groupKey)}>
        <td colSpan={columnas.length} className={preview.activa ? "h-6 p-0" : "py-2 px-4"}>
          <div className={preview.activa ? "sticky left-0 flex h-6 w-fit max-w-full items-center gap-3 px-3" : "flex items-center gap-3"}>
            <ChevronRight className={`h-3.5 w-3.5 text-muted-foreground transition-transform ${colapsado ? "" : "rotate-90"}`} />
            <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground whitespace-nowrap">
              {label} ({count})
            </span>
            <div className="flex-1 h-px bg-border" />
          </div>
        </td>
      </tr>
    );
  };

  const { data: plazosReg } = usePlazosRegimen();
  const { data: datosAlertasListado } = useDatosAlertasListado(data ?? []);
  const ExpedienteRow = ({ e }: { e: any }) => {
    const celdas: Record<ColumnaExpediente, React.ReactNode> = {
      numero: (<td className="expedientes-celda-numero px-2 py-1 align-middle whitespace-nowrap">
        <Link
          to="/expedientes/$id"
          params={{ id: e.id }}
          className="expediente-numero hover:underline underline-offset-2"
          title={`Abrir expediente ${e.numero}`}
          onClick={guardarSesionActual}
        >
          {e.numero}
        </Link>
      </td>),
      cliente: (<td className="px-2 py-1 align-middle whitespace-nowrap text-foreground/90">
        {(() => {
          const end = (e.expediente_endosos ?? []).find((x: any) => x.activo && x.endosado);
          if (preview.activa) return <ExpedientesTextoCompleto texto={`${e.clientes?.nombre ?? "—"}${end ? `\nEndosado a: ${end.endosado.nombre}` : ""}`}><span>{e.clientes?.nombre ?? "—"}</span>{end && <Repeat2 className="ml-1 inline size-3.5 shrink-0 text-warning-text" />}</ExpedientesTextoCompleto>;
          return end ? (
            <span className="inline-flex max-w-full items-center gap-1">
              <TruncatedCell value={e.clientes?.nombre} />
              <span title={`Endosado a: ${end.endosado.nombre}`} aria-label={`Endosado a ${end.endosado.nombre}`} className="shrink-0 text-amber-600">
                <Repeat2 className="h-3.5 w-3.5" />
              </span>
            </span>
          ) : <TruncatedCell value={e.clientes?.nombre} />;
        })()}
      </td>),
      mercancia: (<td className="px-2 py-1 align-middle text-muted-foreground text-xs whitespace-nowrap">
        <MercanciaCell items={e.mercancia_items} />
      </td>),
      dua: (<td className="px-2 py-1 align-middle text-right tabular-nums text-muted-foreground text-xs whitespace-nowrap">
        {e.numero_dua ?? "—"}
      </td>),
      bl: (<td className="px-2 py-1 align-middle text-muted-foreground whitespace-nowrap">
        {e.bl_awb ?? "—"}
      </td>),
      eta: (<td className="px-2 py-1 align-middle text-right tabular-nums text-muted-foreground whitespace-nowrap">
        {(() => { const d = parseLocalDate(e.fecha_compromiso); return d ? d.toLocaleDateString("es-DO", { day: "2-digit", month: "2-digit", year: "2-digit" }) : "—"; })()}
      </td>),
      dias: (<td className="px-2 py-1 align-middle text-center whitespace-nowrap w-12 min-w-12">
        {(() => {
          const d = diasRestantes(e);
          if (!d) return <span className="text-muted-foreground">—</span>;
          const tonoDias = tonoAtrasoEta(e.fecha_compromiso ? daysFromToday(e.fecha_compromiso) : null);
          const toneClass = preview.activa ? `expedientes-dias-${tonoDias}` : d.tone === "success"
            ? "text-emerald-600 dark:text-emerald-400"
            : d.tone === "warning"
              ? "text-amber-600 dark:text-amber-400"
              : "text-destructive";
          return (
            <span title={d.full} className={`expedientes-dias-etiqueta inline-flex items-center gap-1 text-xs font-medium tabular-nums ${toneClass}`}>
              {(() => {
                const n = nivelUrgencia(e);
                if (!n) return null;
                const cls = n === "critico"
                  ? "text-red-600 dark:text-red-400"
                  : n === "urgente"
                    ? "text-amber-600 dark:text-amber-400"
                    : "text-yellow-500 dark:text-yellow-300";
                const label = n === "critico"
                  ? "Crítico: plazo legal de presentación vence hoy o mañana"
                  : n === "urgente"
                    ? "ETA urgente (menos de 3 días)"
                    : "Atención: plazo legal de presentación en curso (5 días hábiles)";
                return (
                  <span title={label} aria-label={label}>
                    <AlarmClock className={`h-3.5 w-3.5 ${preview.activa ? "" : cls}`} />
                  </span>
                );
              })()}
              {d.text}
            </span>
          );
        })()}
      </td>),
      puerto: (<td className="exp-puerto-celda px-2 py-1 align-middle text-muted-foreground text-xs whitespace-nowrap">
        {/* Texto plano del puerto, al ancho justo de los nombres cortos; los
            largos se truncan con el nombre completo en el tooltip (criterio CLIENTE). */}
        <TruncatedCell value={e.puerto_arribo} maxClass="max-w-[5rem]" />
      </td>),
      vuce: (<td className="px-2 py-1 align-middle text-right text-muted-foreground text-xs tabular-nums whitespace-nowrap">
        {e.numero_vuce ?? "—"}
      </td>),
      despacho: (<td className="px-2 py-1 align-middle text-right text-muted-foreground text-xs tabular-nums whitespace-nowrap">
        {String(e.numero_igra ?? "").trim() ? e.numero_igra : "—"}
      </td>),
      estado: (<td className="px-2 py-1 align-middle text-center whitespace-nowrap">
        {(() => {
          const fv = e.estado === "verificar" ? fechaVerificacion(e) : null;
          const m = fv ? String(fv).match(/^(\d{4})-(\d{2})-(\d{2})/) : null;
          const fechaVer = m
            ? `${m[3]}/${m[2]}`
            : fv ? new Date(fv).toLocaleDateString("es-DO", { day: "2-digit", month: "2-digit" }) : null;
          const etiquetaVer = fv && fechaVer ? (
            <span title="Fecha programada de verificación" className="text-[10px] text-muted-foreground tabular-nums">
              {fechaVer}
            </span>
          ) : null;
          // Solo el estado del flujo; el dato de pago se consulta en la ficha.
          return (
            <div className="exp-estado-celda">
              <span className="exp-estado-doble">
                {estadoBadge(e.estado)}
                {etiquetaVer}
              </span>
              <span className="exp-estado-unica">
                {estadoBadge(e.estado)}
                {etiquetaVer}
              </span>
            </div>
          );
        })()}
      </td>),
      alerta: (<td className="w-14 min-w-14 max-w-14 px-2 py-1 align-middle text-center whitespace-nowrap">
        {(() => {
          const alertas = alertasExpedienteCompartidas(e, plazosReg, datosAlertasListado?.[e.id]);
          const pin = alertas.find(a => a.id === "pin-dga");
          const presentacion = alertas.find(a => a.id === "presentacion");
          // Group deadline warnings for this compact view without changing either clock.
          const visibles = pin && presentacion
            ? alertas.filter(a => a.id !== "pin-dga").map(a => a.id === "presentacion"
              ? { ...a, corta: `Vencimiento: PIN ${pin.corta}; ${a.corta}` } : a)
            : alertas;
          if (!visibles.length) return null;
          return (
            <TooltipProvider delayDuration={150}>
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button variant="ghost" size="sm" aria-label={`${visibles.length} alertas activas`}
                    className="h-6 w-10 gap-1 p-0 text-[11px] text-muted-foreground tabular-nums">
                    <AlertTriangle className="size-3.5 shrink-0" aria-hidden="true" />
                    <span>{visibles.length}</span>
                  </Button>
                </TooltipTrigger>
                <TooltipContent className="max-w-xs border bg-popover text-popover-foreground">
                  <ul className="space-y-1 text-[11px]">
                    {visibles.map(a => <li key={a.id}>{preview.activa ? a.corta.replace("Etapa estancada", "Estado sin avance") : a.corta}</li>)}
                  </ul>
                </TooltipContent>
              </Tooltip>
            </TooltipProvider>
          );
        })()}
      </td>),
      acciones: (<td className="expedientes-acciones-celda px-1 py-1 align-middle text-right whitespace-nowrap">
        <RastreosEnvioMenu variant="icon" className="h-7 w-7" />
        <WhatsAppButton
          phone={e.clientes?.telefono}
          clientName={e.clientes?.nombre}
          recordType="Expediente"
          recordNumber={e.numero}
          variant="icon"
          className="h-7 w-7"
        />
        <EmailButton
          email={(e.clientes as any)?.email}
          clientName={e.clientes?.nombre}
          recordType="Expediente"
          recordNumber={e.numero}
          variant="icon"
          className="h-7 w-7"
        />
        <Button
          variant="ghost"
          size="icon"
          className="h-7 w-7 text-muted-foreground hover:text-primary"
          disabled={duplicarMut.isPending}
          onClick={() => duplicarMut.mutate(e.id)}
          title="Duplicar expediente"
        >
          <Copy className="h-4 w-4" />
        </Button>
        <Button
          variant="ghost"
          size="icon"
          className="h-7 w-7 text-muted-foreground hover:text-destructive"
          onClick={() => setToTrash({ id: e.id, numero: e.numero })}
          title="Mover a papelera"
        >
          <Trash2 className="h-4 w-4" />
        </Button>
      </td>)
    };
    return <tr data-estado={e.estado ?? "digitar"} className={`hover:bg-muted/30 transition-colors ${rowHighlight(e)}`}>{columnas.map(c => <Fragment key={c}>{celdas[c]}</Fragment>)}</tr>;
  };

  return (
    <div ref={paginaRef} data-escritorio-fijo={escritorioFijo ? "true" : "false"} data-densidad={preferenciasColumnas.densidad} data-colorear-filas={preferenciasColumnas.colorearFilas ? "true" : "false"} data-modo-enfoque={enfoque ? "true" : "false"} className={`max-w-[1600px] mx-auto h-full min-h-0 flex flex-col ${preview.activa ? "expedientes-listado-preview w-full min-w-0 overflow-x-hidden p-3 space-y-2" : "p-3 md:p-4 space-y-3"}`}>
      <div className={`expedientes-listado-encabezados ${preview.activa ? "space-y-1" : "space-y-1.5"} shrink-0`}>
        {preview.activa ? <ExpedientesListadoHeader escritorioFijo={escritorioFijo} tipoLabel={tipoLabel} exportacion={tipo === "exportacion"} contador={filtered.length} total={totalPestana} filtrando={filtrosActivos} cargando={isPending} query={q} onQuery={setQ} onAnterior={preview.alternar} /> : <div className="flex items-center justify-between gap-3 flex-wrap">
          <div className="min-w-0">
            <h1 className="font-display text-lg font-bold leading-tight truncate">Expedientes · {tipoLabel}</h1>
            <p className="expediente-nuevo-subtitle">Expedientes aduanales agrupados por tipo de solicitud.</p>
          </div>
          <div className="flex items-center justify-end gap-1 flex-wrap">
            <HerramientasDgaVuceMenu compacto className="px-2.5" />
            <RastreosEnvioMenu compacto className="px-2.5" />
            <CierreLoteBoton className="px-2.5" />
            {preview.disponible && <Button variant="outline" size="sm" onClick={preview.alternar}>Probar nuevo listado</Button>}
            <Button size="sm" className="px-2.5" asChild>
              <Link to="/expedientes/$id" params={{ id: "nuevo" }} search={{ nuevo: "", solicitud: "", tipo: tipo === "exportacion" ? "exportacion" : "" }}><Plus className="h-4 w-4 mr-1" />{tipo === "exportacion" ? "Nuevo Expediente de Exportación" : "Nuevo Expediente"}</Link>
            </Button>
          </div>
        </div>}
        <div data-marco-franja className="expedientes-listado-controles flex items-center justify-between gap-1.5 flex-wrap">
          <div className={`expedientes-listado-pestanas flex items-center gap-1 min-w-0 max-w-full ${preview.activa ? "flex-nowrap shrink-0" : "flex-wrap"}`}>
            <div className={`flex gap-0.5 rounded-md border p-0.5 bg-card overflow-x-auto max-w-full ${preview.activa ? "h-8 flex-nowrap" : ""}`}>
            <Link to="/expedientes" search={{ tipo: "todos", estado: estadoParam, eta: etaParam }} className={`shrink-0 whitespace-nowrap rounded inline-flex items-center ${preview.activa ? "h-7 px-1.5 gap-1 text-xs" : "px-2 py-1 text-xs gap-1.5"} ${tipo === "todos" ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-muted"}`}>Todos {!preview.activa && <Badge variant="secondary" className="text-[10px] h-4 px-1">{countAll}</Badge>}</Link>
            <Link to="/expedientes" search={{ tipo: "importacion", estado: estadoParam, eta: etaParam }} className={`shrink-0 whitespace-nowrap rounded inline-flex items-center ${preview.activa ? "h-7 px-1.5 gap-1 text-xs" : "px-2 py-1 text-xs gap-1.5"} ${tipo === "importacion" ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-muted"}`}>Importación <Badge variant="secondary" className="text-[10px] h-4 px-1">{countImp}</Badge></Link>
            <Link to="/expedientes" search={{ tipo: "exportacion", estado: estadoParam, eta: etaParam }} className={`shrink-0 whitespace-nowrap rounded inline-flex items-center ${preview.activa ? "h-7 px-1.5 gap-1 text-xs" : "px-2 py-1 text-xs gap-1.5"} ${tipo === "exportacion" ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-muted"}`}>Exportación <Badge variant="secondary" className="text-[10px] h-4 px-1">{countExp}</Badge></Link>
            <Link to="/expedientes" search={{ tipo: "facturados", estado: estadoParam, eta: etaParam }} className={`shrink-0 whitespace-nowrap rounded inline-flex items-center ${preview.activa ? "h-7 px-1.5 gap-1 text-xs" : "px-2 py-1 text-xs gap-1.5"} ${tipo === "facturados" ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-muted"}`}>Facturados <Badge variant="secondary" className="text-[10px] h-4 px-1">{countFact}</Badge></Link>
            <Link to="/expedientes" search={{ tipo: "completados", estado: estadoParam, eta: etaParam }} className={`shrink-0 whitespace-nowrap rounded inline-flex items-center ${preview.activa ? "h-7 px-1.5 gap-1 text-xs" : "px-2 py-1 text-xs gap-1.5"} ${tipo === "completados" ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-muted"}`}>Completados <Badge variant="secondary" className="text-[10px] h-4 px-1">{countComp}</Badge></Link>
            </div>
            <Link to="/expedientes/correo" className={`${preview.activa ? "h-8 px-1.5 gap-1" : "px-2 py-1 gap-1.5"} text-xs rounded border inline-flex items-center hover:bg-muted ${pendientesCorreo > 0 ? "border-destructive/40 bg-destructive/5 text-destructive" : preview.activa ? "bg-muted/40 text-muted-foreground/70 border-border/60" : "bg-card text-muted-foreground"}`} title="Solicitudes recibidas por correo (borradores por confirmar)">Por correo <Badge variant={pendientesCorreo > 0 ? "destructive" : "secondary"} className="text-[10px] h-4 px-1">{pendientesCorreo}</Badge></Link>
            {!preview.activa && <span className="text-xs text-muted-foreground whitespace-nowrap shrink-0">{filtered.length} expedientes</span>}
          </div>
          <div className={`expedientes-listado-filtros flex items-center gap-0.5 justify-end ${preview.activa ? "flex-none flex-nowrap [&>button]:shrink-0" : "flex-wrap flex-1 min-w-[min(100%,520px)]"}`}>
            {escritorioFijo ? <div className="inline-flex h-8 shrink-0 items-stretch" role="group" aria-label="Filtrar">
              <Popover>
              <PopoverTrigger asChild><Button variant="outline" size="sm" className={`h-8 gap-1 px-2 text-xs ${filtrosFranja > 0 ? "rounded-r-none border-r-0 border-[#1e3a8a] bg-[#1e3a8a] text-white hover:bg-[#1e40af] hover:text-white" : ""}`}><ListFilter className="size-3.5" />Filtros{filtrosFranja > 0 ? ` · ${filtrosFranja}` : ""}<ChevronDown className="size-3.5" /></Button></PopoverTrigger>
              <PopoverContent align="end" className="flex w-60 flex-col items-stretch gap-1.5 p-2">
            <Select value={estado} onValueChange={setEstado}>
              <SelectTrigger title={estado === "todos" ? "Todos los estados" : "Estado seleccionado"} className={`${escritorioFijo ? "w-full" : preview.activa ? "w-[118px]" : "w-[136px]"} px-2 h-8 text-xs ${preview.activa && estado !== "todos" ? "border-primary bg-primary text-primary-foreground" : ""}`}>{preview.activa ? <span className="truncate">{estado === "todos" ? "Estado: todos" : `Estado: ${estado.includes(",") ? "Dashboard" : ESTADO_LABEL[estado] ?? estado}`}</span> : <SelectValue />}</SelectTrigger>
              <SelectContent>
                <SelectItem value="todos">Todos los estados</SelectItem>
                {estado.includes(",") && <SelectItem value={estado}>Estados del Dashboard</SelectItem>}
                {ESTADOS_FILTRO.map((e) => <SelectItem key={e} value={e}>{ESTADO_LABEL[e]}</SelectItem>)}
              </SelectContent>
            </Select>
            <Select value={etaFilter} onValueChange={(v) => {
              setEtaFilter(v);
              navigate({ search: (prev) => ({ ...prev, eta: v === "7" ? 7 : undefined }) });
            }}>
              <SelectTrigger title={etaFilter === "all" ? "Cualquier ETA" : "Por llegar en 7 días o menos"} className={`${escritorioFijo ? "w-full" : preview.activa ? "w-[100px]" : "w-[118px]"} px-2 h-8 text-xs ${preview.activa && etaFilter !== "all" ? "border-primary bg-primary text-primary-foreground" : ""}`}>{preview.activa ? <span className="truncate">{etaFilter === "all" ? "ETA: todas" : "ETA: ≤7 días"}</span> : <SelectValue />}</SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Cualquier ETA</SelectItem>
                <SelectItem value="7">Por llegar (≤7 días)</SelectItem>
              </SelectContent>
            </Select>
            <Button variant="ghost" size="sm" className="h-7 self-end px-2 text-xs" onClick={limpiarFiltrosPanel} disabled={filtrosFranja === 0}>Limpiar</Button>
              </PopoverContent>
            </Popover>
              {filtrosFranja > 0 && <Button variant="outline" size="sm" className="h-8 w-6 rounded-l-none border-l border-l-white/30 border-[#1e3a8a] bg-[#1e3a8a] p-0 text-white hover:bg-[#1e40af] hover:text-white" onClick={limpiarFiltrosPanel} title="Quitar filtros" aria-label="Quitar filtros"><X className="size-3.5" /></Button>}
            </div> : null}
            {escritorioFijo && <Toggle
              pressed={soloUrgentes}
              onPressedChange={setSoloUrgentes}
              size="sm"
              className={preview.activa ? `expedientes-filtro-urgente h-8 shrink-0 border px-1.5 gap-1 ${escritorioFijo ? "ml-1" : ""}` : "px-2 gap-1 data-[state=on]:bg-orange-100 data-[state=on]:text-orange-700 dark:data-[state=on]:bg-orange-950/40 dark:data-[state=on]:text-orange-300"}
              title="Filtrar expedientes urgentes: plazo legal de presentación (5 días hábiles desde la llegada real) o ETA a menos de 3 días"
            >
              {preview.activa && soloUrgentes ? <Check className="h-3.5 w-3.5" /> : <AlarmClock className="h-3.5 w-3.5" />}
              <span className="text-xs">Solo urgentes ETA</span>
            </Toggle>}
            {escritorioFijo ? null : <>
            <Select value={estado} onValueChange={setEstado}>
              <SelectTrigger title={estado === "todos" ? "Todos los estados" : "Estado seleccionado"} className={`${escritorioFijo ? "w-full" : preview.activa ? "w-[118px]" : "w-[136px]"} px-2 h-8 text-xs ${preview.activa && estado !== "todos" ? "border-primary bg-primary text-primary-foreground" : ""}`}>{preview.activa ? <span className="truncate">{estado === "todos" ? "Estado: todos" : `Estado: ${estado.includes(",") ? "Dashboard" : ESTADO_LABEL[estado] ?? estado}`}</span> : <SelectValue />}</SelectTrigger>
              <SelectContent>
                <SelectItem value="todos">Todos los estados</SelectItem>
                {estado.includes(",") && <SelectItem value={estado}>Estados del Dashboard</SelectItem>}
                {ESTADOS_FILTRO.map((e) => <SelectItem key={e} value={e}>{ESTADO_LABEL[e]}</SelectItem>)}
              </SelectContent>
            </Select>
            <Select value={etaFilter} onValueChange={(v) => {
              setEtaFilter(v);
              navigate({ search: (prev) => ({ ...prev, eta: v === "7" ? 7 : undefined }) });
            }}>
              <SelectTrigger title={etaFilter === "all" ? "Cualquier ETA" : "Por llegar en 7 días o menos"} className={`${escritorioFijo ? "w-full" : preview.activa ? "w-[100px]" : "w-[118px]"} px-2 h-8 text-xs ${preview.activa && etaFilter !== "all" ? "border-primary bg-primary text-primary-foreground" : ""}`}>{preview.activa ? <span className="truncate">{etaFilter === "all" ? "ETA: todas" : "ETA: ≤7 días"}</span> : <SelectValue />}</SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Cualquier ETA</SelectItem>
                <SelectItem value="7">Por llegar (≤7 días)</SelectItem>
              </SelectContent>
            </Select>
            <Toggle
              pressed={soloUrgentes}
              onPressedChange={setSoloUrgentes}
              size="sm"
              className={preview.activa ? `expedientes-filtro-urgente h-8 shrink-0 border px-1.5 gap-1 ${escritorioFijo ? "ml-1" : ""}` : "px-2 gap-1 data-[state=on]:bg-orange-100 data-[state=on]:text-orange-700 dark:data-[state=on]:bg-orange-950/40 dark:data-[state=on]:text-orange-300"}
              title="Filtrar expedientes urgentes: plazo legal de presentación (5 días hábiles desde la llegada real) o ETA a menos de 3 días"
            >
              {preview.activa && soloUrgentes ? <Check className="h-3.5 w-3.5" /> : <AlarmClock className="h-3.5 w-3.5" />}
              <span className="text-xs">Solo urgentes ETA</span>
            </Toggle>
            </>}
            {preview.activa && escritorioFijo && <span aria-hidden className="mx-1 h-5 w-px shrink-0 bg-border" />}
            {preview.activa && <ExpedientesColumnas {...preferenciasColumnas} ordenable={escritorioFijo} />}
            {preview.activa && <DropdownMenu>
              <DropdownMenuTrigger asChild><Button variant="outline" size="sm" className="h-8 gap-1 px-2 text-xs" disabled={gruposNavegacion.length === 0}><Layers className="size-3.5" />Grupos<ChevronDown className="size-3.5" /></Button></DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="max-h-[70vh] w-64 overflow-y-auto">
                <DropdownMenuItem onSelect={() => colapsarTodos(false)}><ChevronsUpDown className="size-3.5" />Expandir todos</DropdownMenuItem>
                <DropdownMenuItem onSelect={() => colapsarTodos(true)}><ChevronsDownUp className="size-3.5" />Contraer todos</DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuLabel className="text-[11px] text-muted-foreground">Ir a grupo</DropdownMenuLabel>
                {gruposNavegacion.map(grupo => <DropdownMenuItem key={grupo.clave} onSelect={() => abrirDesdeGrupo(grupo.clave)}>
                  <span className="flex w-full items-center justify-between gap-4"><span>{grupo.etiquetaChip}</span><span className="tabular-nums text-muted-foreground">{grupo.filas.length}</span></span>
                </DropdownMenuItem>)}
              </DropdownMenuContent>
            </DropdownMenu>}
            {preview.activa && escritorioFijo && <Button variant="outline" size="sm" className="h-8 w-8 shrink-0 p-0" onClick={() => preferenciasColumnas.guardarModoEnfoque(true)} title="Modo enfoque: tabla a casi toda la pantalla (Esc para volver)" aria-label="Modo enfoque"><Maximize2 className="size-3.5" /></Button>}
            {preview.activa && !escritorioFijo && filtrosActivos && <Button variant="ghost" size="sm" className="h-8 gap-1 px-2 text-[13px]" onClick={quitarFiltros} title="Quitar filtros" aria-label="Quitar filtros"><X className="size-3.5" />{escritorioFijo ? null : [q.trim().length > 0, estado !== "todos", etaFilter !== "all", soloUrgentes].filter(Boolean).length > 1 ? "Quitar filtros" : "Quitar filtro"}</Button>}
            {!preview.activa && <SearchInput aria-label="Buscar en expedientes" placeholder="Buscar por BL/AWB, expediente, cliente, mercancía o contenedor..." value={q} onValueChange={setQ} className="min-w-[120px] h-8 flex-1 max-w-xs" inputClassName="h-8 text-[13px]" />}
          </div>
        </div>
      </div>

      {completadosCoincidentes > 0 && <div role="status" className="flex min-w-0 flex-wrap items-center gap-2 text-[13px] text-muted-foreground"><span>Hay {completadosCoincidentes} {completadosCoincidentes === 1 ? "coincidencia" : "coincidencias"} en Completados</span><Button variant="link" size="sm" className="h-6 px-1" onClick={verCompletados}>Ver</Button></div>}
      <Card className="overflow-hidden flex-1 min-w-0 min-h-0 flex flex-col">
        <CardContent className={`p-0 flex-1 min-w-0 min-h-0 ${preview.activa ? "flex flex-col" : ""}`}>
          {preview.activa && isPending && <p role="status" className="px-4 py-8 text-center text-sm text-muted-foreground">Cargando expedientes…</p>}
          {preview.activa && isError && <div role="alert" className="px-4 py-8 text-center text-sm text-destructive">No se pudieron cargar todos los expedientes.<Button variant="outline" size="sm" className="ml-2" onClick={() => { void refetch(); }}>Reintentar</Button></div>}
          {filtered.length === 0 && !(preview.activa && (isPending || isError)) && (
            <div className="px-4 py-8 text-center text-muted-foreground text-sm"><ListadoSinResultados busqueda={q} filtrosActivos={estado !== "todos" || etaFilter !== "all" || soloUrgentes} onLimpiarBusqueda={() => setQ("")} onLimpiarFiltros={limpiarFiltrosPanel} mensajeVacio={tipo === "completados" ? "Aún no hay Expedientes Completados. Se completan desde «Requisitos de cierre» en un Facturado o con «Completar en lote»." : "Sin expedientes. Crea uno con \"Nuevo Expediente\" o súbelo por OCR."} /></div>
          )}
          <EncabezadosExpedientesOrdenables orden={preferenciasColumnas.orden} onMover={preferenciasColumnas.mover} activo={escritorioFijo}>
          <div ref={tablaRef} className={`expedientes-tabla-wrap overflow-auto ${preview.activa ? "min-h-0 flex-1" : "h-full"}`} onScroll={evento => {
            scrollSesion.current = { top: evento.currentTarget.scrollTop, left: evento.currentTarget.scrollLeft };
          }}>
            {gruposVisibles.map((g) => {
              const rows = grupos[g];
              if (rows.length === 0) return null;
              return (
                <div key={g}>
                  {!preview.activa && mostrarBarrasTipo && <div className="h-7 px-3 py-1 bg-muted/60 border-y flex items-center gap-2 sticky top-0 left-0 z-10">
                    <span className={`${preview.activa ? "text-[11px]" : "text-xs"} font-semibold uppercase tracking-wide text-foreground/80`}>{grupoLabel[g]}</span>
                    <Badge variant="secondary" className="text-[10px]">{rows.length}</Badge>
                  </div>}
                  <table data-grupo-principal={preview.activa && mostrarBarrasTipo ? "true" : "false"} style={escritorioFijo ? { minWidth: `${anchoTablaFija(columnas) / 16}rem` } : undefined} className={`expedientes-tabla w-full text-[13px] border-separate border-spacing-0 ${preview.activa ? "expedientes-tabla-preview" : ""}`}>
                    {preview.activa && <colgroup>{columnas.map(c => <col key={c} className={`expedientes-col-${c}`} style={escritorioFijo ? { width: `${ANCHOS_COLUMNAS_FIJAS[c] / 16}rem` } : undefined} />)}</colgroup>}
                    <thead className={`sticky-table-header bg-muted/30 border-b ${preview.activa ? "" : "[&_th]:top-[33px]"}`}>
                      {preview.activa && mostrarBarrasTipo && <tr className="expedientes-banda-tipo">
                        <th colSpan={columnas.length}>
                          <div className="expedientes-rotulo-tipo sticky left-0 flex h-5 w-fit items-center gap-2 px-3">
                            <span className="text-[11px] font-semibold uppercase tracking-wide text-foreground">{grupoLabel[g]}</span>
                            <span className="text-[10px] tabular-nums text-muted-foreground">{rows.length}</span>
                          </div>
                        </th>
                      </tr>}
                      {(() => {
                        const fila = <tr>{columnas.map(c => {
                          const encabezados: Record<ColumnaExpediente, React.ReactNode> = {
                            numero: (<Th k="numero" columna="numero" className="expedientes-celda-numero px-2 whitespace-nowrap">Expediente</Th>),
                            cliente: (<Th k="cliente" columna="cliente" className="px-2 whitespace-nowrap">Cliente</Th>),
                            mercancia: (<ThSimple columna="mercancia">Mercancía</ThSimple>),
                            dua: (<Th k="numero_dua" columna="dua" className="px-2 whitespace-nowrap">DUA</Th>),
                            bl: (<Th k="bl_awb" columna="bl" className="px-2 whitespace-nowrap">BL / AWB</Th>),
                            eta: (<Th k="fecha_compromiso" columna="eta" className="px-2 whitespace-nowrap">ETA</Th>),
                            dias: (<ThSimple columna="dias" className="w-12 min-w-12">Días</ThSimple>),
                            puerto: (<Th k="puerto_arribo" columna="puerto" className="px-2 whitespace-nowrap exp-puerto-col">Puerto</Th>),
                            vuce: (<Th k="numero_vuce" columna="vuce" className="px-2 whitespace-nowrap">Permiso VUCE</Th>),
                            despacho: (<Th k="numero_igra" columna="despacho" className="px-2 whitespace-nowrap">N.º Despacho</Th>),
                            estado: (<Th k="estado" columna="estado" className="px-2 whitespace-nowrap">Estado</Th>),
                            alerta: (<ThSimple columna="alerta" className="w-14 min-w-14 max-w-14">Alerta</ThSimple>),
                            acciones: (<th data-columna-id="acciones" aria-label="Acciones" className="px-1 py-1.5 text-center text-[11px] font-semibold uppercase tracking-wider text-muted-foreground"></th>)
                          };
                          return <Fragment key={c}>{encabezados[c]}</Fragment>;
                        })}</tr>;
                        return escritorioFijo
                          ? <FilaEncabezadosExpedientesOrdenables orden={preferenciasColumnas.orden}>{fila}</FilaEncabezadosExpedientesOrdenables>
                          : fila;
                      })()}
                    </thead>

                    <tbody className="divide-y">
                      {subgruposDe(g, rows).map(grupo => {
                        const ordenadas = [...grupo.filas].sort(cmp);
                        const paginacion = paginarExpedientes(ordenadas, paginas[grupo.clave] ?? 1, preview.activa ? preferenciasColumnas.filasPorPagina : 0);
                        const visibles = preview.activa ? paginacion.filas : ordenadas;
                        return <Fragment key={grupo.clave}>
                          <EstadoDivider label={grupo.etiqueta} groupKey={grupo.clave} count={grupo.filas.length} />
                          {!colapsados[grupo.clave] && visibles.map((e: any) => <ExpedienteRow key={e.id} e={e} />)}
                          {preview.activa && !colapsados[grupo.clave] && <ExpedientesPaginador
                            etiqueta={grupo.etiqueta}
                            colSpan={columnas.length}
                            pagina={paginacion.pagina}
                            totalPaginas={paginacion.totalPaginas}
                            desde={paginacion.desde}
                            hasta={paginacion.hasta}
                            total={paginacion.total}
                            onPagina={pagina => cambiarPagina(grupo.clave, pagina)}
                          />}
                        </Fragment>;
                      })}
                    </tbody>
                  </table>
                </div>
              );
            })}
          </div>
          </EncabezadosExpedientesOrdenables>
          {preview.activa && <div className="flex h-8 shrink-0 items-center gap-3 border-t bg-card px-3">
            <span data-testid="expedientes-total" className="text-[12px] font-medium tabular-nums" aria-live="polite">Total: {filtered.length} expedientes</span>
            <Select value={String(preferenciasColumnas.filasPorPagina)} onValueChange={valor => preferenciasColumnas.guardarFilasPorPagina(normalizarFilasPorPagina(valor))}>
              <SelectTrigger className="h-6 w-[128px] shrink-0 px-2 text-[12px]" aria-label="Filas por página" title="Filas por página"><SelectValue /></SelectTrigger>
              <SelectContent align="start" side="top">
                <SelectItem value="10">10 por página</SelectItem>
                <SelectItem value="25">25 por página</SelectItem>
                <SelectItem value="50">50 por página</SelectItem>
                <SelectItem value="0">Todos</SelectItem>
              </SelectContent>
            </Select>
            {enfoque && <Button variant="ghost" size="sm" className="h-6 gap-1 px-2 text-[12px]" onClick={() => preferenciasColumnas.guardarModoEnfoque(false)} title="Salir del modo enfoque (Esc)"><Minimize2 className="size-3.5" />Salir del enfoque · Esc</Button>}
          </div>}
        </CardContent>
      </Card>

      <AlertDialog open={!!toTrash} onOpenChange={(o) => !o && setToTrash(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Mover a la papelera</AlertDialogTitle>
            <AlertDialogDescription>
              ¿Estás seguro de que deseas mover el expediente <strong className="expediente-numero">{toTrash?.numero}</strong> a la papelera?
              Podrás restaurarlo más adelante desde la sección Papelera.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={trashMut.isPending}>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              disabled={trashMut.isPending}
              onClick={(ev) => { ev.preventDefault(); if (toTrash) trashMut.mutate(toTrash.id); }}
            >
              {trashMut.isPending ? "Moviendo…" : "Mover a papelera"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
