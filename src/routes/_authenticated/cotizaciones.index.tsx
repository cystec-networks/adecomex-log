import { SearchInput, ListadoSinResultados } from "@/components/busqueda";
import { leerPaginado } from "@/lib/lectura-completa";
import { MarcoEncabezado } from "@/components/marco-comun";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { CardTitle } from "@/components/ui/card";
import { PaginaTabla, TarjetaTabla, ContenidoTabla, ZonaTabla, BarraTabla } from "@/components/tabla-zona";
import { ColumnasTablaMenu, useColumnasTabla } from "@/components/tabla-columnas";
import type { ColumnaTabla } from "@/lib/tabla-columnas";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { Fragment, useEffect, useState } from "react";
import { toast } from "@/lib/avisos";
import { parseLocalDate, fmtLocalDate } from "@/lib/dates";
import { BadgeVigencia } from "@/components/badge-vigencia";
import { useMyRoles, useCurrentUser } from "@/lib/auth-hooks";
import {
  COTIZACION_ESTADOS, COTIZACION_ESTADO_CLASS, cotizacionEstadoLabel,
} from "@/lib/estados-cotizacion";
import { useGruposColapsados, EstadoDivider } from "@/lib/grupos-colapsados";

/** Número y Acciones siempre a la vista; el resto lo elige cada persona con «Columnas». */
const COLUMNAS = [
  { id: "numero", etiqueta: "Número", fija: true },
  { id: "cliente", etiqueta: "Cliente" },
  { id: "vendedor", etiqueta: "Gestor de Compra" },
  { id: "producto", etiqueta: "Detalles del producto" },
  { id: "origen", etiqueta: "Origen" },
  { id: "destino", etiqueta: "Destino" },
  { id: "tarifa", etiqueta: "Tarifa" },
  { id: "emision", etiqueta: "Emisión" },
  { id: "vigencia", etiqueta: "Vigencia" },
  { id: "estado", etiqueta: "Estado" },
  { id: "acciones", etiqueta: "Acciones", fija: true },
] as const satisfies readonly ColumnaTabla[];

export const Route = createFileRoute("/_authenticated/cotizaciones/")({
  head: () => ({ meta: [
    { title: 'Cotizaciones de Compras | ADECOMEX' },
    { name: 'description', content: 'Consulta y modifica las cotizaciones de compras de ADECOMEX.' },
    { property: 'og:title', content: 'Cotizaciones de Compras | ADECOMEX' },
    { property: 'og:description', content: 'Consulta y modifica las cotizaciones de compras de ADECOMEX.' },
    { property: 'og:type', content: 'website' },
    { name: 'twitter:card', content: 'summary' },
  ] }),
  validateSearch: (s: Record<string, unknown>): { sinConvertir?: boolean } =>
    s.sinConvertir === true || s.sinConvertir === "true" || s.sinConvertir === 1 || s.sinConvertir === "1"
      ? { sinConvertir: true }
      : {},
  component: Cotizaciones,
});

