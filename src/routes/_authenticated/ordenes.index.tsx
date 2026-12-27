import { SearchInput, ListadoSinResultados } from "@/components/busqueda";
import { leerPaginado } from "@/lib/lectura-completa";
import { MarcoEncabezado } from "@/components/marco-comun";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { CardTitle } from "@/components/ui/card";
import { PaginaTabla, TarjetaTabla, ContenidoTabla, ZonaTabla, BarraTabla } from "@/components/tabla-zona";
import { ColumnasTablaMenu, useColumnasTabla } from "@/components/tabla-columnas";
import type { ColumnaTabla } from "@/lib/tabla-columnas";
import { Badge } from "@/components/ui/badge";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { Fragment, useState } from "react";
import { toast } from "@/lib/avisos";
import { fmtLocalDate } from "@/lib/dates";
import { useMyRoles, useCurrentUser } from "@/lib/auth-hooks";
import { ORDEN_ESTADOS, ORDEN_ESTADO_CLASS, ordenEstadoLabel } from "@/lib/estados-orden";
import { useGruposColapsados, EstadoDivider } from "@/lib/grupos-colapsados";

/** Número y Acciones siempre a la vista; el resto lo elige cada persona con «Columnas». */
const COLUMNAS = [
  { id: "numero", etiqueta: "Número", fija: true },
  { id: "cotizacion", etiqueta: "Cotización de Compras" },
  { id: "cliente", etiqueta: "Cliente" },
  { id: "producto", etiqueta: "Detalles del producto" },
  { id: "origen", etiqueta: "Origen" },
  { id: "destino", etiqueta: "Destino" },
  { id: "estado", etiqueta: "Estado" },
  { id: "creada", etiqueta: "Creada" },
  { id: "acciones", etiqueta: "Acciones", fija: true },
] as const satisfies readonly ColumnaTabla[];

