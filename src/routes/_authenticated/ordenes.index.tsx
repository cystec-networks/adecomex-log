import { SearchInput, ListadoSinResultados } from "@/components/busqueda";
import { leerPaginado } from "@/lib/lectura-completa";
import { MarcoEncabezado } from "@/components/marco-comun";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { Fragment, useState } from "react";
import { toast } from "@/lib/avisos";
import { fmtLocalDate } from "@/lib/dates";
import { useMyRoles } from "@/lib/auth-hooks";
import { ORDEN_ESTADOS, ORDEN_ESTADO_CLASS, ordenEstadoLabel } from "@/lib/estados-orden";
import { useGruposColapsados, EstadoDivider } from "@/lib/grupos-colapsados";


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
    <div className="p-6 space-y-6 max-w-[1600px] mx-auto">
      <MarcoEncabezado className="flex items-center justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold">Órdenes de Compras</h1>
          <p className="text-sm text-muted-foreground">Órdenes de compras generadas a partir de cotizaciones de compras aprobadas.</p>
        </div>
        {canEdit && (
          <Button asChild><Link to="/ordenes/nueva"><Plus className="h-4 w-4 mr-1" />Nueva orden de compras</Link></Button>
        )}
      </MarcoEncabezado>

      <Card>
        <CardHeader className="flex-row items-center gap-3">
          <CardTitle className="text-base flex-1">{filtered.length} órdenes</CardTitle>
          <SearchInput placeholder="Buscar…" value={q} onValueChange={setQ} className="max-w-xs" />
        </CardHeader>
        <CardContent className="p-0 overflow-auto max-h-[70vh]">
          <table className="w-full text-sm">
            <thead className="sticky-table-header text-xs text-muted-foreground border-b bg-muted/30 uppercase">
              <tr>
                <th className="text-left px-4 py-2">Número</th>
                <th className="text-left">Cotización de Compras</th>
                <th className="text-left">Cliente</th>
                <th className="text-left">Detalles del producto</th>
                <th className="text-left">Origen</th>
                <th className="text-left">Destino</th>
                <th className="text-left">Estado</th>
                <th className="text-left">Creada</th>
                <th className="text-right px-4 py-2">Acciones</th>
              </tr>
            </thead>
            <tbody>
              {grupos.map(([est, rows]) => (
                <Fragment key={est}>
                  <EstadoDivider
                    colSpan={9}
                    count={rows.length}
                    colapsado={esColapsado(est)}
                    onToggle={() => toggleGrupo(est)}
                    label={<Badge className={ORDEN_ESTADO_CLASS[est] ?? ""}>{ordenEstadoLabel(est)}</Badge>}
                  />
                  {!esColapsado(est) && rows.map((o: any) => (
                    <tr key={o.id} className="border-b last:border-0 hover:bg-muted/40">
                      <td className="px-4 py-2 font-medium">
                        <Link to="/ordenes/$id" params={{ id: o.id }} className="hover:underline text-primary">{o.numero}</Link>
                      </td>
                      <td className="text-xs text-muted-foreground">{o.cot_numero ?? "—"}</td>
                      <td>{o.clientes?.nombre ?? "—"}</td>
                      <td className="text-muted-foreground">
                        {(o.orden_productos?.[0]?.detalle_producto ?? "—")}
                        {(o.orden_productos?.length ?? 0) > 1 && ` +${o.orden_productos.length - 1} más`}
                      </td>
                      <td>{o.cot_origen ?? "—"}</td>
                      <td>{o.cot_destino ?? "—"}</td>
                      <td><Badge className={ORDEN_ESTADO_CLASS[o.estado] ?? ""}>{ordenEstadoLabel(o.estado)}</Badge></td>
                      <td className="text-xs text-muted-foreground">{fmtLocalDate(o.created_at?.slice(0, 10))}</td>
                      <td className="px-4 py-2 text-right whitespace-nowrap">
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
                  ))}
                </Fragment>
              ))}

              {filtered.length === 0 && (
                <tr><td colSpan={9} className="px-4 py-8 text-center text-muted-foreground"><ListadoSinResultados busqueda={q} onLimpiarBusqueda={() => setQ("")} mensajeVacio="Sin órdenes." /></td></tr>
              )}
            </tbody>
          </table>
        </CardContent>
      </Card>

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
    </div>
  );
}