function Cotizaciones() {
  const { sinConvertir = false } = Route.useSearch();
  const navigate = Route.useNavigate();
  const qc = useQueryClient();
  const { data: roles } = useMyRoles();
  const canEdit = (roles ?? []).some((r) => r === "admin" || r === "vendedor");

  const [q, setQ] = useState("");
  const [estado, setEstado] = useState<string>("todas");
  const [toTrash, setToTrash] = useState<{ id: string; numero: string } | null>(null);
  const { user: usuarioActual } = useCurrentUser();
  const columnas = useColumnasTabla(usuarioActual?.id, "cotizaciones", COLUMNAS);
  const { ve } = columnas;

  // Expiración automática al abrir el listado
  useEffect(() => {
    (supabase as any).rpc("expirar_cotizaciones_vencidas").then(({ data }: any) => {
      if (data && data > 0) qc.invalidateQueries({ queryKey: ["cotizaciones"] });
    });
  }, [qc]);

  const { data } = useQuery({
    queryKey: ["cotizaciones"],
    queryFn: async () => (await leerPaginado(() => supabase
      .from("cotizaciones")
      .select("*, clientes(nombre), cotizacion_productos(detalle_producto)")
      .is("eliminado_en", null)
      .order("created_at", { ascending: false }), "cotizaciones")).data ?? [],
  });

  const { data: ordenes } = useQuery({
    queryKey: ["ordenes-cotizaciones-vinculadas"],
    queryFn: async () => (await leerPaginado(() => supabase
      .from("ordenes")
      .select("cotizacion_id")
      .is("eliminado_en", null)
      .not("cotizacion_id", "is", null), "ordenes")).data ?? [],
    enabled: sinConvertir,
  });

  const { data: perfiles } = useQuery({
    queryKey: ["profiles-lite"],
    queryFn: async () => (await supabase.from("profiles").select("id,nombre")).data ?? [],
  });
  const nombreVendedor = (uid: string | null) =>
    (perfiles ?? []).find((p: any) => p.id === uid)?.nombre ?? "—";

  const trashMut = useMutation({
    mutationFn: async (id: string) => {
      const { data: u } = await supabase.auth.getUser();
      const { error } = await supabase
        .from("cotizaciones")
        .update({ eliminado_en: new Date().toISOString(), eliminado_por: u.user?.id ?? null })
        .eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Cotización de compras movida a la papelera");
      qc.invalidateQueries({ queryKey: ["cotizaciones"] });
      qc.invalidateQueries({ queryKey: ["papelera-cotizaciones"] });
      setToTrash(null);
    },
    onError: (e: any) => toast.error(e.message ?? "No se pudo mover a papelera"),
  });

  const filtered = (data ?? []).filter((c: any) => {
    if (sinConvertir) {
      const cotizacionesConOrden = new Set((ordenes ?? []).map((o: any) => o.cotizacion_id));
      if (c.estado === "rechazada" || c.estado === "expirada" || cotizacionesConOrden.has(c.id)) return false;
    }
    if (estado !== "todas" && c.estado !== estado) return false;
    if (q && !JSON.stringify(c).toLowerCase().includes(q.toLowerCase())) return false;
    return true;
  });

  type SortKey = "numero" | "cliente" | "vendedor" | "detalle_producto" | "origen" | "destino"
    | "tarifa_propuesta" | "fecha_emision" | "fecha_vigencia" | "estado";
  const [sort, setSort] = useState<{ key: SortKey; dir: "asc" | "desc" } | null>(null);
  const toggleSort = (key: SortKey) => {
    setSort((s) => {
      if (!s || s.key !== key) return { key, dir: "asc" };
      if (s.dir === "asc") return { key, dir: "desc" };
      return null;
    });
  };
  const activeSort = sort ?? { key: "fecha_vigencia" as SortKey, dir: "asc" as const };
  const getVal = (c: any, k: SortKey) =>
    k === "cliente" ? (c.clientes?.nombre ?? "")
      : k === "vendedor" ? nombreVendedor(c.vendedor_id)
      : k === "detalle_producto" ? (c.cotizacion_productos?.[0]?.detalle_producto ?? "")
        : (c[k] ?? "");

  const sorted = [...filtered].sort((a, b) => {
    // Las aprobadas (ya convertidas) siempre al final
    const aA = a.estado === "aprobada" ? 1 : 0;
    const bA = b.estado === "aprobada" ? 1 : 0;
    if (aA !== bA) return aA - bA;
    const av = getVal(a, activeSort.key);
    const bv = getVal(b, activeSort.key);
    const aEmpty = av === "" || av == null;
    const bEmpty = bv === "" || bv == null;
    if (aEmpty && bEmpty) return 0;
    if (aEmpty) return 1;
    if (bEmpty) return -1;
    let r = 0;
    if (activeSort.key === "fecha_vigencia" || activeSort.key === "fecha_emision") {
      r = parseLocalDate(av).getTime() - parseLocalDate(bv).getTime();
    } else if (activeSort.key === "tarifa_propuesta") {
      r = Number(av) - Number(bv);
    } else {
      r = String(av).localeCompare(String(bv), "es", { numeric: true });
    }
    return activeSort.dir === "asc" ? r : -r;
  });

  const { esColapsado, toggleGrupo } = useGruposColapsados("cotizaciones-grupos-colapsados");
  const ordenGrupos = [...COTIZACION_ESTADOS] as string[];
  const grupos: [string, any[]][] = (() => {
    const map = new Map<string, any[]>();
    for (const c of sorted) {
      const k = c.estado ?? "sin_estado";
      if (!map.has(k)) map.set(k, []);
      map.get(k)!.push(c);
    }
    return [...map.entries()].sort(
      (a, b) => (ordenGrupos.indexOf(a[0]) + 1 || 999) - (ordenGrupos.indexOf(b[0]) + 1 || 999),
    );
  })();


  const isActive = (k: SortKey) => !!sort && sort.key === k;
  const isDefault = (k: SortKey) => !sort && k === "fecha_vigencia";
  const Th = ({ k, children, className = "", fijo = false }: { k: SortKey; children: React.ReactNode; className?: string; fijo?: boolean }) => {
    const active = isActive(k);
    const def = isDefault(k);
    const icon = active ? (sort!.dir === "asc" ? "▲" : "▼") : def ? "▲" : "↕";
    return (
      <th data-tabla-id={fijo ? "" : undefined} className={`text-left whitespace-nowrap py-2 ${className}`}>
        <button
          type="button"
          onClick={() => toggleSort(k)}
          className={`inline-flex items-center gap-1 uppercase transition-colors ${active ? "text-primary font-semibold" : def ? "text-foreground/70" : "hover:text-foreground"}`}
        >
          {children}
          <span className={`text-[10px] ${active ? "opacity-100" : def ? "opacity-70" : "opacity-30"}`}>{icon}</span>
        </button>
      </th>
    );
  };

  return (
    <PaginaTabla className="mx-auto w-full max-w-[1600px] p-4">
      <MarcoEncabezado className="flex items-center justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold">Cotizaciones de Compras</h1>
          <p className="text-sm text-muted-foreground">Primera etapa del flujo comercial.</p>
        </div>
        {canEdit && (
          <Button asChild><Link to="/cotizaciones/nueva"><Plus className="h-4 w-4 mr-1" />Nueva cotización de compras</Link></Button>
        )}
      </MarcoEncabezado>

      <TarjetaTabla>
        <BarraTabla>
          <CardTitle className="text-base flex-1 min-w-[120px] whitespace-nowrap">{filtered.length} cotizaciones</CardTitle>
          <Select value={estado} onValueChange={setEstado}>
            <SelectTrigger className="h-8 w-44"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="todas">Todos los estados</SelectItem>
              {COTIZACION_ESTADOS.map((e) => (
                <SelectItem key={e} value={e}>{cotizacionEstadoLabel(e)}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <SearchInput placeholder="Buscar…" value={q} onValueChange={setQ} className="h-8 min-w-0 max-w-xs flex-1 basis-32" inputClassName="h-8" />
          <ColumnasTablaMenu {...columnas} />
        </BarraTabla>
        <ContenidoTabla className="p-0">
          {filtered.length === 0 ? (
            <div className="px-4 py-8 text-center text-sm text-muted-foreground"><ListadoSinResultados busqueda={q} filtrosActivos={estado !== "todas" || sinConvertir} onLimpiarBusqueda={() => setQ("")} onLimpiarFiltros={() => { setEstado("todas"); if (sinConvertir) void navigate({ search: {} }); }} mensajeVacio="Sin cotizaciones." /></div>
          ) : (
            <ZonaTabla aria-label="Cotizaciones de Compras">
              <table className="w-full text-sm">
                <thead className="text-xs text-muted-foreground">
                  <tr>
                    <Th k="numero" className="px-4" fijo>Número</Th>
                    {ve("cliente") && <Th k="cliente" className="px-3">Cliente</Th>}
                    {ve("vendedor") && <Th k="vendedor" className="px-3">Gestor de Compra</Th>}
                    {ve("producto") && <Th k="detalle_producto" className="px-3">Detalles del producto</Th>}
                    {ve("origen") && <Th k="origen" className="px-3">Origen</Th>}
                    {ve("destino") && <Th k="destino" className="px-3">Destino</Th>}
                    {ve("tarifa") && <Th k="tarifa_propuesta" className="px-3">Tarifa</Th>}
                    {ve("emision") && <Th k="fecha_emision" className="px-3">Emisión</Th>}
                    {ve("vigencia") && <Th k="fecha_vigencia" className="px-3">Vigencia</Th>}
                    {ve("estado") && <Th k="estado" className="px-3">Estado</Th>}
                    <th data-tabla-acciones className="text-right py-2 text-xs uppercase text-muted-foreground">Acciones</th>
                  </tr>
                </thead>
                <tbody>
                  {grupos.map(([est, rows]) => (
                    <Fragment key={est}>
                      <EstadoDivider
                        colSpan={columnas.cantidad}
                        count={rows.length}
                        colapsado={esColapsado(est)}
                        onToggle={() => toggleGrupo(est)}
                        label={
                          <Badge className={COTIZACION_ESTADO_CLASS[est] ?? "bg-muted text-muted-foreground border-transparent"}>
                            {cotizacionEstadoLabel(est)}
                          </Badge>
                        }
                      />
                      {!esColapsado(est) && rows.map((c: any) => {
                        const detalle = `${c.cotizacion_productos?.[0]?.detalle_producto ?? "—"}${(c.cotizacion_productos?.length ?? 0) > 1 ? ` +${c.cotizacion_productos.length - 1} más` : ""}`;
                        return (
                        <tr key={c.id} className="hover:bg-muted/40">
                          <td data-tabla-id className="px-4 py-2 font-medium whitespace-nowrap">
                            <Link to="/cotizaciones/$id" params={{ id: c.id }} className="hover:underline text-primary">{c.numero}</Link>
                          </td>
                          {ve("cliente") && <td className="px-3 py-2 max-w-[220px] truncate" title={c.clientes?.nombre ?? undefined}>{c.clientes?.nombre ?? "—"}</td>}
                          {ve("vendedor") && <td className="px-3 py-2 whitespace-nowrap text-muted-foreground">{nombreVendedor(c.vendedor_id)}</td>}
                          {ve("producto") && <td className="px-3 py-2 max-w-[260px] truncate text-muted-foreground" title={detalle}>{detalle}</td>}
                          {ve("origen") && <td className="px-3 py-2 whitespace-nowrap">{c.origen ?? "—"}</td>}
                          {ve("destino") && <td className="px-3 py-2 whitespace-nowrap">{c.destino ?? "—"}</td>}
                          {ve("tarifa") && <td className="px-3 py-2 whitespace-nowrap tabular-nums">
                            {c.tarifa_propuesta != null
                              ? `${c.moneda ?? "USD"} ${Number(c.tarifa_propuesta).toLocaleString("es-DO", { minimumFractionDigits: 2 })}`
                              : "—"}
                          </td>}
                          {ve("emision") && <td className="px-3 py-2 whitespace-nowrap text-xs">{fmtLocalDate(c.fecha_emision)}</td>}
                          {ve("vigencia") && <td className="px-3 py-2 whitespace-nowrap"><BadgeVigencia fecha={c.fecha_vigencia} /></td>}
                          {ve("estado") && <td className="px-3 py-2 whitespace-nowrap">
                            <Badge className={COTIZACION_ESTADO_CLASS[c.estado] ?? "bg-muted text-muted-foreground border-transparent"}>
                              {cotizacionEstadoLabel(c.estado)}
                            </Badge>
                          </td>}
                          <td data-tabla-acciones className="py-2 text-right whitespace-nowrap">
                            {canEdit && (
                              <span className="inline-flex items-center gap-2">
                              <Button asChild variant="ghost" size="sm" title="Editar/Modificar" aria-label={`Editar cotización ${c.numero}`}>
                                <Link to="/cotizaciones/$id" params={{ id: c.id }}>
                                  <Pencil className="h-4 w-4" />
                                </Link>
                              </Button>
                              <Button
                                variant="ghost"
                                size="sm"
                                className="text-destructive hover:text-destructive"
                                onClick={() => setToTrash({ id: c.id, numero: c.numero })}
                                title="Mover a la papelera"
                              >
                                <Trash2 className="h-4 w-4" />
                              </Button>
                              </span>
                            )}
                          </td>
                        </tr>
                        );
                      })}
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
            <AlertDialogDescription>
              ¿Deseas mover la cotización <strong>{toTrash?.numero}</strong> a la papelera?
              Podrás restaurarla desde <em>Papelera</em>.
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
    </PaginaTabla>
  );
}
