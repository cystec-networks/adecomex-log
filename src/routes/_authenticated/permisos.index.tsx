import { coincideBusqueda, indiceIdentificadores, normalizarTextoBusqueda, prepararBusqueda } from "@/lib/busqueda-identificadores";
import { SearchInput, ListadoSinResultados } from "@/components/busqueda";
import { leerTodasLasFilas } from "@/lib/lectura-completa";
import { MarcoEncabezado } from "@/components/marco-comun";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { CardTitle } from "@/components/ui/card";
import { PaginaTabla, TarjetaTabla, ContenidoTabla, ZonaTabla, BarraTabla } from "@/components/tabla-zona";
import { ColumnasTablaMenu, useColumnasTabla } from "@/components/tabla-columnas";
import type { ColumnaTabla } from "@/lib/tabla-columnas";
import { useCurrentUser } from "@/lib/auth-hooks";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Trash2, Plus, FileCheck2, Pencil } from "lucide-react";
import { Fragment, useMemo, useState } from "react";
import { toast } from "@/lib/avisos";
import { parseLocalDate, fmtLocalDateShort, daysFromToday } from "@/lib/dates";
import { PERMISO_ESTADOS, PERMISO_TIPOS } from "@/components/permiso-form";
import { estadoBadgePermiso } from "@/components/transporte-form";
import { useGruposColapsados, EstadoDivider } from "@/lib/grupos-colapsados";

/** N° de permiso y Acciones siempre a la vista; el resto lo elige cada persona con «Columnas». */
const COLUMNAS = [
  { id: "numero", etiqueta: "N° Permiso VUCE", fija: true },
  { id: "expediente", etiqueta: "Expediente" },
  { id: "cliente", etiqueta: "Cliente" },
  { id: "tipo", etiqueta: "Tipo" },
  { id: "institucion", etiqueta: "Institución" },
  { id: "estado", etiqueta: "Estado" },
  { id: "solicitud", etiqueta: "Solicitud" },
  { id: "emision", etiqueta: "Emisión" },
  { id: "vence", etiqueta: "Vence" },
  { id: "acciones", etiqueta: "Acciones", fija: true },
] as const satisfies readonly ColumnaTabla[];

export const Route = createFileRoute("/_authenticated/permisos/")({
  head: () => ({ meta: [
    { title: "Permisos VUCE | ADECOMEX Flow" },
    { name: "description", content: "Consulta permisos VUCE, estados y vencimientos vinculados a expedientes ADECOMEX." },
    { property: "og:title", content: "Permisos VUCE | ADECOMEX Flow" },
    { property: "og:description", content: "Consulta permisos VUCE, estados y vencimientos vinculados a expedientes ADECOMEX." },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" },
  ] }),
  validateSearch: (s: Record<string, unknown>): { vencimiento?: number } => {
    const vencimiento = Number(s.vencimiento);
    return Number.isFinite(vencimiento) && vencimiento > 0 ? { vencimiento: Math.min(365, Math.floor(vencimiento)) } : {};
  },
  component: Permisos,
});

