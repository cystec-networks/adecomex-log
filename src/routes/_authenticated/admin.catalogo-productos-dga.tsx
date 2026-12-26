import { SearchInput, ListadoSinResultados } from "@/components/busqueda";
import { usuarioRuta } from "@/lib/sesion-verificacion";
import { MarcoEncabezado } from "@/components/marco-comun";
import { createFileRoute, redirect } from "@tanstack/react-router";
import { useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { normalizeBusqueda, parseDgaXlsx } from "@/lib/dga-productos";
import { arancelCodigoOptions, arancelPorCodigosOptions } from "@/lib/catalogo-arancelario-queries";
import { tasasSugeridasArancel } from "@/lib/catalogo-arancelario";
import { ArancelProductoAviso } from "@/components/arancel-producto-aviso";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { PaginaTabla, TarjetaTabla, ContenidoTabla, ZonaTabla, BarraTabla } from "@/components/tabla-zona";
import { ColumnasTablaMenu, useColumnasTabla } from "@/components/tabla-columnas";
import { BotonResumenTabla, CuerpoResumenTabla, useResumenTabla } from "@/components/tabla-resumen";
import type { ColumnaTabla } from "@/lib/tabla-columnas";
import { useCurrentUser } from "@/lib/auth-hooks";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { toast } from "@/lib/avisos";
import { Upload, Loader2, Trash2, PackageSearch, Pencil } from "lucide-react";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";

export const Route = createFileRoute("/_authenticated/admin/catalogo-productos-dga")({
  ssr: false,
  beforeLoad: async () => {
    const data = await usuarioRuta();
    if (!data.user) throw redirect({ to: "/auth" });
    const { data: r } = await supabase
      .from("user_roles").select("role")
      .eq("user_id", data.user.id).eq("role", "admin");
    if (!r || r.length === 0) throw redirect({ to: "/dashboard" });
  },
  component: CatalogoProductosDgaPage,
  head: () => ({
    meta: [
      { title: "Catálogo de Productos DGA | ADECOMEX" },
      { name: "description", content: "Histórico de productos declarados en SIGA, cargado manualmente desde el reporte .xlsx de la DGA." },
      { property: "og:title", content: "Catálogo de Productos DGA | ADECOMEX" },
      { property: "og:description", content: "Histórico de productos declarados en SIGA para agilizar la captura de líneas de producto." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
});





/** Código y Acciones siempre a la vista; el resto lo elige cada persona con «Columnas». */
const COLUMNAS = [
  { id: "codigo", etiqueta: "Código Producto", fija: true },
  { id: "partida", etiqueta: "Partida" },
  { id: "nombre", etiqueta: "Nombre" },
  { id: "marca", etiqueta: "Marca" },
  { id: "modelo", etiqueta: "Modelo" },
  { id: "unidad", etiqueta: "Unidad" },
  { id: "pais", etiqueta: "País" },
  { id: "regimen", etiqueta: "Régimen" },
  { id: "estado", etiqueta: "Estado" },
  { id: "gravamen", etiqueta: "Grav. %" },
  { id: "isc", etiqueta: "ISC %" },
  { id: "itbis", etiqueta: "ITBIS %" },
  { id: "acciones", etiqueta: "Acciones", fija: true },
] as const satisfies readonly ColumnaTabla[];

function CatalogoProductosDgaPage() {
  const qc = useQueryClient();
  const { user: usuarioActual } = useCurrentUser();
  const columnas = useColumnasTabla(usuarioActual?.id, "productos-dga", COLUMNAS);
  const { ve } = columnas;
  const resumenTabla = useResumenTabla(usuarioActual?.id, "productos-dga");
  const fileRef = useRef<HTMLInputElement>(null);
  const [q, setQ] = useState("");
  const [subiendo, setSubiendo] = useState(false);
  const [borrar, setBorrar] = useState<string | null>(null);
  const [editar, setEditar] = useState<any | null>(null);
  const { data: arancel } = useQuery({ ...arancelCodigoOptions(editar?.partida_arancelaria ?? ""), enabled: Boolean(editar?.partida_arancelaria) });
  const sugeridas = arancel ? tasasSugeridasArancel(arancel) : { gravamen: null, itbis: null };

  const { data: total } = useQuery({
    queryKey: ["dga-productos-count"],
    queryFn: async () => {
      const { count } = await supabase.from("dga_productos_historico").select("codigo_producto", { count: "exact", head: true });
      return count ?? 0;
    },
  });

  const { data: rows = [], isFetching } = useQuery({
    queryKey: ["dga-productos-list", q],
    queryFn: async () => {
      let query = supabase.from("dga_productos_historico").select("*").order("updated_at", { ascending: false }).limit(100);
      const term = normalizeBusqueda(q);
      if (term) query = query.ilike("busqueda", `%${term}%`);
      const { data, error } = await query;
      if (error) throw error;
      return data ?? [];
    },
  });

  const { data: arancelLote = {} } = useQuery(arancelPorCodigosOptions(rows.map((r: any) => r.partida_arancelaria ?? "")));
  const celdaTasa = (manual: any, partida: string | null, campo: "gravamen" | "itbis") => {
    if (manual != null) return <span className="font-semibold" title="Tasa manual">{Number(manual)}%</span>;
    const a = arancelLote[(partida ?? "").replace(/[^0-9]/g, "")];
    const v = a ? tasasSugeridasArancel(a)[campo] : null;
    return v == null ? "—" : <span className="italic text-muted-foreground" title={`Sugerida por arancel ${a!.codigo}`}>{v}% <span className="text-[10px]">(arancel)</span></span>;
  };

  const eliminar = useMutation({
    mutationFn: async (codigo: string) => {
      const { error } = await supabase.from("dga_productos_historico").delete().eq("codigo_producto", codigo);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Producto eliminado del histórico");
      qc.invalidateQueries({ queryKey: ["dga-productos-list"] });
      qc.invalidateQueries({ queryKey: ["dga-productos-count"] });
    },
    onError: (e: any) => toast.error(e.message),
  });

  const guardar = useMutation({
    mutationFn: async (r: any) => {
      const num = (v: any) => (v === "" || v == null ? null : Number(v));
      const { error } = await supabase
        .from("dga_productos_historico")
        .update({
          nombre_producto: r.nombre_producto || null,
          partida_arancelaria: r.partida_arancelaria || null,
          marca: r.marca || null,
          modelo: r.modelo || null,
          unidad: r.unidad || null,
          pais: r.pais || null,
          especificaciones: r.especificaciones || null,
          pct_gravamen: num(r.pct_gravamen),
          aplica_isc: !!r.aplica_isc,
          pct_isc: r.aplica_isc ? num(r.pct_isc) : null,
          pct_itbis: num(r.pct_itbis),
        })
        .eq("codigo_producto", r.codigo_producto);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Producto actualizado");
      qc.invalidateQueries({ queryKey: ["dga-productos"] });
      setEditar(null);
      qc.invalidateQueries({ queryKey: ["dga-productos-list"] });
    },
    onError: (e: any) => toast.error(e.message),
  });

  const onFile = async (file: File) => {
    setSubiendo(true);
    try {
      const unique = await parseDgaXlsx(file);
      if (unique.length === 0) {
        toast.error("No se encontraron filas con 'Código de Producto' en el archivo.");
        return;
      }


      let ok = 0;
      for (let i = 0; i < unique.length; i += 500) {
        const chunk = unique.slice(i, i + 500);
        const { error } = await supabase
          .from("dga_productos_historico")
          .upsert(chunk as any, { onConflict: "codigo_producto" });
        if (error) throw error;
        ok += chunk.length;
      }
      toast.success(`${ok} producto(s) cargados/actualizados desde el archivo.`);
      qc.invalidateQueries({ queryKey: ["dga-productos-list"] });
      qc.invalidateQueries({ queryKey: ["dga-productos-count"] });
    } catch (e: any) {
      toast.error(e.message ?? "No se pudo leer el archivo");
    } finally {
      setSubiendo(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  return (
    <PaginaTabla className="p-4">
      <MarcoEncabezado>
        <h1 className="text-lg font-semibold flex items-center gap-2"><PackageSearch className="h-5 w-5" /> Catálogo de Productos DGA</h1>
        <p className="text-xs text-muted-foreground">
          Histórico de productos ya declarados en SIGA. Se alimenta <b>únicamente</b> con los archivos .xlsx que subas desde el reporte de la DGA — no hay datos precargados.
        </p>
      </MarcoEncabezado>

      <CuerpoResumenTabla resumen={resumenTabla}>
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Cargar reporte .xlsx de la DGA</CardTitle>
          <CardDescription>
            Sube el archivo tal cual lo descargas de SIGA/DGA. Se hace <b>upsert por Código de Producto</b>: si ya existe se actualiza, si es nuevo se agrega.
            Columnas esperadas: Código de Producto, Partida Arancelaria, Nombre de Producto, Cod. Marca, Marca, Cod. Modelo, Modelo, Unidad, País, Especificaciones, Régimen, Estado. Los encabezados se reconocen sin importar tildes, mayúsculas o espacios.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap items-center gap-3">
          <input
            ref={fileRef}
            type="file"
            accept=".xlsx,.xls"
            className="hidden"
            onChange={(e) => { const f = e.target.files?.[0]; if (f) onFile(f); }}
          />
          <Button onClick={() => fileRef.current?.click()} disabled={subiendo}>
            {subiendo ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Upload className="h-4 w-4 mr-2" />}
            {subiendo ? "Procesando…" : "Seleccionar archivo .xlsx"}
          </Button>
          <Badge variant="secondary">{total ?? 0} producto(s) en el histórico</Badge>
        </CardContent>
      </Card>
      </CuerpoResumenTabla>

      <TarjetaTabla>
        <BarraTabla>
          <div className="mr-auto min-w-0">
            <h2 className="text-sm font-semibold">Productos cargados</h2>
            <p className="text-xs text-muted-foreground">Mostrando hasta 100 resultados.</p>
          </div>
          <div className="relative w-72 max-w-full">
            <SearchInput value={q} onValueChange={setQ} placeholder="Buscar por nombre, partida, marca…" className="w-full" inputClassName="h-8" />
            {isFetching && <Loader2 className={`h-4 w-4 absolute ${q ? "right-9" : "right-3"} top-1/2 -translate-y-1/2 animate-spin text-muted-foreground`} />}
          </div>
          <BotonResumenTabla resumen={resumenTabla} nombre="carga" />
          <ColumnasTablaMenu {...columnas} />
        </BarraTabla>
        <ContenidoTabla className="p-0">
          <ZonaTabla aria-label="Productos cargados">
          <table className="w-full text-sm">
            <thead className="text-[11px] uppercase tracking-wide text-muted-foreground">
              <tr>
                <th className="px-2 py-2 text-left whitespace-nowrap">Código Producto</th>
                {ve("partida") && <th className="px-2 py-2 text-left whitespace-nowrap">Partida</th>}
                {ve("nombre") && <th className="px-2 py-2 text-left whitespace-nowrap">Nombre</th>}
                {ve("marca") && <th className="px-2 py-2 text-left whitespace-nowrap">Marca</th>}
                {ve("modelo") && <th className="px-2 py-2 text-left whitespace-nowrap">Modelo</th>}
                {ve("unidad") && <th className="px-2 py-2 text-left whitespace-nowrap">Unidad</th>}
                {ve("pais") && <th className="px-2 py-2 text-left whitespace-nowrap">País</th>}
                {ve("regimen") && <th className="px-2 py-2 text-left whitespace-nowrap">Régimen</th>}
                {ve("estado") && <th className="px-2 py-2 text-left whitespace-nowrap">Estado</th>}
                {ve("gravamen") && <th className="px-2 py-2 text-right whitespace-nowrap">Grav. %</th>}
                {ve("isc") && <th className="px-2 py-2 text-right whitespace-nowrap">ISC %</th>}
                {ve("itbis") && <th className="px-2 py-2 text-right whitespace-nowrap">ITBIS %</th>}
                <th data-tabla-acciones className="px-2 py-2 text-right">Acciones</th>
              </tr>
            </thead>
            <tbody>
              {rows.length === 0 ? (
                <tr><td colSpan={columnas.cantidad} className="px-3 py-8 text-center text-xs text-muted-foreground">
                  <ListadoSinResultados busqueda={q} onLimpiarBusqueda={() => setQ("")} mensajeVacio="Aún no has cargado productos. Sube tu primer archivo .xlsx." />
                </td></tr>
              ) : rows.map((r: any) => (
                <tr key={r.codigo_producto}>
                  <td className="px-2 py-1.5 font-mono text-xs whitespace-nowrap">{r.codigo_producto}</td>
                  {ve("partida") && <td className="px-2 py-1.5 font-mono text-xs whitespace-nowrap">{r.partida_arancelaria || "—"}</td>}
                  {ve("nombre") && <td className="px-2 py-1.5 max-w-[280px] truncate" title={r.nombre_producto || ""}>{r.nombre_producto || "—"}</td>}
                  {ve("marca") && <td className="px-2 py-1.5 text-xs max-w-[180px] truncate" title={r.marca || ""}>{r.marca || "—"}</td>}
                  {ve("modelo") && <td className="px-2 py-1.5 text-xs max-w-[180px] truncate" title={r.modelo || ""}>{r.modelo || "—"}</td>}
                  {ve("unidad") && <td className="px-2 py-1.5 text-xs max-w-[180px] truncate" title={r.unidad || ""}>{r.unidad || "—"}</td>}
                  {ve("pais") && <td className="px-2 py-1.5 text-xs max-w-[180px] truncate" title={r.pais || ""}>{r.pais || "—"}</td>}
                  {ve("regimen") && <td className="px-2 py-1.5 text-xs max-w-[180px] truncate" title={r.regimen || ""}>{r.regimen || "—"}</td>}
                  {ve("estado") && <td className="px-2 py-1.5 text-xs max-w-[180px] truncate" title={r.estado || ""}>{r.estado || "—"}</td>}
                  {ve("gravamen") && <td className="px-2 py-1.5 text-xs text-right tabular-nums bg-amber-50/40">{celdaTasa(r.pct_gravamen, r.partida_arancelaria, "gravamen")}</td>}
                  {ve("isc") && <td className="px-2 py-1.5 text-xs text-right tabular-nums bg-amber-50/40">{r.aplica_isc && r.pct_isc != null ? `${Number(r.pct_isc)}%` : "—"}</td>}
                  {ve("itbis") && <td className="px-2 py-1.5 text-xs text-right tabular-nums bg-amber-50/40">{celdaTasa(r.pct_itbis, r.partida_arancelaria, "itbis")}</td>}
                  <td data-tabla-acciones className="px-2 py-1 text-right whitespace-nowrap">
                    <Button variant="ghost" size="icon" className="h-7 w-7" title="Editar" aria-label="Editar" onClick={() => setEditar({
                      ...r,
                      pct_gravamen: r.pct_gravamen != null ? String(r.pct_gravamen) : "",
                      pct_isc: r.pct_isc != null ? String(r.pct_isc) : "",
                      pct_itbis: r.pct_itbis != null ? String(r.pct_itbis) : "",
                      aplica_isc: !!r.aplica_isc,
                    })}>
                      <Pencil className="h-3.5 w-3.5" />
                    </Button>
                    <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive" title="Eliminar" aria-label="Eliminar" onClick={() => setBorrar(r.codigo_producto)}>
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          </ZonaTabla>
        </ContenidoTabla>
      </TarjetaTabla>

      <Dialog open={!!editar} onOpenChange={(v) => !v && setEditar(null)}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Editar producto del catálogo DGA</DialogTitle>
            <DialogDescription className="font-mono text-xs">{editar?.codigo_producto}</DialogDescription>
          </DialogHeader>
          {editar && (
            <div className="grid gap-3 md:grid-cols-2">
              <div className="grid gap-1.5 md:col-span-2">
                <Label>Nombre del producto</Label>
                <Input value={editar.nombre_producto ?? ""} onChange={(e) => setEditar({ ...editar, nombre_producto: e.target.value })} />
              </div>
              <div className="grid gap-1.5">
                <Label>Partida arancelaria</Label>
                <Input value={editar.partida_arancelaria ?? ""} onChange={(e) => setEditar({ ...editar, partida_arancelaria: e.target.value })} />
              </div>
              <div className="md:col-span-2"><ArancelProductoAviso codigo={editar.partida_arancelaria ?? ""} /></div>
              <div className="grid gap-1.5">
                <Label>Unidad</Label>
                <Input value={editar.unidad ?? ""} onChange={(e) => setEditar({ ...editar, unidad: e.target.value })} />
              </div>
              <div className="grid gap-1.5">
                <Label>País</Label>
                <Input value={editar.pais ?? ""} onChange={(e) => setEditar({ ...editar, pais: e.target.value })} />
              </div>
              <div className="grid gap-1.5">
                <Label>Marca</Label>
                <Input value={editar.marca ?? ""} onChange={(e) => setEditar({ ...editar, marca: e.target.value })} />
              </div>
              <div className="grid gap-1.5">
                <Label>Modelo</Label>
                <Input value={editar.modelo ?? ""} onChange={(e) => setEditar({ ...editar, modelo: e.target.value })} />
              </div>
              <div className="grid gap-1.5 md:col-span-2">
                <Label>Especificaciones</Label>
                <Textarea rows={2} value={editar.especificaciones ?? ""} onChange={(e) => setEditar({ ...editar, especificaciones: e.target.value })} />
              </div>

              <div className="md:col-span-2 border-t pt-3">
                <div className="text-xs font-semibold uppercase tracking-wide text-muted-foreground mb-2">Tasas fijas de este producto</div>
                <p className="text-[11px] text-muted-foreground mb-3">
                  Si defines estas tasas, tendrán <b>prioridad</b> sobre el auto-aprendizaje por código arancelario y quedarán bloqueadas al elegir el producto en un expediente.
                </p>
                {arancel && <p className="text-xs text-muted-foreground mb-3">Sugerencia del arancel {arancel.codigo}: Gravamen {sugeridas.gravamen == null ? "sin dato" : `${sugeridas.gravamen}%`} · ITBIS {sugeridas.itbis == null ? "sin dato" : `${sugeridas.itbis}%`}. Las tasas manuales mantienen prioridad.</p>}
                <div className="grid gap-3 md:grid-cols-4">
                  <div className="grid gap-1.5">
                    <Label>Gravamen (%)</Label>
                    <Input type="text" inputMode="decimal" placeholder={sugeridas.gravamen == null ? "Sin tasa" : `${sugeridas.gravamen} (arancel)`} value={editar.pct_gravamen}
                      onChange={(e) => { const v = e.target.value.replace(",", "."); if (v === "" || /^\d*\.?\d*$/.test(v)) setEditar({ ...editar, pct_gravamen: v }); }} />
                  </div>
                  <div className="grid gap-1.5">
                    <Label>¿Aplica ISC?</Label>
                    <div className="h-9 flex items-center gap-2">
                      <Switch checked={!!editar.aplica_isc} onCheckedChange={(v) => setEditar({ ...editar, aplica_isc: v, pct_isc: v ? editar.pct_isc : "" })} />
                      <span className="text-sm text-muted-foreground">{editar.aplica_isc ? "Sí" : "No"}</span>
                    </div>
                  </div>
                  {editar.aplica_isc && (
                    <div className="grid gap-1.5">
                      <Label>ISC (%)</Label>
                      <Input type="text" inputMode="decimal" placeholder="0" value={editar.pct_isc}
                        onChange={(e) => { const v = e.target.value.replace(",", "."); if (v === "" || /^\d*\.?\d*$/.test(v)) setEditar({ ...editar, pct_isc: v }); }} />
                    </div>
                  )}
                  <div className="grid gap-1.5">
                    <Label>ITBIS (%)</Label>
                    <Input type="text" inputMode="decimal" placeholder={sugeridas.itbis == null ? "Sin tasa" : `${sugeridas.itbis} (arancel)`} value={editar.pct_itbis}
                      onChange={(e) => { const v = e.target.value.replace(",", "."); if (v === "" || /^\d*\.?\d*$/.test(v)) setEditar({ ...editar, pct_itbis: v }); }} />
                  </div>
                </div>
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditar(null)}>Cancelar</Button>
            <Button onClick={() => guardar.mutate(editar)} disabled={guardar.isPending}>
              {guardar.isPending && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}Guardar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!borrar} onOpenChange={(v) => !v && setBorrar(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>¿Eliminar producto del histórico?</AlertDialogTitle>
            <AlertDialogDescription>
              Se eliminará <b>{borrar}</b> del catálogo de referencia. No afecta expedientes ya declarados.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={() => { if (borrar) eliminar.mutate(borrar); setBorrar(null); }}>Eliminar</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </PaginaTabla>
  );
}
