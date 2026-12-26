import { leerTodasLasFilas } from "@/lib/lectura-completa";
import { MarcoEncabezado } from "@/components/marco-comun";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Badge } from "@/components/ui/badge";
import { BadgeAeropuerto } from "@/components/badge-aeropuerto";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { RotateCcw, Trash2, ShieldAlert } from "lucide-react";
import { useMemo, useState, type ReactNode } from "react";
import { toast } from "@/lib/avisos";
import { fmtLocalDate } from "@/lib/dates";
import { fmtRD } from "@/lib/facturas-ecf";
import { useCurrentUser, useMyRoles } from "@/lib/auth-hooks";
import { PapeleraDocumentosLote } from "@/components/documentos-papelera-lote";
import { BarraSeleccionLote, CasillaSeleccionarTodo, ConfirmarLoteDialog } from "@/components/papelera-lote";
import { PaginaTabla, TarjetaTabla, ContenidoTabla, ZonaTabla, BarraTabla } from "@/components/tabla-zona";
import { ColumnasTablaMenu, useColumnasTabla } from "@/components/tabla-columnas";
import type { ColumnaTabla } from "@/lib/tabla-columnas";
import { alternarFila, auditoriaLote, enLotesPapelera, resumenLote, type AccionLote, type FilaLote } from "@/lib/papelera-lote";

type Kind = "expedientes" | "solicitudes" | "permisos" | "transportes" | "cotizaciones" | "ordenes" | "facturas_ecf" | "operaciones_logistica" | "gastos";