function Permisos() {
  const { vencimiento } = Route.useSearch();
  const navigate = Route.useNavigate();
  const qc = useQueryClient();
  const [q, setQ] = useState("");
  const [estado, setEstado] = useState("todos");
  const [cliente, setCliente] = useState("todos");
  const [toTrash, setToTrash] = useState<{ id: string; numero: string } | null>(null);
  const { user: usuarioActual } = useCurrentUser();
  const columnas = useColumnasTabla(usuarioActual?.id, "permisos-vuce", COLUMNAS);
  const { ve } = columnas;

  const { data } = useQuery({
    queryKey: ["permisos"],
    queryFn: () => leerTodasLasFilas((a, b) => supabase
      .from("permisos")
      .select("*, clientes(nombre), expedientes(numero)")
      .is("eliminado_en", null)
      .order("created_at", { ascending: false }).order("id").range(a, b), "permisos"),
  });

  const { data: clientes } = useQuery({
    queryKey: ["clientes-select"],
    queryFn: async () => (await supabase.from("clientes").select("id,nombre").order("nombre")).data ?? [],
  });

  const trashMut = useMutation({
    mutationFn: async (id: string) => {
      const { data: u } = await supabase.auth.getUser();
      const { error } = await supabase.from("permisos")
        .update({ eliminado_en: new Date().toISOString(), eliminado_por: u.user?.id ?? null }).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Permiso VUCE movido a la papelera");
      qc.invalidateQueries({ queryKey: ["permisos"] });
      qc.invalidateQueries({ queryKey: ["papelera-permisos"] });
      setToTrash(null);
    },
    onError: (e: any) => toast.error(e.message ?? "No se pudo mover"),
  });

  const busqueda = useMemo(() => prepararBusqueda(q), [q]);
  const indiceBusqueda = useMemo(() => new Map((data ?? []).map((p: any) => [p.id, {
    texto: normalizarTextoBusqueda(JSON.stringify(p)),
    identificadores: indiceIdentificadores([p.numero, p.numero_resolucion, p.codigo_siga, p.expedientes?.numero]),
  }])), [data]);

  const filtered = (data ?? []).filter((p: any) => {
    if (vencimiento) {
      if (!p.fecha_vencimiento) return false;
      if (!["solicitado", "en_tramite", "pendiente_pago"].includes(p.estado)) return false;
      const days = daysFromToday(p.fecha_vencimiento);
      if (days < 0 || days > vencimiento) return false;
    }
    if (estado !== "todos" && p.estado !== estado) return false;
    if (cliente !== "todos" && p.cliente_id !== cliente) return false;
    const indice = indiceBusqueda.get(p.id);
    if (q && !coincideBusqueda(busqueda, indice?.texto ?? "", indice?.identificadores ?? "")) return false;
    return true;
  });

  type SortKey = "numero" | "cliente" | "expediente" | "tipo" | "institucion_emisora" | "estado" | "fecha_solicitud" | "fecha_emision" | "fecha_vencimiento";
  const [sort, setSort] = useState<{ key: SortKey; dir: "asc" | "desc" } | null>(null);
  const toggleSort = (key: SortKey) => setSort((s) => (!s || s.key !== key) ? { key, dir: "asc" } : s.dir === "asc" ? { key, dir: "desc" } : null);
  const activeSort = sort ?? { key: "fecha_vencimiento" as SortKey, dir: "asc" as const };
  const getVal = (p: any, k: SortKey) =>
    k === "cliente" ? (p.clientes?.nombre ?? "") :
    k === "expediente" ? (p.expedientes?.numero ?? "") :
    (p[k] ?? "");
  const cmp = (a: any, b: any) => {
    const av = getVal(a, activeSort.key);
    const bv = getVal(b, activeSort.key);
    const aE = av === "" || av == null; const bE = bv === "" || bv == null;
    if (aE && bE) return 0; if (aE) return 1; if (bE) return -1;
    let r = 0;
    if (activeSort.key.startsWith("fecha_")) r = parseLocalDate(av).getTime() - parseLocalDate(bv).getTime();
    else r = String(av).localeCompare(String(bv), "es", { numeric: true });
    return activeSort.dir === "asc" ? r : -r;
  };
  const rows = [...filtered].sort(cmp);

  const PERMISOS_CERRADOS = ["aprobado", "rechazado", "vencido"];
  const { esColapsado, toggleGrupo } = useGruposColapsados("permisos-grupos-colapsados", PERMISOS_CERRADOS);
  const ordenGrupos = PERMISO_ESTADOS.map((s: { v: string }) => s.v);
  const grupos: [string, any[]][] = (() => {
    const map = new Map<string, any[]>();
    for (const p of rows) {
      const k = p.estado ?? "sin_estado";
      if (!map.has(k)) map.set(k, []);
      map.get(k)!.push(p);
    }
    return [...map.entries()].sort(
      (a, b) => (ordenGrupos.indexOf(a[0]) + 1 || 999) - (ordenGrupos.indexOf(b[0]) + 1 || 999),
    );
  })();



  const isActive = (k: SortKey) => !!sort && sort.key === k;
  const isDefault = (k: SortKey) => !sort && k === "fecha_vencimiento";
  const Th = ({ k, children, align = "left", className = "" }: { k: SortKey; children: React.ReactNode; align?: "left" | "right" | "center"; className?: string }) => {
    const active = isActive(k); const def = isDefault(k);
    const icon = active ? (sort!.dir === "asc" ? "▲" : "▼") : def ? "▲" : "↕";
    const alignClass = align === "right" ? "text-right" : align === "center" ? "text-center" : "text-left";
    return (
      <th className={`px-3 py-2.5 ${alignClass} ${className}`}>
        <button type="button" onClick={() => toggleSort(k)}
          className={`inline-flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider transition-colors ${active ? "text-primary" : def ? "text-foreground/80" : "text-muted-foreground hover:text-foreground"}`}>
          {children}
          <span className={`text-[10px] ${active ? "opacity-100" : def ? "opacity-70" : "opacity-40"}`}>{icon}</span>
        </button>
      </th>
    );
  };

  const fmt = (d: string | null) => fmtLocalDateShort(d);
  const venceProximo = (d: string | null) => {
    if (!d) return false;
    const days = daysFromToday(d);
    return days >= 0 && days <= 15;
  };

  return (
    <PaginaTabla className="mx-auto w-full max-w-[1600px] p-4">
      <MarcoEncabezado className="flex items-center gap-3 flex-wrap">
        <div className="flex-1 min-w-[240px]">
          <h1 className="font-display text-2xl font-bold flex items-center gap-2"><FileCheck2 className="h-6 w-6" /> Permisos VUCE</h1>
          <p className="text-sm text-muted-foreground">Permisos VUCE gubernamentales vinculados a expedientes.</p>
        </div>
        <Button asChild><Link to="/permisos/nuevo"><Plus className="h-4 w-4 mr-1" /> Nuevo permiso VUCE</Link></Button>
      </MarcoEncabezado>

      <TarjetaTabla>
        <BarraTabla>
          <CardTitle className="text-base flex-1 min-w-[120px] whitespace-nowrap">{rows.length} permisos VUCE</CardTitle>
          <Select value={estado} onValueChange={setEstado}>
            <SelectTrigger className="h-8 w-40"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="todos">Todos los estados</SelectItem>
              {PERMISO_ESTADOS.map((s: { v: string; l: string }) => <SelectItem key={s.v} value={s.v}>{s.l}</SelectItem>)}
            </SelectContent>
          </Select>
          <Select value={cliente} onValueChange={setCliente}>
            <SelectTrigger className="h-8 w-48"><SelectValue placeholder="Cliente" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="todos">Todos los clientes</SelectItem>
              {(clientes ?? []).map((c: any) => <SelectItem key={c.id} value={c.id}>{c.nombre}</SelectItem>)}
            </SelectContent>
          </Select>
          <SearchInput placeholder="Buscar…" value={q} onValueChange={setQ} className="h-8 min-w-0 max-w-xs flex-1 basis-32" inputClassName="h-8" />
          <ColumnasTablaMenu {...columnas} />
        </BarraTabla>
        <ContenidoTabla className="p-0">
          {rows.length === 0 ? (
            <div className="px-4 py-8 text-center text-muted-foreground text-sm"><ListadoSinResultados busqueda={q} filtrosActivos={estado !== "todos" || cliente !== "todos" || Boolean(vencimiento)} onLimpiarBusqueda={() => setQ("")} onLimpiarFiltros={() => { setEstado("todos"); setCliente("todos"); if (vencimiento) void navigate({ search: {} }); }} mensajeVacio="Sin permisos VUCE." /></div>
          ) : (
            <ZonaTabla aria-label="Permisos VUCE">
              <table className="w-full text-[13px]">
                <thead>
                  <tr>
                    <Th k="numero" className="whitespace-nowrap">N° Permiso VUCE</Th>
                    {ve("expediente") && <Th k="expediente" className="whitespace-nowrap">Expediente</Th>}
                    {ve("cliente") && <Th k="cliente" className="whitespace-nowrap">Cliente</Th>}
                    {ve("tipo") && <Th k="tipo" className="whitespace-nowrap">Tipo</Th>}
                    {ve("institucion") && <Th k="institucion_emisora" className="whitespace-nowrap">Institución</Th>}
                    {ve("estado") && <Th k="estado" align="center" className="whitespace-nowrap">Estado</Th>}
                    {ve("solicitud") && <Th k="fecha_solicitud" align="right" className="whitespace-nowrap">Solic.</Th>}
                    {ve("emision") && <Th k="fecha_emision" align="right" className="whitespace-nowrap">Emisión</Th>}
                    {ve("vence") && <Th k="fecha_vencimiento" align="right" className="whitespace-nowrap">Vence</Th>}
                    <th data-tabla-acciones className="px-2 py-2.5 text-right text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Acciones</th>
                  </tr>
                </thead>
                <tbody>
                  {grupos.map(([est, gRows]) => (
                    <Fragment key={est}>
                      <EstadoDivider
                        colSpan={columnas.cantidad}
                        count={gRows.length}
                        colapsado={esColapsado(est)}
                        onToggle={() => toggleGrupo(est)}
                        label={estadoBadgePermiso(est)}
                      />
                      {!esColapsado(est) && gRows.map((p: any) => (
                        <tr key={p.id} className="hover:bg-muted/30 transition-colors">
                          <td className="px-3 py-2 whitespace-nowrap">
                            <Link to="/permisos/$id" params={{ id: p.id }} className="font-semibold text-primary hover:underline">{p.numero}</Link>
                          </td>
                          {ve("expediente") && <td className="px-3 py-2 whitespace-nowrap">
                            {p.expedientes?.numero ? (
                              <Link to="/expedientes/$id" params={{ id: p.expediente_id }} className="expediente-numero hover:underline">{p.expedientes.numero} ↗</Link>
                            ) : "—"}
                          </td>}
                          {ve("cliente") && <td className="px-3 py-2 whitespace-nowrap">{p.clientes?.nombre ?? "—"}</td>}
                          {ve("tipo") && <td className="px-3 py-2 whitespace-nowrap text-muted-foreground">{PERMISO_TIPOS.find((t: { v: string; l: string }) => t.v === p.tipo)?.l ?? "—"}</td>}
                          {ve("institucion") && <td className="px-3 py-2 whitespace-nowrap text-muted-foreground">{p.institucion_emisora ?? "—"}</td>}
                          {ve("estado") && <td className="px-3 py-2 text-center whitespace-nowrap">{estadoBadgePermiso(p.estado, p.estado_vuce)}</td>}
                          {ve("solicitud") && <td className="px-3 py-2 text-right tabular-nums text-muted-foreground whitespace-nowrap">{fmt(p.fecha_solicitud)}</td>}
                          {ve("emision") && <td className="px-3 py-2 text-right tabular-nums text-muted-foreground whitespace-nowrap">{fmt(p.fecha_emision)}</td>}
                          {ve("vence") && <td className={`px-3 py-2 text-right tabular-nums whitespace-nowrap ${venceProximo(p.fecha_vencimiento) ? "text-amber-600 font-medium dark:text-amber-400" : "text-muted-foreground"}`}>{fmt(p.fecha_vencimiento)}</td>}
                          <td data-tabla-acciones className="px-2 py-2 text-right whitespace-nowrap">
                            <Button variant="ghost" size="icon" className="h-8 w-8" asChild title="Editar">
                              <Link to="/permisos/$id" params={{ id: p.id }}><Pencil className="h-4 w-4" /></Link>
                            </Button>
                            <Button variant="ghost" size="icon" className="h-8 w-8 text-muted-foreground hover:text-destructive"
                              onClick={() => setToTrash({ id: p.id, numero: p.numero })} title="Mover a papelera">
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </td>
                        </tr>
                      ))}
                    </Fragment>
                  ))}

                </tbody>
              </table>
            </ZonaTabla>
          )}
        </ContenidoTabla>
      </TarjetaTabla>

      <AlertDialog open={!!toTrash} onOpenChange={(o) => !o && setToTrash(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Mover a la papelera</AlertDialogTitle>
            <AlertDialogDescription>El permiso <strong>{toTrash?.numero}</strong> se moverá a la papelera.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={trashMut.isPending}>Cancelar</AlertDialogCancel>
            <AlertDialogAction disabled={trashMut.isPending}
              onClick={(ev) => { ev.preventDefault(); if (toTrash) trashMut.mutate(toTrash.id); }}>
              {trashMut.isPending ? "Moviendo…" : "Mover a papelera"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </PaginaTabla>
  );
}
