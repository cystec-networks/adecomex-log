import { SearchInput, ListadoSinResultados } from "@/components/busqueda";
import { leerTodasLasFilas } from "@/lib/lectura-completa";
import { usuarioRuta } from "@/lib/sesion-verificacion";
import { MarcoEncabezado } from "@/components/marco-comun";
import { DocumentoGeneradoVistaPrevia } from "@/components/documento-vista-previa";
import { createFileRoute, redirect, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import type * as XLSXNS from "xlsx";
import { toast } from "@/lib/avisos";
import { supabase } from "@/integrations/supabase/client";
import { CardDescription, CardTitle } from "@/components/ui/card";
import { PaginaTabla, TarjetaTabla, ContenidoTabla, ZonaTabla, BarraTabla } from "@/components/tabla-zona";
import { ColumnasTablaMenu, useColumnasTabla } from "@/components/tabla-columnas";
import type { ColumnaTabla } from "@/lib/tabla-columnas";
import { useCurrentUser } from "@/lib/auth-hooks";
import { BarraAcciones, AccionBarra } from "@/components/barra-acciones";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { CheckCircle2, ChevronLeft, ChevronRight, Download, FileText } from "lucide-react";
import { fetchDatosBancariosReembolso } from "@/lib/reembolso-config";
import { buildEstadoCuentaReembolsosPdf } from "@/lib/pdf-solicitud-reembolso";
import { fmtLocalDate, parseLocalDate } from "@/lib/dates";

/** N° REEBGVEXP y Total siempre a la vista; el resto lo elige cada persona con «Columnas». */
const COLUMNAS = [
  { id: "numero", etiqueta: "N° REEBGVEXP", fija: true },
  { id: "expediente", etiqueta: "Expediente" },
  { id: "cliente", etiqueta: "Cliente" },
  { id: "fecha", etiqueta: "Fecha generación" },
  { id: "total", etiqueta: "Total", fija: true },
  { id: "estado", etiqueta: "Estado" },
  { id: "fechaPago", etiqueta: "Fecha de pago" },
] as const satisfies readonly ColumnaTabla[];

export const Route = createFileRoute("/_authenticated/admin/reembolsos")({
  ssr: false,
  beforeLoad: async () => {
    const data = await usuarioRuta();
    if (!data.user) throw redirect({ to: "/auth" });
    const { data: r } = await supabase
      .from("user_roles").select("role")
      .eq("user_id", data.user.id).in("role", ["admin", "finanzas", "contabilidad"]);
    if (!r || r.length === 0) throw redirect({ to: "/dashboard" });
  },
  component: ReembolsosPage,
  head: () => ({
    meta: [
      { title: "Reembolsos de Gastos | ADECOMEX" },
      { name: "description", content: "Seguimiento de las Solicitudes de Reembolso de Gastos (REEBGVEXP) por período, cliente y estado de cobro." },
      { property: "og:title", content: "Reembolsos de Gastos | ADECOMEX" },
      { property: "og:description", content: "Seguimiento de las Solicitudes de Reembolso de Gastos (REEBGVEXP) por período, cliente y estado de cobro." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
});

type Modo = "semana" | "mes" | "anio";

type Solicitud = {
  expedienteId: string;
  numeroDoc: string;
  expediente: string;
  cliente: string;
  fecha: string; // YYYY-MM-DD
  total: number;
  estado: "pendiente" | "pagado";
  fechaPago: string | null;
};

const fmtMoney = (n: number) =>
  `RD$ ${(n || 0).toLocaleString("es-DO", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

const iso = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

const addDays = (d: Date, n: number) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };

function lunesDe(d: Date) {
  const x = new Date(d);
  const dia = x.getDay();
  x.setHours(0, 0, 0, 0);
  return addDays(x, dia === 0 ? -6 : 1 - dia);
}

const MESES = ["Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio", "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre"];

function ReembolsosPage() {
  const [modo, setModo] = useState<Modo>("mes");
  const [ancla, setAncla] = useState(() => { const d = new Date(); d.setHours(0, 0, 0, 0); return d; });
  const [cliente, setCliente] = useState("");
  const [estadoFiltro, setEstadoFiltro] = useState<"todos" | "pendiente" | "pagado">("todos");
  const { user: usuarioActual } = useCurrentUser();
  const columnas = useColumnasTabla(usuarioActual?.id, "reembolsos", COLUMNAS);
  const { ve } = columnas;
  /** Celdas antes y después de Total (la casilla de selección cuenta), para las filas de totales. */
  const antesTotal = 2 + (["expediente", "cliente", "fecha"] as const).filter((c) => ve(c)).length;
  const despuesTotal = (["estado", "fechaPago"] as const).filter((c) => ve(c)).length;

  const { desde, hasta } = useMemo(() => {
    if (modo === "semana") {
      const l = lunesDe(ancla);
      return { desde: l, hasta: addDays(l, 6) };
    }
    if (modo === "mes") {
      return {
        desde: new Date(ancla.getFullYear(), ancla.getMonth(), 1),
        hasta: new Date(ancla.getFullYear(), ancla.getMonth() + 1, 0),
      };
    }
    return { desde: new Date(ancla.getFullYear(), 0, 1), hasta: new Date(ancla.getFullYear(), 11, 31) };
  }, [modo, ancla]);

  const { data: solicitudes = [], isLoading } = useQuery({
    queryKey: ["reporte-reembolsos"],
    queryFn: async () => {
      const data = await leerTodasLasFilas((a, b) => supabase
        .from("gastos")
        .select(
          "monto, fecha, expediente_id, expedientes!inner(id, numero, reembolso_estado, reembolso_fecha_pago, reembolso_generado_at, clientes(nombre))",
        )
        .eq("es_reembolso", true)
        .is("deleted_at", null).order("id").range(a, b), "reembolsos");

      const mapa = new Map<string, Solicitud>();
      for (const row of (data ?? []) as any[]) {
        const exp = row.expedientes;
        if (!exp) continue;
        const prev = mapa.get(exp.id);
        const generado: string | null = exp.reembolso_generado_at
          ? String(exp.reembolso_generado_at).slice(0, 10)
          : null;
        const fechaFallback = row.fecha ?? "";
        const fecha = generado ?? (prev && prev.fecha > fechaFallback ? prev.fecha : fechaFallback);
        const total = (prev?.total ?? 0) + (Number(row.monto) || 0);
        mapa.set(exp.id, {
          expedienteId: exp.id,
          numeroDoc: `REEBGVEXP-${exp.numero ?? ""}`,
          expediente: exp.numero ?? "",
          cliente: exp.clientes?.nombre ?? "—",
          fecha,
          total,
          estado: (exp.reembolso_estado === "pagado" ? "pagado" : "pendiente"),
          fechaPago: exp.reembolso_fecha_pago ?? null,
        });
      }
      return Array.from(mapa.values()).sort((a, b) => (a.fecha < b.fecha ? 1 : -1));
    },
  });

  const visibles = useMemo(() => {
    const d = iso(desde), h = iso(hasta);
    const q = cliente.trim().toLowerCase();
    return solicitudes.filter((s) =>
      s.fecha >= d && s.fecha <= h &&
      (estadoFiltro === "todos" || s.estado === estadoFiltro) &&
      (!q || s.cliente.toLowerCase().includes(q) || s.expediente.toLowerCase().includes(q)),
    );
  }, [solicitudes, desde, hasta, cliente, estadoFiltro]);

  const totales = useMemo(() => {
    const pendiente = visibles.filter((s) => s.estado === "pendiente").reduce((a, s) => a + s.total, 0);
    const pagado = visibles.filter((s) => s.estado === "pagado").reduce((a, s) => a + s.total, 0);
    return { pendiente, pagado, general: pendiente + pagado };
  }, [visibles]);

  const qc = useQueryClient();
  const [seleccion, setSeleccion] = useState<Set<string>>(new Set());
  const [dlgPago, setDlgPago] = useState(false);
  const [fechaPago, setFechaPago] = useState(() => iso(new Date()));
  const [guardando, setGuardando] = useState(false);
  const seleccionVisible = visibles.filter((s) => seleccion.has(s.expedienteId));
  const todosMarcados = visibles.length > 0 && seleccionVisible.length === visibles.length;
  const toggle = (id: string, on: boolean) =>
    setSeleccion((prev) => { const n = new Set(prev); on ? n.add(id) : n.delete(id); return n; });
  const toggleTodos = (on: boolean) =>
    setSeleccion(on ? new Set(visibles.map((s) => s.expedienteId)) : new Set());

  const marcarPagado = async () => {
    if (!fechaPago || seleccionVisible.length === 0) return;
    setGuardando(true);
    const ids = seleccionVisible.map((s) => s.expedienteId);
    const { data, error } = await supabase
      .from("expedientes")
      .update({ reembolso_estado: "pagado", reembolso_fecha_pago: fechaPago } as any)
      .in("id", ids)
      .select("id");
    setGuardando(false);
    if (error) { toast.error(error.message); return; }
    const n = data?.length ?? 0;
    if (n < ids.length) toast.warning(`Se actualizaron ${n} de ${ids.length}; revise permisos.`);
    else toast.success(`${n} reembolso(s) marcados como pagados`);
    setDlgPago(false);
    setSeleccion(new Set());
    await qc.invalidateQueries({ queryKey: ["reporte-reembolsos"] });
    ids.forEach((id) => {
      qc.invalidateQueries({ queryKey: ["reembolso-estado", id] });
      qc.invalidateQueries({ queryKey: ["expediente", id] });
    });
  };

  const mover = (delta: number) => {
    setAncla((prev) => {
      if (modo === "semana") return addDays(lunesDe(prev), delta * 7);
      if (modo === "mes") return new Date(prev.getFullYear(), prev.getMonth() + delta, 1);
      return new Date(prev.getFullYear() + delta, 0, 1);
    });
  };

  const etiquetaPeriodo =
    modo === "semana"
      ? `Semana del ${fmtLocalDate(iso(desde))} al ${fmtLocalDate(iso(hasta))}`
      : modo === "mes"
        ? `${MESES[ancla.getMonth()]} ${ancla.getFullYear()}`
        : `Año ${ancla.getFullYear()}`;

  const [generandoPdf, setGenerandoPdf] = useState(false);
  const [vistaPreviaPdf, setVistaPreviaPdf] = useState<{ url: string; nombre: string } | null>(null);
  useEffect(() => {
    if (!vistaPreviaPdf) return;
    return () => URL.revokeObjectURL(vistaPreviaPdf.url);
  }, [vistaPreviaPdf]);
  const pendientesVisibles = visibles.filter((s) => s.estado === "pendiente");
  const exportEstadoCuenta = async () => {
    if (pendientesVisibles.length === 0) return;
    setGenerandoPdf(true);
    try {
      const ids = pendientesVisibles.map((s) => s.expedienteId);
      const [expRes, banco] = await Promise.all([
        supabase.from("expedientes")
          .select("id, descripcion_mercancia, bl_awb, cliente_id, clientes(id, nombre, direccion, rnc)")
          .in("id", ids),
        fetchDatosBancariosReembolso(),
      ]);
      if (expRes.error) throw expRes.error;
      const info = new Map((expRes.data ?? []).map((e: any) => [e.id, e]));
      const grupos = new Map<string, { cliente: { nombre: string; direccion: string; rnc: string }; filas: any[] }>();
      for (const s of [...pendientesVisibles].sort((a, b) => (a.fecha < b.fecha ? -1 : 1))) {
        const e: any = info.get(s.expedienteId) ?? {};
        const key = e.clientes?.id ?? s.cliente;
        if (!grupos.has(key)) grupos.set(key, {
          cliente: { nombre: e.clientes?.nombre ?? s.cliente, direccion: e.clientes?.direccion ?? "", rnc: e.clientes?.rnc ?? "" },
          filas: [],
        });
        grupos.get(key)?.filas.push({
          numeroDoc: s.numeroDoc,
          expediente: s.expediente,
          mercanciaBl: [e.descripcion_mercancia, e.bl_awb ? `BL: ${e.bl_awb}` : ""].filter(Boolean).join("\n"),
          fecha: s.fecha ? fmtLocalDate(s.fecha) : "—",
          concepto: "Gastos operativos",
          monto: s.total,
        });
      }
      const lista = [...grupos.values()].sort((a, b) => a.cliente.nombre.localeCompare(b.cliente.nombre));
      const doc = await buildEstadoCuentaReembolsosPdf({
        fecha: new Date().toLocaleDateString("es-DO", { timeZone: "America/Santo_Domingo" }),
        periodo: etiquetaPeriodo,
        clientes: lista,
        datosBancarios: banco,
      });
      const nombre = lista.length === 1 ? lista[0].cliente.nombre.replace(/[^\w]+/g, "_") : "Clientes";
      setVistaPreviaPdf({
        url: URL.createObjectURL(doc.output("blob")),
        nombre: `Estado_Cuenta_Reembolsos_${nombre}_${iso(new Date())}.pdf`,
      });
      if (lista.length > 1) toast.info(`El PDF incluye ${lista.length} clientes, uno por página. Filtre por cliente para un documento individual.`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "No se pudo generar el estado de cuenta");
    } finally {
      setGenerandoPdf(false);
    }
  };

  const exportExcel = async () => {
    const XLSX: typeof XLSXNS = await import("xlsx");
    const aoa: any[][] = [
      ["Reporte de Reembolsos de Gastos"],
      [`Período: ${etiquetaPeriodo}`],
      [`Generado: ${new Date().toLocaleString("es-DO")}`],
      [],
      ["N° REEBGVEXP", "Expediente", "Cliente", "Fecha de generación", "Total (RD$)", "Estado", "Fecha de pago"],
    ];
    visibles.forEach((s) => {
      aoa.push([
        s.numeroDoc, s.expediente, s.cliente,
        fmtLocalDate(s.fecha, undefined, ""), s.total,
        s.estado === "pagado" ? "Pagado" : "Pendiente",
        fmtLocalDate(s.fechaPago, undefined, ""),
      ]);
    });
    aoa.push([]);
    aoa.push(["TOTAL PENDIENTE", "", "", "", totales.pendiente]);
    aoa.push(["TOTAL PAGADO", "", "", "", totales.pagado]);
    aoa.push(["TOTAL GENERAL", "", "", "", totales.general]);

    const ws = XLSX.utils.aoa_to_sheet(aoa);
    ws["!cols"] = [{ wch: 26 }, { wch: 16 }, { wch: 34 }, { wch: 20 }, { wch: 16 }, { wch: 14 }, { wch: 16 }];
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Reembolsos");
    XLSX.writeFile(wb, `Reembolsos_${iso(desde)}_${iso(hasta)}.xlsx`);
  };

  return (
    <PaginaTabla className="p-4">
      <MarcoEncabezado className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="font-display text-2xl font-bold">Reembolsos de Gastos</h1>
          <p className="text-sm text-muted-foreground">
            Seguimiento de cobro de las Solicitudes de Reembolso (REEBGVEXP) por período.
          </p>
        </div>
        <div data-marco-informacion className="flex flex-wrap gap-2">
          <div className="rounded-lg border bg-muted/30 px-4 py-2 text-right">
            <div className="text-xs uppercase tracking-wide text-muted-foreground">Total pendiente</div>
            <div className="text-lg font-bold text-destructive">{fmtMoney(totales.pendiente)}</div>
          </div>
          <div className="rounded-lg border bg-muted/30 px-4 py-2 text-right">
            <div className="text-xs uppercase tracking-wide text-muted-foreground">Total pagado</div>
            <div className="text-lg font-bold">{fmtMoney(totales.pagado)}</div>
          </div>
        </div>
      </MarcoEncabezado>

      <TarjetaTabla>
        <BarraTabla className="justify-between">
            <Tabs value={modo} onValueChange={(v) => setModo(v as Modo)}>
              <TabsList>
                <TabsTrigger value="semana">Semana</TabsTrigger>
                <TabsTrigger value="mes">Mes</TabsTrigger>
                <TabsTrigger value="anio">Año</TabsTrigger>
              </TabsList>
            </Tabs>

            <div className="flex flex-wrap items-center gap-2">
              <Button size="icon" variant="outline" onClick={() => mover(-1)} title="Anterior">
                <ChevronLeft className="h-4 w-4" />
              </Button>
              <Input
                type="date"
                className="w-[160px]"
                value={iso(ancla)}
                onChange={(e) => e.target.value && setAncla(parseLocalDate(e.target.value))}
              />
              <Button size="icon" variant="outline" onClick={() => mover(1)} title="Siguiente">
                <ChevronRight className="h-4 w-4" />
              </Button>
              <SearchInput
                placeholder="Cliente o expediente…"
                className="w-[200px]"
                value={cliente}
                onValueChange={setCliente}
              />
              <Select value={estadoFiltro} onValueChange={(v) => setEstadoFiltro(v as any)}>
                <SelectTrigger className="w-[150px]"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="todos">Todos los estados</SelectItem>
                  <SelectItem value="pendiente">Solo pendientes</SelectItem>
                  <SelectItem value="pagado">Solo pagados</SelectItem>
                </SelectContent>
              </Select>
              <BarraAcciones nombre="Acciones de Reembolsos" principal={null}
                frecuentes={<AccionBarra nombre="Exportar a Excel" icono={Download} soloIcono onClick={exportExcel} disabled={visibles.length === 0} />}
                secundarias={<AccionBarra nombre={generandoPdf ? "Generando…" : "Estado de cuenta PDF"} icono={FileText} onClick={exportEstadoCuenta} disabled={generandoPdf || pendientesVisibles.length === 0} />}
              />
              <ColumnasTablaMenu {...columnas} />
            </div>
        </BarraTabla>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 border-t px-3 py-1.5">
            <CardTitle className="text-base">{etiquetaPeriodo}</CardTitle>
            <CardDescription>{visibles.length} solicitud(es)</CardDescription>
            {seleccionVisible.length > 0 && (
              <Button size="sm" onClick={() => { setFechaPago(iso(new Date())); setDlgPago(true); }}>
                <CheckCircle2 className="mr-1 h-4 w-4" /> Marcar como pagado ({seleccionVisible.length})
              </Button>
            )}
          </div>
        <ContenidoTabla className="p-0">
          {isLoading ? (
            <div className="py-8 text-center text-muted-foreground">Cargando…</div>
          ) : visibles.length === 0 ? (
            <div className="px-4 py-8 text-center text-sm text-muted-foreground"><ListadoSinResultados
              busqueda={cliente}
              filtrosActivos={estadoFiltro !== "todos"}
              onLimpiarBusqueda={() => setCliente("")}
              onLimpiarFiltros={() => setEstadoFiltro("todos")}
              mensajeVacio="No hay solicitudes de reembolso en este período."
            /></div>
          ) : (
            <ZonaTabla aria-label="Reembolsos de gastos">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs uppercase tracking-wide text-muted-foreground whitespace-nowrap">
                  <th data-tabla-seleccion className="py-2">
                    <Checkbox aria-label="Seleccionar todos" checked={todosMarcados} onCheckedChange={(v) => toggleTodos(v === true)} />
                  </th>
                  <th data-tabla-id className="py-2 px-3">N° REEBGVEXP</th>
                  {ve("expediente") && <th className="py-2 px-3">Expediente</th>}
                  {ve("cliente") && <th className="py-2 pr-3">Cliente</th>}
                  {ve("fecha") && <th className="py-2 pr-3">Fecha generación</th>}
                  <th className="py-2 pr-3 text-right">Total</th>
                  {ve("estado") && <th className="py-2 pr-3">Estado</th>}
                  {ve("fechaPago") && <th className="py-2 pr-5">Fecha de pago</th>}
                </tr>
              </thead>
              <tbody>
                {visibles.map((s) => (
                  <tr key={s.expedienteId} className="whitespace-nowrap">
                    <td data-tabla-seleccion className="py-1.5">
                      <Checkbox aria-label={`Seleccionar ${s.numeroDoc}`} checked={seleccion.has(s.expedienteId)} onCheckedChange={(v) => toggle(s.expedienteId, v === true)} />
                    </td>
                    <td data-tabla-id className="py-1.5 px-3 font-mono font-medium">{s.numeroDoc}</td>
                    {ve("expediente") && <td className="py-1.5 px-3">
                       <Link to="/expedientes/$id" params={{ id: s.expedienteId }} className="expediente-numero hover:underline">
                        {s.expediente}
                      </Link>
                    </td>}
                    {ve("cliente") && <td className="py-1.5 pr-3 max-w-[260px] truncate" title={s.cliente}>{s.cliente}</td>}
                    {ve("fecha") && <td className="py-1.5 pr-3">{fmtLocalDate(s.fecha)}</td>}
                    <td className="py-1.5 pr-3 text-right font-semibold">{fmtMoney(s.total)}</td>
                    {ve("estado") && <td className="py-1.5 pr-3">
                      <Badge variant={s.estado === "pagado" ? "secondary" : "destructive"} className="font-normal">
                        {s.estado === "pagado" ? "Pagado" : "Pendiente"}
                      </Badge>
                    </td>}
                    {ve("fechaPago") && <td className="py-1.5 pr-5">{fmtLocalDate(s.fechaPago)}</td>}
                  </tr>
                ))}
                <tr data-tabla-fila="total" className="font-semibold whitespace-nowrap">
                  <td className="py-2 px-3 text-xs uppercase tracking-wide" colSpan={antesTotal}><span className="sticky left-3 inline-block">Total pendiente</span></td>
                  <td className="py-2 pr-3 text-right text-destructive">{fmtMoney(totales.pendiente)}</td>
                  {despuesTotal > 0 && <td colSpan={despuesTotal} />}
                </tr>
                <tr data-tabla-fila="total" className="font-semibold whitespace-nowrap">
                  <td className="py-2 px-3 text-xs uppercase tracking-wide" colSpan={antesTotal}><span className="sticky left-3 inline-block">Total pagado</span></td>
                  <td className="py-2 pr-3 text-right">{fmtMoney(totales.pagado)}</td>
                  {despuesTotal > 0 && <td colSpan={despuesTotal} />}
                </tr>
                <tr data-tabla-fila="total" className="font-bold whitespace-nowrap">
                  <td className="py-2 px-3 text-xs uppercase tracking-wide" colSpan={antesTotal}><span className="sticky left-3 inline-block">Total del período</span></td>
                  <td className="py-2 pr-3 text-right">{fmtMoney(totales.general)}</td>
                  {despuesTotal > 0 && <td colSpan={despuesTotal} />}
                </tr>
              </tbody>
            </table>
            </ZonaTabla>
          )}
        </ContenidoTabla>
      </TarjetaTabla>

      <Dialog open={vistaPreviaPdf !== null} onOpenChange={(open) => { if (!open) setVistaPreviaPdf(null); }}>
        <DialogContent className="max-w-4xl w-[95vw] h-[85vh] flex flex-col p-0 gap-0" aria-describedby={undefined}>
          <DialogHeader className="px-5 py-3 pr-10 border-b shrink-0">
            <DialogTitle className="text-base">Estado de Cuenta de Reembolsos Pendientes · {vistaPreviaPdf?.nombre}</DialogTitle>
          </DialogHeader>
          <div className="flex min-h-0 flex-1 flex-col bg-muted/30 overflow-hidden">
            {vistaPreviaPdf && (
              <DocumentoGeneradoVistaPrevia url={vistaPreviaPdf.url} nombre={vistaPreviaPdf.nombre} />
            )}
          </div>
          <DialogFooter className="px-5 py-3 border-t gap-2 shrink-0 sm:justify-between">
            {vistaPreviaPdf && (
              <Button variant="outline" size="sm" asChild>
                <a href={vistaPreviaPdf.url} download={vistaPreviaPdf.nombre}>
                  <Download className="mr-1 h-4 w-4" /> Descargar
                </a>
              </Button>
            )}
            <Button size="sm" onClick={() => setVistaPreviaPdf(null)}>Cerrar</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={dlgPago} onOpenChange={setDlgPago}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Marcar como pagado</DialogTitle>
            <DialogDescription>
              {seleccionVisible.length} reembolso(s) por {fmtMoney(seleccionVisible.reduce((a, s) => a + s.total, 0))}.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-1.5">
            <label className="text-[13px] font-medium" htmlFor="fecha-pago-lote">Fecha de pago</label>
            <Input id="fecha-pago-lote" type="date" value={fechaPago} onChange={(e) => setFechaPago(e.target.value)} />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDlgPago(false)} disabled={guardando}>Cancelar</Button>
            <Button onClick={marcarPagado} disabled={guardando || !fechaPago}>
              {guardando ? "Guardando…" : "Confirmar"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </PaginaTabla>
  );
}