export const Route = createFileRoute("/_authenticated/expedientes/papelera")({
  head: () => ({ meta: [
    { title: "Papelera de Reciclaje | ADECOMEX Flow" },
    { name: "description", content: "Papelera de Reciclaje: consulta y gestión en ADECOMEX Flow." },
    { property: "og:title", content: "Papelera de Reciclaje | ADECOMEX Flow" },
    { property: "og:description", content: "Papelera de Reciclaje: consulta y gestión en ADECOMEX Flow." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  component: Papelera,
});


// Cada pestaña es la misma tabla común: identificador fijo, columnas elegibles por persona y Acciones al final.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Fila = Record<string, any>;
type Col = ColumnaTabla<string> & { clase?: string; celda: (r: Fila) => ReactNode };
type DefPestana = {
  pestana: string; titulo: string; vacio: string; etiqueta: (r: Fila) => string;
  /** Importe del registro, solo en pestañas con montos: se suma en la confirmación. */
  monto?: (r: Fila) => number; columnas: readonly Col[];
};
const fechaHora = (v: unknown) => (v ? new Date(String(v)).toLocaleString("es-DO") : "—");
const eliminadoEl: Col = { id: "eliminado", etiqueta: "Eliminado el", clase: "text-xs text-muted-foreground", celda: (r) => fechaHora(r["eliminado_en"] ?? r["deleted_at"]) };
const cliente: Col = { id: "cliente", etiqueta: "Cliente", celda: (r) => r["clientes"]?.nombre ?? "—" };
const estado = (limpiar = true): Col => ({ id: "estado", etiqueta: "Estado", celda: (r) => <Badge variant="outline">{limpiar ? String(r["estado"] ?? "").replaceAll("_", " ") : r["estado"]}</Badge> });
const numeroExp: Col = { id: "expediente", etiqueta: "Expediente", clase: "text-xs expediente-numero", celda: (r) => r["expedientes"]?.numero ?? "—" };

const DEFS: Record<Kind, DefPestana> = {
  expedientes: {
    pestana: "Expedientes", titulo: "Expedientes eliminados", vacio: "Sin expedientes en papelera.", etiqueta: (r) => r["numero"] ?? "—",
    columnas: [
      { id: "numero", etiqueta: "Expediente", fija: true, clase: "expediente-numero", celda: (r) => r["numero"] },
      cliente,
      { id: "dua", etiqueta: "DUA", clase: "text-xs", celda: (r) => r["numero_dua"] ?? "—" },
      { id: "bl", etiqueta: "BL / AWB", clase: "text-muted-foreground", celda: (r) => r["bl_awb"] ?? "—" },
      { id: "eta", etiqueta: "ETA", celda: (r) => fmtLocalDate(r["fecha_compromiso"]) },
      { id: "puerto", etiqueta: "Puerto Arribo", clase: "text-xs", celda: (r) => <span className="inline-flex items-center gap-1.5">{r["puerto_arribo"] ?? "—"}<BadgeAeropuerto codigo={r["puerto_arribo_codigo"]} compacto /></span> },
      estado(), eliminadoEl,
    ],
  },
  solicitudes: {
    pestana: "Solicitudes", titulo: "Solicitudes eliminadas", vacio: "Sin solicitudes en papelera.", etiqueta: (r) => r["numero"] ?? "—",
    columnas: [
      { id: "numero", etiqueta: "Número", fija: true, clase: "font-medium", celda: (r) => r["numero"] },
      cliente,
      { id: "tipo", etiqueta: "Tipo", clase: "text-muted-foreground", celda: (r) => r["tipo_operacion"] ?? "—" },
      { id: "origen", etiqueta: "Origen", celda: (r) => r["origen"] ?? "—" },
      { id: "arribo", etiqueta: "Arribo", celda: (r) => fmtLocalDate(r["fecha_arribo_est"]) },
      { id: "prioridad", etiqueta: "Prioridad", celda: (r) => <Badge className="bg-muted text-muted-foreground border-transparent">{r["prioridad"]}</Badge> },
      { id: "estado", etiqueta: "Estado", celda: (r) => <Badge className="bg-primary/10 text-primary border-transparent">{String(r["estado"] ?? "").replace("_", " ")}</Badge> },
      eliminadoEl,
    ],
  },
  permisos: {
    pestana: "Permisos VUCE", titulo: "Permisos VUCE eliminados", vacio: "Sin permisos VUCE en papelera.", etiqueta: (r) => r["numero"] ?? "—",
    columnas: [
      { id: "numero", etiqueta: "N° Permiso VUCE", fija: true, clase: "font-medium", celda: (r) => r["numero"] },
      numeroExp, cliente,
      { id: "tipo", etiqueta: "Tipo", clase: "text-muted-foreground", celda: (r) => r["tipo"] ?? "—" },
      estado(),
      { id: "vence", etiqueta: "Vence", clase: "text-xs", celda: (r) => fmtLocalDate(r["fecha_vencimiento"]) },
      eliminadoEl,
    ],
  },
  transportes: {
    pestana: "Transportes", titulo: "Transportes eliminados", vacio: "Sin transportes en papelera.", etiqueta: (r) => r["numero_viaje"] ?? "—",
    columnas: [
      { id: "numero", etiqueta: "N° Viaje", fija: true, clase: "font-medium", celda: (r) => r["numero_viaje"] },
      numeroExp, cliente,
      { id: "tipo", etiqueta: "Tipo", clase: "text-muted-foreground", celda: (r) => r["tipo"] ?? "—" },
      { id: "transportista", etiqueta: "Transportista", celda: (r) => r["transportista"] ?? "—" },
      { id: "eta", etiqueta: "ETA", clase: "text-xs", celda: (r) => fmtLocalDate(r["eta"]) },
      estado(), eliminadoEl,
    ],
  },
  cotizaciones: {
    pestana: "Cotizaciones", titulo: "Cotizaciones eliminadas", vacio: "Sin cotizaciones en papelera.", etiqueta: (r) => r["numero"] ?? "—",
    columnas: [
      { id: "numero", etiqueta: "Número", fija: true, clase: "font-medium", celda: (r) => r["numero"] },
      cliente,
      { id: "mercancia", etiqueta: "Mercancía", clase: "text-muted-foreground", celda: (r) => r["tipo_mercancia"] ?? "—" },
      { id: "origen", etiqueta: "Origen", celda: (r) => r["origen"] ?? "—" },
      { id: "destino", etiqueta: "Destino", celda: (r) => r["destino"] ?? "—" },
      { id: "vigencia", etiqueta: "Vigencia", clase: "text-xs", celda: (r) => fmtLocalDate(r["fecha_vigencia"]) },
      estado(), eliminadoEl,
    ],
  },
  ordenes: {
    pestana: "Órdenes", titulo: "Órdenes eliminadas", vacio: "Sin órdenes en papelera.", etiqueta: (r) => r["numero"] ?? "—",
    columnas: [
      { id: "numero", etiqueta: "Número", fija: true, clase: "font-medium", celda: (r) => r["numero"] },
      { id: "cotizacion", etiqueta: "Cotización", clase: "text-xs text-muted-foreground", celda: (r) => r["cot_numero"] ?? "—" },
      cliente, estado(false), eliminadoEl,
    ],
  },
  facturas_ecf: {
    pestana: "Facturas", titulo: "Facturas eliminadas", vacio: "Sin facturas en papelera.", etiqueta: (r) => r["encf"] ?? "—", monto: (r) => Number(r["monto_total"] || 0),
    columnas: [
      { id: "numero", etiqueta: "e-NCF", fija: true, clase: "font-mono font-medium", celda: (r) => r["encf"] },
      { id: "cliente", etiqueta: "Cliente", celda: (r) => <><div className="font-medium">{r["cliente_razon_social"] ?? "—"}</div>{r["cliente_rnc"] && <div className="text-xs text-muted-foreground">RNC {r["cliente_rnc"]}</div>}</> },
      { id: "tipo", etiqueta: "Tipo", celda: (r) => <Badge variant="outline">{r["tipo_comprobante"]}</Badge> },
      { id: "monto", etiqueta: "Monto Total", clase: "text-right font-semibold tabular-nums", celda: (r) => fmtRD(r["monto_total"]) },
      { id: "emision", etiqueta: "Fecha Emisión", clase: "text-xs", celda: (r) => fmtLocalDate(r["fecha_emision"]) },
      eliminadoEl,
    ],
  },
  operaciones_logistica: {
    pestana: "Logística", titulo: "Operaciones logísticas eliminadas", vacio: "Sin operaciones logísticas en papelera.", etiqueta: (r) => r["numero"] ?? "—",
    columnas: [
      { id: "numero", etiqueta: "Número", fija: true, clase: "font-medium", celda: (r) => r["numero"] },
      cliente,
      { id: "tipo", etiqueta: "Tipo", clase: "capitalize text-muted-foreground", celda: (r) => r["tipo"] ?? "—" },
      estado(), eliminadoEl,
    ],
  },
  gastos: {
    pestana: "Gastos", titulo: "Gastos eliminados", vacio: "Sin gastos en papelera.", etiqueta: (r) => `${r["concepto"] ?? "Gasto"} · ${r["expedientes"]?.numero ?? ""}`, monto: (r) => Number(r["monto"] || 0),
    columnas: [
      { id: "numero", etiqueta: "Expediente", fija: true, clase: "expediente-numero", celda: (r) => r["expedientes"]?.numero ?? "—" },
      { id: "concepto", etiqueta: "Concepto", celda: (r) => r["concepto"] ?? "—" },
      { id: "monto", etiqueta: "Monto", clase: "text-right tabular-nums", celda: (r) => fmtRD(Number(r["monto"] || 0)) },
      { id: "fecha", etiqueta: "Fecha", celda: (r) => (r["fecha"] ? fmtLocalDate(r["fecha"]) : "—") },
      eliminadoEl,
    ],
  },
};
const SIN_REGISTROS: Fila[] = [];
const mensajeError = (e: unknown) => (e instanceof Error ? e.message : typeof e === "object" && e && "message" in e ? String((e as { message: unknown }).message) : String(e));

/** Tabla de una pestaña con selección por lote. Restaurar y eliminar (una fila o varias) pasan por la misma confirmación. */
function TablaRegistros({ kind, filas, cargando }: { kind: Kind; filas: Fila[]; cargando: boolean }) {
  const def = DEFS[kind];
  const qc = useQueryClient();
  const { user } = useCurrentUser();
  const columnas = useColumnasTabla(user?.id, `papelera-${kind}`, def.columnas);
  const { ve } = columnas;
  const [sel, setSel] = useState<Set<string>>(new Set());
  const [accion, setAccion] = useState<{ tipo: AccionLote; ids: string[] } | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const filasLote = useMemo<FilaLote[]>(() => filas.map((r) => ({ id: String(r["id"]), etiqueta: def.etiqueta(r), ...(def.monto ? { monto: def.monto(r) } : {}) })), [filas, def]);
  const visibles = useMemo(() => filasLote.map((f) => f.id), [filasLote]);
  const resumen = resumenLote(filasLote, sel);
  const enAccion = accion ? resumenLote(filasLote, new Set(accion.ids)) : null;
  const cols = def.columnas.filter((c) => c.fija || ve(c.id));

  const ejecutar = async (confirmacion: string) => {
    if (!accion || !enAccion) return;
    setOcupado(true);
    if (kind === "gastos") {
      // El control de Administrador, el aviso y la Auditoría son atómicos en el servidor.
      const { data, error } = await supabase.rpc("gastos_papelera_lote", {
        p_ids: enAccion.elegidas.map((f) => f.id), p_accion: accion.tipo,
        p_aviso: accion.tipo === "restaurar", p_confirmacion: confirmacion,
      });
      if (error) toast.error(mensajeError(error), { duration: 10000 });
      else {
        toast.success(`${data} gasto(s) ${accion.tipo === "restaurar" ? "restaurados" : "eliminados permanentemente"}, con Auditoría.`);
        qc.invalidateQueries({ queryKey: ["gastos"] });
        qc.invalidateQueries({ queryKey: ["papelera-gastos"] });
        qc.invalidateQueries({ queryKey: ["rentabilidad"] });
        setAccion(null); setSel(new Set());
      }
      setOcupado(false);
      return;
    }
    const hechos: FilaLote[] = []; const fallidos: FilaLote[] = []; let error: string | null = null;
    for (const lote of enLotesPapelera(enAccion.elegidas)) {
      const ids = lote.map((f) => f.id);
      const r = accion.tipo === "eliminar"
        ? await supabase.from(kind).delete().in("id", ids)
        : await supabase.from(kind).update({ eliminado_en: null, eliminado_por: null }).in("id", ids);
      if (r.error) { fallidos.push(...lote); error = mensajeError(r.error); } else hechos.push(...lote);
    }
    if (hechos.length) {
      // Una sola línea de Auditoría por lote.
      const { error: ea } = await supabase.from("auditoria").insert(auditoriaLote({ accion: accion.tipo, pestana: def.pestana, hechos, fallidos, error }));
      if (ea) toast.warning(`El lote se aplicó, pero no se pudo anotar su línea de Auditoría: ${ea.message}`, { duration: 10000 });
      toast.success(accion.tipo === "restaurar" ? `${hechos.length} registro(s) restaurados.` : `${hechos.length} registro(s) eliminados permanentemente.`);
    }
    if (fallidos.length) toast.error(`${fallidos.length} registro(s) no se pudieron ${accion.tipo === "restaurar" ? "restaurar" : "eliminar"}: ${error ?? ""}`, { duration: 10000 });
    qc.invalidateQueries({ queryKey: [kind] });
    qc.invalidateQueries({ queryKey: [`papelera-${kind}`] });
    if (kind === "operaciones_logistica") qc.invalidateQueries({ queryKey: ["operaciones-logistica"] });
    setOcupado(false); setAccion(null); setSel(new Set());
  };

  if (cargando) return <div className="py-6 text-center text-sm text-muted-foreground">Cargando…</div>;
  if (!filas.length) return <div className="py-8 text-center text-sm text-muted-foreground">{def.vacio}</div>;
  return (
    <>
      <TarjetaTabla>
        <BarraTabla>
          <span className="text-[13px] font-medium">{def.titulo}: {filas.length}</span>
          <BarraSeleccionLote cantidad={resumen.cantidad} suma={resumen.suma} ocupado={ocupado}
            onRestaurar={() => setAccion({ tipo: "restaurar", ids: resumen.elegidas.map((f) => f.id) })}
            onEliminar={() => setAccion({ tipo: "eliminar", ids: resumen.elegidas.map((f) => f.id) })}
            onCancelar={() => setSel(new Set())} />
          <div className="ml-auto"><ColumnasTablaMenu {...columnas} /></div>
        </BarraTabla>
        <ContenidoTabla className="p-0">
          <ZonaTabla aria-label={def.titulo}>
            <table className="w-full min-w-[44rem] text-sm">
              <thead className="text-xs text-muted-foreground">
                <tr>
                  <th className="w-8 px-2 py-2"><CasillaSeleccionarTodo visibles={visibles} seleccion={sel} onCambio={setSel} /></th>
                  {cols.map((c) => <th key={c.id} className={`px-2 py-2 ${c.clase?.includes("text-right") ? "text-right" : "text-left"}`}>{c.etiqueta}</th>)}
                  <th data-tabla-acciones className="px-2 py-2 text-right">Acciones</th>
                </tr>
              </thead>
              <tbody>
                {filas.map((r) => {
                  const id = String(r["id"]); const nombre = def.etiqueta(r);
                  return (
                    <tr key={id} className="hover:bg-muted/40">
                      <td className="px-2 py-1.5"><Checkbox checked={sel.has(id)} onCheckedChange={() => setSel((p) => alternarFila(p, id))} aria-label={`Seleccionar ${nombre}`} /></td>
                      {cols.map((c) => <td key={c.id} className={`px-2 py-1.5 ${c.clase ?? ""}`}>{c.celda(r)}</td>)}
                      <td data-tabla-acciones className="px-2 py-1.5 text-right">
                        <Button variant="ghost" size="sm" disabled={ocupado} onClick={() => setAccion({ tipo: "restaurar", ids: [id] })}>
                          <RotateCcw className="h-4 w-4 mr-1" /> Restaurar
                        </Button>
                        <Button variant="ghost" size="sm" className="text-destructive hover:text-destructive" disabled={ocupado} onClick={() => setAccion({ tipo: "eliminar", ids: [id] })}>
                          <Trash2 className="h-4 w-4 mr-1" /> Eliminar
                        </Button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </ZonaTabla>
        </ContenidoTabla>
      </TarjetaTabla>
      <ConfirmarLoteDialog accion={accion?.tipo ?? null} pestana={def.pestana} cantidad={enAccion?.cantidad ?? 0} suma={enAccion?.suma ?? null}
        nota={kind === "gastos" && accion?.tipo === "restaurar" ? "Aviso: restaurar vuelve a incluir estos gastos en los costos y puede cambiar la rentabilidad, incluso si el Expediente está Completado. No se reabre ni se cambia su fecha de cierre. Al pulsar Restaurar aceptas este aviso; quedará en Auditoría." : null}
        ejemplos={(enAccion?.elegidas ?? []).slice(0, 5).map((f) => f.etiqueta)} ocupado={ocupado} onConfirmar={ejecutar} onCerrar={() => setAccion(null)} />
    </>
  );
}

function Papelera() {
  const { data: roles, isLoading: rolesLoading } = useMyRoles();
  const isAdmin = roles?.includes("admin");

  const [tab, setTab] = useState<Kind | "documentos">("expedientes");

  const expedientes = useQuery({
    queryKey: ["papelera-expedientes"],
    enabled: !!isAdmin,
    queryFn: () => leerTodasLasFilas((a, b) => supabase
      .from("expedientes")
      .select("*, clientes(nombre)")
      .not("eliminado_en", "is", null).order("eliminado_en", { ascending: false }).order("id").range(a, b), "la Papelera"),
  });

  const solicitudes = useQuery({
    queryKey: ["papelera-solicitudes"],
    enabled: !!isAdmin,
    queryFn: () => leerTodasLasFilas((a, b) => supabase
      .from("solicitudes")
      .select("*, clientes(nombre)")
      .not("eliminado_en", "is", null).order("eliminado_en", { ascending: false }).order("id").range(a, b), "la Papelera"),
  });

  const permisos = useQuery({
    queryKey: ["papelera-permisos"],
    enabled: !!isAdmin,
    queryFn: () => leerTodasLasFilas((a, b) => supabase
      .from("permisos")
      .select("*, clientes(nombre), expedientes(numero)")
      .not("eliminado_en", "is", null).order("eliminado_en", { ascending: false }).order("id").range(a, b), "la Papelera"),
  });

  const transportes = useQuery({
    queryKey: ["papelera-transportes"],
    enabled: !!isAdmin,
    queryFn: () => leerTodasLasFilas((a, b) => supabase
      .from("transportes")
      .select("*, clientes(nombre), expedientes(numero)")
      .not("eliminado_en", "is", null).order("eliminado_en", { ascending: false }).order("id").range(a, b), "la Papelera"),
  });

  const cotizaciones = useQuery({
    queryKey: ["papelera-cotizaciones"],
    enabled: !!isAdmin,
    queryFn: () => leerTodasLasFilas((a, b) => supabase
      .from("cotizaciones")
      .select("*, clientes(nombre)")
      .not("eliminado_en", "is", null).order("eliminado_en", { ascending: false }).order("id").range(a, b), "la Papelera"),
  });

  const ordenes = useQuery({
    queryKey: ["papelera-ordenes"],
    enabled: !!isAdmin,
    queryFn: () => leerTodasLasFilas((a, b) => supabase
      .from("ordenes")
      .select("*, clientes(nombre)")
      .not("eliminado_en", "is", null).order("eliminado_en", { ascending: false }).order("id").range(a, b), "la Papelera"),
  });

  const facturas = useQuery({
    queryKey: ["papelera-facturas_ecf"],
    enabled: !!isAdmin,
    queryFn: () => leerTodasLasFilas((a, b) => supabase
      .from("facturas_ecf")
      .select("*")
      .not("eliminado_en", "is", null).order("eliminado_en", { ascending: false }).order("id").range(a, b), "la Papelera"),
  });

  const operacionesLogistica = useQuery({
    queryKey: ["papelera-operaciones_logistica"],
    enabled: !!isAdmin,
    queryFn: () => leerTodasLasFilas((a, b) => supabase
      .from("operaciones_logistica")
      .select("*, clientes(nombre)")
      .not("eliminado_en", "is", null).order("eliminado_en", { ascending: false }).order("id").range(a, b), "la Papelera"),
  });

  const gastos = useQuery({
    queryKey: ["papelera-gastos"],
    enabled: !!isAdmin,
    queryFn: () => leerTodasLasFilas((a, b) => supabase
      .from("gastos")
      .select("id, concepto, monto, fecha, deleted_at, expedientes(numero)")
      .not("deleted_at", "is", null).order("deleted_at", { ascending: false }).order("id").range(a, b), "la Papelera"),
  });

  if (rolesLoading) return <div className="p-6 text-sm text-muted-foreground">Cargando…</div>;

  if (!isAdmin) {
    return (
      <div className="p-4 md:p-6 max-w-2xl mx-auto">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-destructive">
              <ShieldAlert className="h-5 w-5" /> Acceso restringido
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-sm text-muted-foreground">
            <p>La Papelera de Reciclaje solo está disponible para usuarios con rol <strong>Administrador</strong>.</p>
            <Button asChild variant="outline"><Link to="/expedientes">Volver a Expedientes</Link></Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  const pestanas: { kind: Kind; q: { data?: unknown; isLoading: boolean } }[] = [
    { kind: "expedientes", q: expedientes }, { kind: "solicitudes", q: solicitudes }, { kind: "permisos", q: permisos },
    { kind: "transportes", q: transportes }, { kind: "cotizaciones", q: cotizaciones }, { kind: "ordenes", q: ordenes },
    { kind: "facturas_ecf", q: facturas }, { kind: "operaciones_logistica", q: operacionesLogistica }, { kind: "gastos", q: gastos },
  ];
  const filasDe = (q: { data?: unknown }) => ((q.data as Fila[] | undefined) ?? SIN_REGISTROS);

  return (
    <PaginaTabla className="mx-auto w-full max-w-[1600px] p-3 md:p-4">
      <MarcoEncabezado>
        <h1 className="font-display text-2xl font-bold flex items-center gap-2">
          <Trash2 className="h-6 w-6" /> Papelera de Reciclaje
        </h1>
        <p className="text-sm text-muted-foreground">
          Registros eliminados. Puedes restaurarlos o borrarlos definitivamente, uno por uno o marcando varios.
        </p>
      </MarcoEncabezado>

      <Tabs value={tab} onValueChange={(v) => setTab(v as Kind | "documentos")} className="tabla-tramo">
        {/* Diez pestañas: bajan de línea en vez de ensanchar la página. */}
        <TabsList className="h-auto max-w-full flex-wrap justify-start self-start">
          {pestanas.map(({ kind, q }) => <TabsTrigger key={kind} value={kind}>{DEFS[kind].pestana} ({filasDe(q).length})</TabsTrigger>)}
          <TabsTrigger value="documentos">Documentos</TabsTrigger>
        </TabsList>
        {pestanas.map(({ kind, q }) => (
          <TabsContent key={kind} value={kind} className="tabla-tramo">
            <TablaRegistros kind={kind} filas={filasDe(q)} cargando={q.isLoading} />
          </TabsContent>
        ))}
        <TabsContent value="documentos" className="tabla-tramo">
          <PapeleraDocumentosLote esAdmin={!!isAdmin} />
        </TabsContent>
      </Tabs>
    </PaginaTabla>
  );
}
