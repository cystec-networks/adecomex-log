import { SearchInput } from "@/components/busqueda";
import { coincideFila, prepararBusqueda } from "@/lib/busqueda-identificadores";
import { MarcoEncabezado } from "@/components/marco-comun";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { CardTitle } from "@/components/ui/card";
import { PaginaTabla, TarjetaTabla, ContenidoTabla, ZonaTabla, BarraTabla } from "@/components/tabla-zona";
import { ColumnasTablaMenu, useColumnasTabla } from "@/components/tabla-columnas";
import type { ColumnaTabla } from "@/lib/tabla-columnas";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { PackageMinus, Warehouse, ExternalLink } from "lucide-react";
import { toast } from "@/lib/avisos";
import { useMyRoles, useCurrentUser } from "@/lib/auth-hooks";

export const Route = createFileRoute("/_authenticated/almacen/")({
  component: AlmacenPage,
  head: () => ({
    meta: [
      { title: "Existencias de Almacén | ADECOMEX" },
      { name: "description", content: "Control de existencias por almacén: cantidades disponibles, costo unitario real y salidas de mercancía." },
      { property: "og:title", content: "Existencias de Almacén | ADECOMEX" },
      { property: "og:description", content: "Control de existencias por almacén y registro de salidas de mercancía." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
});

/** Producto y Acciones siempre a la vista; el resto lo elige cada persona con «Columnas». */
const COLUMNAS = [
  { id: "almacen", etiqueta: "Almacén" },
  { id: "producto", etiqueta: "Producto", fija: true },
  { id: "expediente", etiqueta: "Expediente" },
  { id: "cliente", etiqueta: "Cliente" },
  { id: "pais", etiqueta: "País de Origen" },
  { id: "cantidad", etiqueta: "Cantidad" },
  { id: "disponible", etiqueta: "Disponible" },
  { id: "costo", etiqueta: "Costo Unit." },
  { id: "costoVenta", etiqueta: "Costo de Venta" },
  { id: "valor", etiqueta: "Valor en Stock" },
  { id: "acciones", etiqueta: "Acciones", fija: true },
] as const satisfies readonly ColumnaTabla[];

const nf = (n: number) => n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

function AlmacenPage() {
  const qc = useQueryClient();
  const { data: roles } = useMyRoles();
  const { user } = useCurrentUser();
  const puedeSalida = !!roles?.some((r) => ["admin", "operaciones", "agente_aduanal"].includes(r));

  const [almacenFiltro, setAlmacenFiltro] = useState<string>("todos");
  const [clienteFiltro, setClienteFiltro] = useState("");
  const [soloExistencia, setSoloExistencia] = useState(true);
  const columnas = useColumnasTabla(user?.id, "almacen-existencias", COLUMNAS);
  const { ve } = columnas;

  const { data: almacenes } = useQuery({
    queryKey: ["almacenes"],
    queryFn: async () =>
      (await (supabase.from("almacenes" as any) as any).select("id,nombre,ubicacion,activo").order("nombre")).data ?? [],
  });

  const { data: stock, isLoading } = useQuery({
    queryKey: ["almacen-stock"],
    queryFn: async () => {
      const { data, error } = await (supabase.from("almacen_stock" as any) as any)
        .select("*, almacenes(id,nombre), expedientes(id,numero,clientes(nombre))")
        .order("fecha_entrada", { ascending: false });
      if (error) throw error;
      return (data ?? []) as any[];
    },
  });

  const filas = useMemo(() => {
    const q = clienteFiltro.trim();
    const busqueda = prepararBusqueda(q);
    return (stock ?? []).filter((s) => {
      if (almacenFiltro !== "todos" && s.almacen_id !== almacenFiltro) return false;
      if (soloExistencia && Number(s.cantidad_disponible) <= 0) return false;
      if (q && !coincideFila(busqueda, { textos: [s.expedientes?.clientes?.nombre], identificadores: [s.expedientes?.numero] })) return false;
      return true;
    });
  }, [stock, almacenFiltro, clienteFiltro, soloExistencia]);

  const valorTotal = filas.reduce(
    (s, r) => s + (Number(r.cantidad_disponible) || 0) * (Number(r.costo_unitario_real) || 0),
    0,
  );

  const [salida, setSalida] = useState<any | null>(null);
  const [cantidad, setCantidad] = useState("");
  const [destinatario, setDestinatario] = useState("");
  const [nota, setNota] = useState("");

  const abrirSalida = (row: any) => {
    setSalida(row);
    setCantidad("");
    setDestinatario("");
    setNota("");
  };

  const registrar = useMutation({
    mutationFn: async () => {
      const cant = Number(cantidad);
      const disp = Number(salida.cantidad_disponible) || 0;
      if (!cant || cant <= 0) throw new Error("Indica una cantidad válida");
      if (cant > disp) throw new Error(`La cantidad no puede exceder la disponible (${nf(disp)})`);
      const { error } = await (supabase.from("almacen_movimientos" as any) as any).insert({
        almacen_stock_id: salida.id,
        tipo: "salida",
        cantidad: cant,
        destinatario: destinatario.trim() || null,
        nota: nota.trim() || null,
        creado_por: user?.id ?? null,
      });
      if (error) throw error;
      return { queda: disp - cant };
    },
    onSuccess: ({ queda }) => {
      if (queda <= 0) toast.success("Salida registrada. El producto quedó sin existencia en almacén.");
      else toast.success("Salida registrada");
      setSalida(null);
      qc.invalidateQueries({ queryKey: ["almacen-stock"] });
    },
    onError: (e: any) => toast.error(e.message),
  });

  return (
    <PaginaTabla className="p-4">
      <MarcoEncabezado>
        <h1 className="text-xl font-display font-bold flex items-center gap-2">
          <Warehouse className="h-5 w-5 text-primary" /> Existencias
        </h1>
        <p className="text-sm text-muted-foreground">
          Mercancía nacionalizada que entró a almacén desde la Liquidación Final del expediente.
        </p>
      </MarcoEncabezado>

      <TarjetaTabla>
        <BarraTabla>
          <CardTitle className="flex-1 min-w-[100px] whitespace-nowrap text-sm font-semibold uppercase tracking-wide text-primary">Inventario</CardTitle>
          <Select value={almacenFiltro} onValueChange={setAlmacenFiltro}>
            <SelectTrigger className="h-8 w-52 text-xs"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="todos">Todos los almacenes</SelectItem>
              {(almacenes ?? []).map((a: any) => (
                <SelectItem key={a.id} value={a.id}>{a.nombre}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <SearchInput
            className="h-8 w-60"
            inputClassName="h-8 text-xs"
            aria-label="Filtrar por cliente o Expediente"
            placeholder="Filtrar por cliente o Expediente…"
            value={clienteFiltro}
            onValueChange={setClienteFiltro}
          />
          <div className="flex items-center gap-2">
            <Switch id="solo-exist" checked={soloExistencia} onCheckedChange={setSoloExistencia} />
            <Label htmlFor="solo-exist" className="text-xs">Solo con existencia</Label>
          </div>
          <ColumnasTablaMenu {...columnas} />
        </BarraTabla>
        <ContenidoTabla className="p-0">
          {isLoading ? (
            <p className="px-4 py-6 text-sm text-muted-foreground">Cargando…</p>
          ) : filas.length === 0 ? (
            <p className="px-4 py-6 text-sm text-muted-foreground">No hay existencias con los filtros actuales.</p>
          ) : (
            <ZonaTabla aria-label="Existencias de almacén">
              <table className="w-full text-xs">
                <thead>
                  <tr className="text-left text-muted-foreground">
                    {ve("almacen") && <th className="py-2 px-3 whitespace-nowrap">Almacén</th>}
                    <th data-tabla-id className="py-2 px-3 whitespace-nowrap">Producto</th>
                    {ve("expediente") && <th className="py-2 px-2 whitespace-nowrap">Expediente</th>}
                    {ve("cliente") && <th className="py-2 px-2 whitespace-nowrap">Cliente</th>}
                    {ve("pais") && <th className="py-2 px-2 whitespace-nowrap">País de Origen</th>}
                    {ve("cantidad") && <th className="py-2 px-2 text-right whitespace-nowrap">Cantidad</th>}
                    {ve("disponible") && <th className="py-2 px-2 text-right whitespace-nowrap">Disponible</th>}
                    {ve("costo") && <th className="py-2 px-2 text-right whitespace-nowrap">Costo Unit.</th>}
                    {ve("costoVenta") && <th className="py-2 px-2 text-right whitespace-nowrap">Costo de Venta</th>}
                    {ve("valor") && <th className="py-2 px-2 text-right whitespace-nowrap">Valor en Stock</th>}
                    <th data-tabla-acciones className="py-2 text-right">Acciones</th>
                  </tr>
                </thead>
                <tbody>
                  {filas.map((r) => {
                    const disp = Number(r.cantidad_disponible) || 0;
                    const cu = Number(r.costo_unitario_real) || 0;
                    return (
                      <tr key={r.id}>
                        {ve("almacen") && <td className="py-2 px-3 whitespace-nowrap">{r.almacenes?.nombre ?? "—"}</td>}
                        <td data-tabla-id className="py-2 px-3 max-w-[220px]">
                          <div className="font-medium truncate" title={r.producto ?? undefined}>{r.producto}</div>
                          <div className="text-muted-foreground">{r.codigo_arancelario ?? "—"}</div>
                        </td>
                        {ve("expediente") && <td className="py-2 px-2 whitespace-nowrap">
                          {r.expedientes?.id ? (
                            <Link
                              to="/expedientes/$id"
                              params={{ id: r.expedientes.id }}
                              className="expediente-numero hover:underline inline-flex items-center gap-1"
                            >
                              {r.expedientes.numero} <ExternalLink className="h-3 w-3" />
                            </Link>
                          ) : "—"}
                        </td>}
                        {ve("cliente") && <td className="py-2 px-2 max-w-[220px] truncate" title={r.expedientes?.clientes?.nombre ?? undefined}>{r.expedientes?.clientes?.nombre ?? "—"}</td>}
                        {ve("pais") && <td className="py-2 px-2 whitespace-nowrap">{r.pais_origen ?? "—"}</td>}
                        {ve("cantidad") && <td className="py-2 px-2 text-right whitespace-nowrap">{nf(Number(r.cantidad) || 0)} {r.unidad ?? ""}</td>}
                        {ve("disponible") && <td className="py-2 px-2 text-right font-medium whitespace-nowrap">{nf(disp)}</td>}
                        {ve("costo") && <td className="py-2 px-2 text-right whitespace-nowrap">{nf(cu)}</td>}
                        {ve("costoVenta") && <td className="py-2 px-2 text-right whitespace-nowrap">{r.costo_venta_unitario == null ? "—" : nf(Number(r.costo_venta_unitario))}</td>}
                        {ve("valor") && <td className="py-2 px-2 text-right font-medium tabular-nums whitespace-nowrap">{nf(disp * cu)}</td>}
                        <td data-tabla-acciones className="py-2 text-right">
                          {puedeSalida && disp > 0 && (
                            <Button variant="outline" size="sm" onClick={() => abrirSalida(r)}>
                              <PackageMinus className="h-4 w-4 mr-1" /> Registrar salida
                            </Button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                  <tr data-tabla-fila="total">
                    <td colSpan={columnas.cantidad} className="py-2 px-3">
                      <div className="tabla-grupo-contenido text-right text-sm font-semibold">Valor total en stock: US$ {nf(valorTotal)}</div>
                    </td>
                  </tr>
                </tbody>
              </table>
            </ZonaTabla>
          )}
        </ContenidoTabla>
      </TarjetaTabla>

      <Dialog open={!!salida} onOpenChange={(v) => !v && setSalida(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Registrar salida</DialogTitle>
          </DialogHeader>
          {salida && (
            <div className="space-y-3">
              <div className="text-xs text-muted-foreground">
                {salida.producto} — disponible: <span className="font-medium">{nf(Number(salida.cantidad_disponible) || 0)} {salida.unidad ?? ""}</span>
              </div>
              <div className="space-y-1">
                <Label>Cantidad a entregar *</Label>
                <Input
                  type="number"
                  step="0.001"
                  max={Number(salida.cantidad_disponible) || 0}
                  value={cantidad}
                  onChange={(e) => setCantidad(e.target.value)}
                />
              </div>
              <div className="space-y-1">
                <Label>Destinatario</Label>
                <Input value={destinatario} onChange={(e) => setDestinatario(e.target.value)} placeholder="Cliente / persona que retira" />
              </div>
              <div className="space-y-1">
                <Label>Nota</Label>
                <Textarea value={nota} onChange={(e) => setNota(e.target.value)} rows={2} />
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setSalida(null)}>Cancelar</Button>
            <Button onClick={() => registrar.mutate()} disabled={registrar.isPending}>Registrar salida</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </PaginaTabla>
  );
}