export const Route = createFileRoute("/_authenticated/ordenes/")({
  head: () => ({ meta: [
    { title: "Órdenes de Compras | ADECOMEX" },
    { name: "description", content: "Consulta y modifica las órdenes de compras de ADECOMEX." },
    { property: "og:title", content: "Órdenes de Compras | ADECOMEX" },
    { property: "og:description", content: "Consulta y modifica las órdenes de compras de ADECOMEX." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  component: Ordenes,
});

function Ordenes() {
  const qc = useQueryClient();
  const { data: roles } = useMyRoles();
  const canEdit = (roles ?? []).some((r) => r === "admin" || r === "vendedor");

  const [q, setQ] = useState("");
  const [toTrash, setToTrash] = useState<{ id: string; numero: string } | null>(null);
  const { user: usuarioActual } = useCurrentUser();
  const columnas = useColumnasTabla(usuarioActual?.id, "ordenes", COLUMNAS);
  const { ve } = columnas;

  const { data } = useQuery({
    queryKey: ["ordenes"],
    queryFn: async () => (await leerPaginado(() => supabase
      .from("ordenes")
      .select("*, clientes(nombre), orden_productos(detalle_producto)")
      .is("eliminado_en", null)
      .order("created_at", { ascending: false }), "ordenes")).data ?? [],
  });

  const trashMut = useMutation({
    mutationFn: async (id: string) => {
      const { data: u } = await supabase.auth.getUser();
      const { error } = await supabase
        .from("ordenes")
        .update({ eliminado_en: new Date().toISOString(), eliminado_por: u.user?.id ?? null })
        .eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Orden de compras movida a la papelera");
      qc.invalidateQueries({ queryKey: ["ordenes"] });
      qc.invalidateQueries({ queryKey: ["papelera-ordenes"] });
      setToTrash(null);
    },
    onError: (e: any) => toast.error(e.message ?? "No se pudo mover a papelera"),
  });

  const filtered = (data ?? []).filter((o: any) =>
    !q || JSON.stringify(o).toLowerCase().includes(q.toLowerCase()));

  const { esColapsado, toggleGrupo } = useGruposColapsados("ordenes-grupos-colapsados");
  const ordenGrupos = [...ORDEN_ESTADOS] as string[];
  const grupos: [string, any[]][] = (() => {
    const map = new Map<string, any[]>();
    for (const o of filtered) {
      const k = o.estado ?? "sin_estado";
      if (!map.has(k)) map.set(k, []);
      map.get(k)!.push(o);
    }
    return [...map.entries()].sort(
      (a, b) => (ordenGrupos.indexOf(a[0]) + 1 || 999) - (ordenGrupos.indexOf(b[0]) + 1 || 999),
    );
  })();


  return (
    <PaginaTabla className="mx-auto w-full max-w-[1600px] p-4">
      <MarcoEncabezado className="flex items-center justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold">Órdenes de Compras</h1>
          <p className="text-sm text-muted-foreground">Órdenes de compras generadas a partir de cotizaciones de compras aprobadas.</p>
        </div>
        {canEdit && (
          <Button asChild><Link to="/ordenes/nueva"><Plus className="h-4 w-4 mr-1" />Nueva orden de compras</Link></Button>
        )}
      </MarcoEncabezado>

      <TarjetaTabla>
        <BarraTabla>
          <CardTitle className="text-base flex-1 min-w-[120px] whitespace-nowrap">{filtered.length} órdenes</CardTitle>
          <SearchInput placeholder="Buscar…" value={q} onValueChange={setQ} className="h-8 min-w-0 max-w-xs flex-1 basis-32" inputClassName="h-8" />
          <ColumnasTablaMenu {...columnas} />
        </BarraTabla>
        <ContenidoTabla className="p-0">
          {filtered.length === 0 ? (
            <div className="px-4 py-8 text-center text-sm text-muted-foreground"><ListadoSinResultados busqueda={q} onLimpiarBusqueda={() => setQ("")} mensajeVacio="Sin órdenes." /></div>
          ) : (
            <ZonaTabla aria-label="Órdenes de Compras">
              <table className="w-full text-sm">
                <thead className="text-xs text-muted-foreground uppercase">
                  <tr>
                    <th data-tabla-id className="text-left px-4 py-2 whitespace-nowrap">Número</th>
                    {ve("cotizacion") && <th className="text-left px-3 py-2 whitespace-nowrap">Cotización de Compras</th>}
                    {ve("cliente") && <th className="text-left px-3 py-2 whitespace-nowrap">Cliente</th>}
                    {ve("producto") && <th className="text-left px-3 py-2 whitespace-nowrap">Detalles del producto</th>}
                    {ve("origen") && <th className="text-left px-3 py-2 whitespace-nowrap">Origen</th>}
                    {ve("destino") && <th className="text-left px-3 py-2 whitespace-nowrap">Destino</th>}
                    {ve("estado") && <th className="text-left px-3 py-2 whitespace-nowrap">Estado</th>}
                    {ve("creada") && <th className="text-left px-3 py-2 whitespace-nowrap">Creada</th>}
                    <th data-tabla-acciones className="text-right py-2">Acciones</th>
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
                        label={<Badge className={ORDEN_ESTADO_CLASS[est] ?? ""}>{ordenEstadoLabel(est)}</Badge>}
                      />
                      {!esColapsado(est) && rows.map((o: any) => {
                        const detalle = `${o.orden_productos?.[0]?.detalle_producto ?? "—"}${(o.orden_productos?.length ?? 0) > 1 ? ` +${o.orden_productos.length - 1} más` : ""}`;
                        return (
                        <tr key={o.id} className="hover:bg-muted/40">
                          <td data-tabla-id className="px-4 py-2 font-medium whitespace-nowrap">
                            <Link to="/ordenes/$id" params={{ id: o.id }} className="hover:underline text-primary">{o.numero}</Link>
                          </td>
                          {ve("cotizacion") && <td className="px-3 py-2 whitespace-nowrap text-xs text-muted-foreground">{o.cot_numero ?? "—"}</td>}
                          {ve("cliente") && <td className="px-3 py-2 max-w-[220px] truncate" title={o.clientes?.nombre ?? undefined}>{o.clientes?.nombre ?? "—"}</td>}
                          {ve("producto") && <td className="px-3 py-2 max-w-[260px] truncate text-muted-foreground" title={detalle}>{detalle}</td>}
                          {ve("origen") && <td className="px-3 py-2 whitespace-nowrap">{o.cot_origen ?? "—"}</td>}
                          {ve("destino") && <td className="px-3 py-2 whitespace-nowrap">{o.cot_destino ?? "—"}</td>}
                          {ve("estado") && <td className="px-3 py-2 whitespace-nowrap"><Badge className={ORDEN_ESTADO_CLASS[o.estado] ?? ""}>{ordenEstadoLabel(o.estado)}</Badge></td>}
                          {ve("creada") && <td className="px-3 py-2 whitespace-nowrap text-xs text-muted-foreground">{fmtLocalDate(o.created_at?.slice(0, 10))}</td>}
                          <td data-tabla-acciones className="py-2 text-right whitespace-nowrap">
                            {canEdit && (
                              <span className="inline-flex items-center gap-2">
                              <Button asChild variant="ghost" size="sm" title="Editar/Modificar" aria-label={`Editar orden ${o.numero}`}>
                                <Link to="/ordenes/$id" params={{ id: o.id }}>
                                  <Pencil className="h-4 w-4" />
                                </Link>
                              </Button>
                              <Button variant="ghost" size="sm" className="text-destructive hover:text-destructive"
                                onClick={() => setToTrash({ id: o.id, numero: o.numero })} title="Mover a la papelera">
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
              ¿Deseas mover la orden <strong>{toTrash?.numero}</strong> a la papelera?
            </AlertDialogDescription>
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
