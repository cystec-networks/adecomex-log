import { leerPaginado } from "@/lib/lectura-completa";
import { usuarioRuta } from "@/lib/sesion-verificacion";
import { MarcoEncabezado } from "@/components/marco-comun";
import { createFileRoute, redirect } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { Badge } from "@/components/ui/badge";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import {
  Dialog, DialogContent, DialogHeader, DialogBody, DialogTitle, DialogFooter, DialogDescription,
} from "@/components/ui/dialog";
import { toast } from "@/lib/avisos";
import { Pencil, Plus, Trash2, Copy, AlertTriangle, CreditCard } from "lucide-react";
import { TIPOS_BIENES_SERVICIOS, TIPOS_RETENCION_ISR } from "@/lib/fiscal-606";
import { EscanearFacturaButton } from "@/components/escanear-factura-button";
import { DocumentoPreviewButton } from "@/components/documento-preview-dialog";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { nombreArchivoStorage } from "@/lib/nombre-archivo-storage";
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, Legend,
} from "recharts";


export const Route = createFileRoute("/_authenticated/admin/gastos-operativos")({
  head: () => ({ meta: [
    { title: "Gastos Operativos | ADECOMEX Flow" },
    { name: "description", content: "Gastos Operativos: consulta y gestión en ADECOMEX Flow." },
    { property: "og:title", content: "Gastos Operativos | ADECOMEX Flow" },
    { property: "og:description", content: "Gastos Operativos: consulta y gestión en ADECOMEX Flow." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  ssr: false,
  beforeLoad: async () => {
    const data = await usuarioRuta();
    if (!data.user) throw redirect({ to: "/auth" });
    const { data: r } = await supabase
      .from("user_roles").select("role")
      .eq("user_id", data.user.id).in("role", ["admin","contabilidad"]);
    if (!r || r.length === 0) throw redirect({ to: "/dashboard" });
  },
  component: GastosOperativosPage,
});

const CONCEPTOS = [
  "Nómina", "Alquiler", "Servicios (luz/agua/internet)", "Comunicaciones",
  "Combustible administrativo", "Mantenimiento oficina", "Software / SaaS",
  "Contabilidad / Legal", "Impuestos", "Bancarios", "Marketing",
  "Suministros de oficina", "Otros",
];

const fmt = (n: number, m: string) =>
  `${m === "USD" ? "US$" : m === "EUR" ? "€" : "RD$"} ${(n || 0).toLocaleString("es-DO", { maximumFractionDigits: 2 })}`;

function ymOf(d: Date) { return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`; }

type Moneda = "DOP" | "USD" | "EUR";
type TipoId = "RNC" | "CEDULA" | "PASAPORTE";
type FormaPago = "efectivo" | "cheque_transferencia" | "tarjeta" | "credito" | "permuta" | "nota_credito" | "mixto";
type Categoria = "nomina" | "gastos_menores_ncf" | "gastos_financieros_ncf" | "pago_transportes_ncf" | "compras_ncf" | "otros";

const FORMA_PAGO_LABEL: Record<FormaPago, string> = {
  efectivo: "Efectivo",
  cheque_transferencia: "Cheque / Transferencia",
  tarjeta: "Tarjeta de Crédito",
  credito: "Crédito",
  permuta: "Permuta",
  nota_credito: "Nota de Crédito",
  mixto: "Mixto",
};
const FORMA_PAGO_ORDEN: FormaPago[] = ["efectivo", "cheque_transferencia", "tarjeta", "credito", "permuta", "nota_credito", "mixto"];

const CATEGORIA_LABEL: Record<Categoria, string> = {
  nomina: "Nómina",
  gastos_menores_ncf: "Gastos Menores NCF",
  gastos_financieros_ncf: "Gastos Financieros NCF",
  pago_transportes_ncf: "Pago Transportes NCF",
  compras_ncf: "Compras con NCF",
  otros: "Otros",
};
const CATEGORIA_ORDEN: Categoria[] = ["nomina", "gastos_menores_ncf", "gastos_financieros_ncf", "pago_transportes_ncf", "compras_ncf", "otros"];

function montoTotalGasto(r: Row): number {
  const fiscal = Number(r.monto_facturado_servicios ?? 0) + Number(r.monto_facturado_bienes ?? 0) + Number(r.itbis_facturado ?? 0);
  return fiscal > 0 ? fiscal : Number(r.monto || 0);
}
type Row = {
  id: string; concepto: string; categoria: Categoria; monto: number; moneda: Moneda; fecha: string;
  es_recurrente: boolean; comprobante_url: string | null; notas: string | null;
  rnc_cedula_proveedor?: string | null;
  tipo_id_proveedor?: TipoId | null;
  ncf_proveedor?: string | null;
  tipo_ncf_proveedor?: string | null;
  ncf_modificado?: string | null;
  monto_facturado?: number | null;
  itbis_facturado?: number | null;
  itbis_retenido?: number | null;
  isr_retenido?: number | null;
  forma_pago?: FormaPago | null;
  tipo_bienes_servicios?: number | null;
  monto_facturado_servicios?: number | null;
  monto_facturado_bienes?: number | null;
  tipo_retencion_isr?: number | null;
  itbis_proporcionalidad_349?: number | null;
  itbis_llevado_costo?: number | null;
  itbis_percibido_compras?: number | null;
  isr_percibido_compras?: number | null;
  impuesto_selectivo_consumo?: number | null;
  otros_impuestos_tasas?: number | null;
  monto_propina_legal?: number | null;
};

const RNC_RE = /^(\d{9}|\d{11})$/;
const NCF_RE = /^[A-Za-z0-9]{11}$|^[A-Za-z0-9]{13}$/;

function GastosOperativosPage() {
  const qc = useQueryClient();
  const [anchor, setAnchor] = useState<Date>(() => new Date());
  const [modo, setModo] = useState<"mes" | "anual">("mes");

  const [editing, setEditing] = useState<Row | null>(null);
  const [copyOpen, setCopyOpen] = useState(false);
  const [fCategoria, setFCategoria] = useState<Categoria | "todas">("todas");

  const from = new Date(anchor.getFullYear(), anchor.getMonth(), 1);
  const to = new Date(anchor.getFullYear(), anchor.getMonth() + 1, 0);
  const fromStr = from.toISOString().slice(0, 10);
  const toStr = to.toISOString().slice(0, 10);

  const prevFrom = new Date(anchor.getFullYear(), anchor.getMonth() - 1, 1);
  const prevTo = new Date(anchor.getFullYear(), anchor.getMonth(), 0);

  const { data, isLoading } = useQuery({
    queryKey: ["gastos-op", ymOf(anchor), fCategoria],
    queryFn: async () => {
      const consultaActual = () => {
        const q = supabase.from("gastos_operativos").select("*")
          .is("eliminado_en", null)
          .gte("fecha", fromStr).lte("fecha", toStr);
        return (fCategoria !== "todas" ? q.eq("categoria", fCategoria) : q).order("fecha", { ascending: false });
      };
      const [cur, prev] = await Promise.all([
        leerPaginado(consultaActual, "gastos operativos del mes"),
        leerPaginado(() => supabase.from("gastos_operativos").select("*")
          .is("eliminado_en", null).eq("es_recurrente", true)
          .gte("fecha", prevFrom.toISOString().slice(0, 10))
          .lte("fecha", prevTo.toISOString().slice(0, 10)), "gastos operativos"),
      ]);
      if (cur.error) throw cur.error;
      if (prev.error) throw prev.error;
      return { rows: (cur.data ?? []) as Row[], prevRecurrentes: (prev.data ?? []) as Row[] };
    },
  });

  const rows = data?.rows ?? [];
  const totalDOP = useMemo(() =>
    rows.filter(r => r.moneda === "DOP").reduce((s, r) => s + Number(r.monto || 0), 0), [rows]);
  const totalUSD = useMemo(() =>
    rows.filter(r => r.moneda === "USD").reduce((s, r) => s + Number(r.monto || 0), 0), [rows]);
  const recurrentes = rows.filter(r => r.es_recurrente).length;

  const resumenFormaPago = useMemo(() => {
    const map = new Map<string, { key: FormaPago; moneda: Moneda; total: number; count: number }>();
    for (const r of rows) {
      if (!r.forma_pago) continue;
      const key = `${r.forma_pago}::${r.moneda}`;
      const cur = map.get(key) ?? { key: r.forma_pago as FormaPago, moneda: r.moneda, total: 0, count: 0 };
      cur.total += montoTotalGasto(r);
      cur.count += 1;
      map.set(key, cur);
    }
    return [...map.values()].sort(
      (a, b) => FORMA_PAGO_ORDEN.indexOf(a.key) - FORMA_PAGO_ORDEN.indexOf(b.key) || a.moneda.localeCompare(b.moneda),
    );
  }, [rows]);

  const resumenCategoria = useMemo(() => {
    const map = new Map<Categoria, { key: Categoria; total: number; count: number }>();
    for (const r of rows) {
      const cat = r.categoria ?? "otros";
      const cur = map.get(cat) ?? { key: cat, total: 0, count: 0 };
      cur.total += montoTotalGasto(r);
      cur.count += 1;
      map.set(cat, cur);
    }
    return [...map.values()].sort(
      (a, b) => CATEGORIA_ORDEN.indexOf(a.key) - CATEGORIA_ORDEN.indexOf(b.key),
    );
  }, [rows]);

  // Alerta: recurrentes del mes anterior aún no registrados este mes
  const conceptosEsteMes = new Set(rows.map(r => `${r.concepto}::${r.moneda}`));
  const faltantes = (data?.prevRecurrentes ?? []).filter(
    r => !conceptosEsteMes.has(`${r.concepto}::${r.moneda}`)
  );

  const del = useMutation({
    mutationFn: async (id: string) => {
      const { data: u } = await supabase.auth.getUser();
      const { error } = await supabase.from("gastos_operativos").update({
        eliminado_en: new Date().toISOString(), eliminado_por: u.user?.id,
      }).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => { toast.success("Gasto eliminado"); qc.invalidateQueries({ queryKey: ["gastos-op"] }); },
    onError: (e: any) => toast.error(e.message),
  });

  const copiarRecurrentes = useMutation({
    mutationFn: async (ids: string[]) => {
      const items = (data?.prevRecurrentes ?? []).filter(r => ids.includes(r.id));
      const { data: u } = await supabase.auth.getUser();
      const newFecha = `${ymOf(anchor)}-${String(Math.min(new Date().getDate(), 28)).padStart(2, "0")}`;
      const payload = items.map(r => ({
        concepto: r.concepto, categoria: r.categoria, monto: r.monto, moneda: r.moneda,
        fecha: newFecha, es_recurrente: true, notas: r.notas,
        created_by: u.user?.id,
      }));
      if (!payload.length) return;
      const { error } = await supabase.from("gastos_operativos").insert(payload);
      if (error) throw error;
    },
    onSuccess: () => { toast.success("Recurrentes copiados"); setCopyOpen(false); qc.invalidateQueries({ queryKey: ["gastos-op"] }); },
    onError: (e: any) => toast.error(e.message),
  });

  return (
    <>
      <div className="p-6 space-y-6 max-w-6xl mx-auto">
        <MarcoEncabezado className="flex items-center justify-between flex-wrap gap-3">
          <div>
            <h1 className="text-2xl font-bold">Gastos Operativos</h1>
            <p className="text-sm text-muted-foreground">Gastos generales/fijos del negocio, independientes de expedientes y transportes.</p>
          </div>
          <div data-marco-informacion className="flex items-center gap-2 flex-wrap">
            <Tabs value={modo} onValueChange={(v) => setModo(v as "mes" | "anual")}>
              <TabsList>
                <TabsTrigger value="mes">Detalle mensual</TabsTrigger>
                <TabsTrigger value="anual">Vista Anual</TabsTrigger>
              </TabsList>
            </Tabs>
            {modo === "mes" && (
              <>
                <Button variant="outline" size="sm" onClick={() => setAnchor(new Date(anchor.getFullYear(), anchor.getMonth() - 1, 1))}>◄</Button>
                <div className="font-medium w-32 text-center capitalize">
                  {anchor.toLocaleDateString("es-DO", { month: "long", year: "numeric" })}
                </div>
                <Button variant="outline" size="sm" onClick={() => setAnchor(new Date(anchor.getFullYear(), anchor.getMonth() + 1, 1))}>►</Button>
                <div className="min-w-[180px]">
                  <Select value={fCategoria} onValueChange={(v) => setFCategoria(v as Categoria | "todas")}>
                    <SelectTrigger>
                      <SelectValue placeholder="Categoría" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="todas">Todas las categorías</SelectItem>
                      {CATEGORIA_ORDEN.map((c) => (
                        <SelectItem key={c} value={c}>{CATEGORIA_LABEL[c]}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </>
            )}
            <Button onClick={() => setEditing({ id: "", concepto: "", categoria: "otros", monto: 0, moneda: "DOP", fecha: new Date().toISOString().slice(0, 10), es_recurrente: false, comprobante_url: null, notas: null, rnc_cedula_proveedor: null, tipo_id_proveedor: null, ncf_proveedor: null, tipo_ncf_proveedor: null, ncf_modificado: null, monto_facturado: 0, itbis_facturado: 0, itbis_retenido: 0, isr_retenido: 0, forma_pago: null })}>
              <Plus className="h-4 w-4 mr-1" /> Nuevo gasto
            </Button>
          </div>
        </MarcoEncabezado>

        {modo === "mes" ? (
          <>


        {faltantes.length > 0 && (
          <Card className="border-amber-500/40 bg-amber-500/5">
            <CardContent className="p-4 flex items-start gap-3">
              <AlertTriangle className="h-5 w-5 text-amber-600 mt-0.5" />
              <div className="flex-1">
                <div className="font-medium text-amber-900 dark:text-amber-200">
                  {faltantes.length} gasto{faltantes.length === 1 ? "" : "s"} recurrente{faltantes.length === 1 ? "" : "s"} del mes anterior aún no registrado{faltantes.length === 1 ? "" : "s"} este mes
                </div>
                <div className="text-sm text-muted-foreground mt-1">
                  {faltantes.slice(0, 3).map(r => r.concepto).join(", ")}{faltantes.length > 3 ? "…" : ""}
                </div>
              </div>
              <Button variant="outline" size="sm" onClick={() => setCopyOpen(true)}>
                <Copy className="h-4 w-4 mr-1" /> Revisar y copiar
              </Button>
            </CardContent>
          </Card>
        )}

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <Card><CardHeader className="pb-2"><CardDescription>Total del mes (DOP)</CardDescription><CardTitle>{fmt(totalDOP, "DOP")}</CardTitle></CardHeader></Card>
          <Card><CardHeader className="pb-2"><CardDescription>Total del mes (USD)</CardDescription><CardTitle>{fmt(totalUSD, "USD")}</CardTitle></CardHeader></Card>
          <Card><CardHeader className="pb-2"><CardDescription>Registros / Recurrentes</CardDescription><CardTitle>{rows.length} <span className="text-sm font-normal text-muted-foreground">/ {recurrentes} rec.</span></CardTitle></CardHeader></Card>
        </div>

        {resumenFormaPago.length > 0 && (
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Resumen por forma de pago</CardTitle>
              <CardDescription>Total del mes (monto facturado con ITBIS cuando hay datos fiscales)</CardDescription>
            </CardHeader>
            <CardContent className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {resumenFormaPago.map((g) => {
                const esTarjeta = g.key === "tarjeta";
                return (
                  <div
                    key={`${g.key}-${g.moneda}`}
                    className={`rounded-lg border p-3 ${esTarjeta ? "border-amber-500/50 bg-amber-500/10" : "bg-muted/30"}`}
                  >
                    <div className="flex items-center gap-2 text-xs text-muted-foreground">
                      {esTarjeta && <CreditCard className="h-4 w-4 text-amber-600" />}
                      {FORMA_PAGO_LABEL[g.key]} · {g.moneda}
                    </div>
                    <div className={`text-lg font-semibold ${esTarjeta ? "text-amber-700 dark:text-amber-300" : ""}`}>
                      {fmt(g.total, g.moneda)}
                    </div>
                    <div className="text-xs text-muted-foreground">
                      {g.count} gasto{g.count === 1 ? "" : "s"}{esTarjeta ? " · pendiente en estado de cuenta" : ""}
                    </div>
                  </div>
                );
              })}
            </CardContent>
          </Card>
        )}

        {resumenCategoria.length > 0 && (
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Resumen por categoría</CardTitle>
              <CardDescription>Total del mes por categoría (monto facturado con ITBIS cuando hay datos fiscales)</CardDescription>
            </CardHeader>
            <CardContent className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {resumenCategoria.map((g) => (
                <div key={g.key} className="rounded-lg border bg-muted/30 p-3">
                  <div className="text-xs text-muted-foreground">{CATEGORIA_LABEL[g.key]}</div>
                  <div className="text-lg font-semibold">{fmt(g.total, "DOP")}</div>
                  <div className="text-xs text-muted-foreground">{g.count} gasto{g.count === 1 ? "" : "s"}</div>
                </div>
              ))}
            </CardContent>
          </Card>
        )}

        <Card>
          <CardHeader><CardTitle>Gastos del mes</CardTitle></CardHeader>
          <CardContent>
            {isLoading ? <div className="text-sm text-muted-foreground">Cargando…</div> :
             rows.length === 0 ? <div className="text-sm text-muted-foreground py-8 text-center">Sin gastos registrados este mes.</div> : (
              <div className="overflow-auto max-h-[70vh]">
                <table className="w-full text-sm">
                  <thead className="sticky-table-header text-left border-b text-muted-foreground">
                    <tr>
                      <th className="py-2 pr-3">Fecha</th>
                      <th className="py-2 pr-3">Categoría</th>
                      <th className="py-2 pr-3">Concepto</th>
                      <th className="py-2 pr-3 text-right">Monto</th>
                      <th className="py-2 pr-3">Recurrente</th>
                      <th className="py-2 pr-3">Notas</th>
                      <th className="py-2 pr-3 text-right">Acciones</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map(r => (
                      <tr key={r.id} className="border-b hover:bg-muted/40">
                        <td className="py-2 pr-3 whitespace-nowrap">{r.fecha}</td>
                        <td className="py-2 pr-3"><Badge variant="outline">{CATEGORIA_LABEL[r.categoria]}</Badge></td>
                        <td className="py-2 pr-3">{r.concepto}</td>
                        <td className="py-2 pr-3 text-right whitespace-nowrap">{fmt(Number(r.monto), r.moneda)}</td>
                        <td className="py-2 pr-3">{r.es_recurrente ? <Badge variant="secondary">Sí</Badge> : "—"}</td>
                        <td className="py-2 pr-3 text-muted-foreground truncate max-w-xs">{r.notas ?? ""}</td>
                        <td className="py-2 pr-3 text-right space-x-1">
                          <Button variant="ghost" size="sm" onClick={() => setEditing(r)}><Pencil className="h-4 w-4" /></Button>
                          <Button variant="ghost" size="sm" onClick={() => { if (confirm("¿Eliminar este gasto?")) del.mutate(r.id); }}>
                            <Trash2 className="h-4 w-4 text-destructive" />
                          </Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>
          </>
        ) : (
          <VistaAnual onPickMonth={(y, m) => { setAnchor(new Date(y, m, 1)); setModo("mes"); }} />
        )}
      </div>


      {editing && <EditDialog row={editing} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); qc.invalidateQueries({ queryKey: ["gastos-op"] }); }} />}
      {copyOpen && <CopyDialog items={faltantes} onClose={() => setCopyOpen(false)} onConfirm={(ids) => copiarRecurrentes.mutate(ids)} pending={copiarRecurrentes.isPending} />}
    </>
  );
}

function EditDialog({ row, onClose, onSaved }: { row: Row; onClose: () => void; onSaved: () => void }) {
  const [form, setForm] = useState({ ...row });
  const [crearCxp, setCrearCxp] = useState(false);
  const [cxpVence, setCxpVence] = useState<string>("");
  const [file, setFile] = useState<File | null>(null);
  const save = useMutation({
    mutationFn: async () => {
      if (!form.concepto.trim()) throw new Error("Concepto requerido");
      if (!form.fecha) throw new Error("Fecha requerida");
      if (!(Number(form.monto) >= 0)) throw new Error("Monto inválido");
      const rnc = (form.rnc_cedula_proveedor ?? "").trim();
      const ncf = (form.ncf_proveedor ?? "").trim();
      const ncfMod = (form.ncf_modificado ?? "").trim();
      if (rnc && !RNC_RE.test(rnc)) throw new Error("RNC/Cédula debe tener 9 u 11 dígitos numéricos");
      if (ncf && !NCF_RE.test(ncf)) throw new Error("NCF debe tener 11 o 13 caracteres alfanuméricos");
      if (ncfMod && !NCF_RE.test(ncfMod)) throw new Error("NCF modificado debe tener 11 o 13 caracteres alfanuméricos");
      const { data: u } = await supabase.auth.getUser();
      const montoFact = Number(form.monto_facturado_servicios ?? 0) + Number(form.monto_facturado_bienes ?? 0) + Number(form.itbis_facturado ?? 0);
      const payload = {
        concepto: form.concepto.trim(),
        categoria: form.categoria,
        monto: Number(form.monto),
        moneda: form.moneda,
        fecha: form.fecha,
        es_recurrente: form.es_recurrente,
        comprobante_url: form.comprobante_url,
        notas: form.notas,
        rnc_cedula_proveedor: rnc || null,
        tipo_id_proveedor: form.tipo_id_proveedor || null,
        ncf_proveedor: ncf || null,
        tipo_ncf_proveedor: (form.tipo_ncf_proveedor ?? "").trim() || null,
        ncf_modificado: ncfMod || null,
        monto_facturado: montoFact,
        monto_facturado_servicios: Number(form.monto_facturado_servicios ?? 0),
        monto_facturado_bienes: Number(form.monto_facturado_bienes ?? 0),
        itbis_facturado: Number(form.itbis_facturado ?? 0),
        itbis_retenido: Number(form.itbis_retenido ?? 0),
        isr_retenido: Number(form.isr_retenido ?? 0),
        forma_pago: form.forma_pago || null,
        tipo_bienes_servicios: form.tipo_bienes_servicios ?? null,
        tipo_retencion_isr: form.tipo_retencion_isr ?? null,
        itbis_proporcionalidad_349: Number(form.itbis_proporcionalidad_349 ?? 0),
        itbis_llevado_costo: Number(form.itbis_llevado_costo ?? 0),
        itbis_percibido_compras: Number(form.itbis_percibido_compras ?? 0),
        isr_percibido_compras: Number(form.isr_percibido_compras ?? 0),
        impuesto_selectivo_consumo: Number(form.impuesto_selectivo_consumo ?? 0),
        otros_impuestos_tasas: Number(form.otros_impuestos_tasas ?? 0),
        monto_propina_legal: Number(form.monto_propina_legal ?? 0),
      };
      let gastoId = row.id;
      if (row.id) {
        const { error } = await supabase.from("gastos_operativos").update(payload).eq("id", row.id);
        if (error) throw error;
      } else {
        const { data: ins, error } = await supabase.from("gastos_operativos").insert({ ...payload, created_by: u.user?.id }).select("id").single();
        if (error) throw error;
        gastoId = ins.id;
      }

      if (file) {
        const safeName = nombreArchivoStorage(file.name).replace(/[^\w.\-]+/g, "_");
        const path = `gastos-operativos/${gastoId}/${safeName}`;
        const { error: upErr } = await supabase.storage.from("documentos").upload(path, file, { upsert: true });
        if (upErr) throw new Error(`Gasto guardado, pero falló la subida del comprobante: ${upErr.message}`);
        const { error: updErr } = await supabase.from("gastos_operativos").update({ comprobante_url: path }).eq("id", gastoId);
        if (updErr) throw updErr;
        form.comprobante_url = path;
      }


      let cxpCreada = false;
      if (crearCxp) {
        const proveedorNombre =
          ((form as any).proveedor as string | undefined)?.trim() ||
          (form.rnc_cedula_proveedor ?? "").trim() ||
          form.concepto.trim();
        const { error: cxpErr } = await supabase.from("cuentas_por_pagar").insert({
          gasto_operativo_id: gastoId,
          proveedor_nombre: proveedorNombre,
          proveedor_rnc: rnc || null,
          monto_total: montoFact > 0 ? montoFact : Number(form.monto),
          moneda: "DOP",
          fecha_factura: form.fecha,
          fecha_vencimiento: cxpVence || null,
          estado: "pendiente",
          notas: "Generado automáticamente desde gasto",
          created_by: u.user?.id,
        });
        if (cxpErr) throw new Error(`Gasto guardado, pero falló la cuenta por pagar: ${cxpErr.message}`);
        cxpCreada = true;
      }
      return { cxpCreada };
    },
    onSuccess: (r) => {
      toast.success(r?.cxpCreada ? "Guardado y cuenta por pagar creada" : "Guardado");
      onSaved();
    },
    onError: (e: any) => toast.error(e.message),
  });

  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent fijo className="max-w-lg">
        <DialogHeader><DialogTitle>{row.id ? "Editar gasto operativo" : "Nuevo gasto operativo"}</DialogTitle></DialogHeader>
        <DialogBody className="space-y-3">
          <div>
            <Label>Concepto</Label>
            <Input list="conceptos-op" value={form.concepto} onChange={(e) => setForm({ ...form, concepto: e.target.value })} placeholder="Ej: Nómina, Alquiler…" />
            <datalist id="conceptos-op">{CONCEPTOS.map(c => <option key={c} value={c} />)}</datalist>
          </div>
          <div>
            <Label>Categoría</Label>
            <Select value={form.categoria} onValueChange={(v) => setForm({ ...form, categoria: v as Categoria })}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                {CATEGORIA_ORDEN.map((c) => (
                  <SelectItem key={c} value={c}>{CATEGORIA_LABEL[c]}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label>Monto</Label>
              <Input type="number" step="0.01" value={form.monto} onChange={(e) => setForm({ ...form, monto: Number(e.target.value) })} />
            </div>
            <div>
              <Label>Moneda</Label>
              <Select value={form.moneda} onValueChange={(v) => setForm({ ...form, moneda: v as Moneda })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="DOP">DOP</SelectItem>
                  <SelectItem value="USD">USD</SelectItem>
                  <SelectItem value="EUR">EUR</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <div>
            <Label>Fecha</Label>
            <Input type="date" value={form.fecha} onChange={(e) => setForm({ ...form, fecha: e.target.value })} />
          </div>
          <label className="flex items-center gap-2">
            <Checkbox checked={form.es_recurrente} onCheckedChange={(v) => setForm({ ...form, es_recurrente: !!v })} />
            <span className="text-sm">Es recurrente (se repite cada mes)</span>
          </label>
          <div>
            <Label>Notas</Label>
            <Textarea value={form.notas ?? ""} onChange={(e) => setForm({ ...form, notas: e.target.value })} rows={2} />
          </div>

          <fieldset className="border rounded-md p-3 space-y-3">
            <div className="flex items-center justify-between gap-2 flex-wrap px-1">
              <legend className="text-sm font-semibold">Datos fiscales del proveedor</legend>
              <EscanearFacturaButton onExtracted={(d) => setForm((prev) => prev ? ({
                ...prev,
                concepto: prev.concepto || d.concepto || "",
                fecha: d.fecha || prev.fecha,
                rnc_cedula_proveedor: d.rnc_cedula_proveedor ?? prev.rnc_cedula_proveedor,
                tipo_id_proveedor: (d.tipo_id_proveedor ?? prev.tipo_id_proveedor) as any,
                ncf_proveedor: d.ncf_proveedor ?? prev.ncf_proveedor,
                ncf_modificado: d.ncf_modificado ?? prev.ncf_modificado,
                monto_facturado_servicios: d.monto_facturado_servicios ?? prev.monto_facturado_servicios,
                monto_facturado_bienes: d.monto_facturado_bienes ?? prev.monto_facturado_bienes,
                itbis_facturado: d.itbis_facturado ?? prev.itbis_facturado,
                notas: prev.notas || (d.proveedor_nombre ? `Proveedor: ${d.proveedor_nombre}` : prev.notas),
              }) : prev)} />
            </div>
            <p className="text-xs text-muted-foreground -mt-1">Opcional. Requerido solo si el gasto tiene comprobante fiscal formal (para reporte 606 DGII).</p>
            <div className="rounded border bg-background/60 p-3 space-y-2">
              <Label className="text-sm">Comprobante (PDF o imagen)</Label>
              <div className="flex items-center gap-2 flex-wrap">
                <Input
                  type="file"
                  accept="application/pdf,image/*"
                  onChange={(e) => setFile(e.target.files?.[0] ?? null)}
                  className="max-w-xs"
                />
                {file && (
                  <span className="text-xs text-muted-foreground truncate max-w-[200px]">{file.name}</span>
                )}
                {form.comprobante_url && !file && (
                  <>
                    <DocumentoPreviewButton path={form.comprobante_url} variant="outline" size="sm" label="Ver actual" />
                    <Button variant="ghost" size="sm" onClick={() => setForm({ ...form, comprobante_url: null })}>Quitar</Button>
                  </>
                )}
              </div>
              {form.comprobante_url && file && (
                <p className="text-xs text-muted-foreground">Se reemplazará el comprobante actual al guardar.</p>
              )}
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>Tipo de ID</Label>
                <Select value={form.tipo_id_proveedor ?? ""} onValueChange={(v) => setForm({ ...form, tipo_id_proveedor: (v || null) as TipoId | null })}>
                  <SelectTrigger><SelectValue placeholder="—" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="RNC">RNC</SelectItem>
                    <SelectItem value="CEDULA">Cédula</SelectItem>
                    <SelectItem value="PASAPORTE">Pasaporte</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>RNC / Cédula</Label>
                <Input value={form.rnc_cedula_proveedor ?? ""} onChange={(e) => setForm({ ...form, rnc_cedula_proveedor: e.target.value })} placeholder="9 u 11 dígitos" />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>NCF</Label>
                <Input value={form.ncf_proveedor ?? ""} onChange={(e) => setForm({ ...form, ncf_proveedor: e.target.value })} placeholder="11 o 13 caracteres" />
              </div>
              <div>
                <Label>Tipo NCF</Label>
                <Input value={form.tipo_ncf_proveedor ?? ""} onChange={(e) => setForm({ ...form, tipo_ncf_proveedor: e.target.value })} placeholder="Ej: 01, 02, 11…" />
              </div>
            </div>
            <div>
              <Label>NCF modificado (si aplica)</Label>
              <Input value={form.ncf_modificado ?? ""} onChange={(e) => setForm({ ...form, ncf_modificado: e.target.value })} placeholder="NCF original al que reemplaza (nota de crédito/débito)" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>Tipo bienes / servicios (606)</Label>
                <Select value={form.tipo_bienes_servicios ? String(form.tipo_bienes_servicios) : ""} onValueChange={(v) => setForm({ ...form, tipo_bienes_servicios: v ? Number(v) : null })}>
                  <SelectTrigger><SelectValue placeholder="—" /></SelectTrigger>
                  <SelectContent>
                    {TIPOS_BIENES_SERVICIOS.map(o => <SelectItem key={o.v} value={String(o.v)}>{o.l}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>Tipo retención ISR</Label>
                <Select value={form.tipo_retencion_isr ? String(form.tipo_retencion_isr) : ""} onValueChange={(v) => setForm({ ...form, tipo_retencion_isr: v ? Number(v) : null })}>
                  <SelectTrigger><SelectValue placeholder="—" /></SelectTrigger>
                  <SelectContent>
                    {TIPOS_RETENCION_ISR.map(o => <SelectItem key={o.v} value={String(o.v)}>{o.l}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>Monto facturado servicios</Label>
                <Input type="number" step="0.01" value={form.monto_facturado_servicios ?? 0} onChange={(e) => setForm({ ...form, monto_facturado_servicios: Number(e.target.value) })} />
              </div>
              <div>
                <Label>Monto facturado bienes</Label>
                <Input type="number" step="0.01" value={form.monto_facturado_bienes ?? 0} onChange={(e) => setForm({ ...form, monto_facturado_bienes: Number(e.target.value) })} />
              </div>
              <div>
                <Label>ITBIS facturado</Label>
                <Input type="number" step="0.01" value={form.itbis_facturado ?? 0} onChange={(e) => setForm({ ...form, itbis_facturado: Number(e.target.value) })} />
              </div>
              <div>
                <Label>ITBIS retenido</Label>
                <Input type="number" step="0.01" value={form.itbis_retenido ?? 0} onChange={(e) => setForm({ ...form, itbis_retenido: Number(e.target.value) })} />
              </div>
              <div>
                <Label>ISR retenido</Label>
                <Input type="number" step="0.01" value={form.isr_retenido ?? 0} onChange={(e) => setForm({ ...form, isr_retenido: Number(e.target.value) })} />
              </div>
            </div>
            <div className="text-xs text-muted-foreground">
              Monto facturado total (con ITBIS): <b>{(Number(form.monto_facturado_servicios ?? 0) + Number(form.monto_facturado_bienes ?? 0) + Number(form.itbis_facturado ?? 0)).toFixed(2)}</b>
            </div>
            <div>
              <Label>Forma de pago</Label>
              <Select value={form.forma_pago ?? ""} onValueChange={(v) => setForm({ ...form, forma_pago: (v || null) as FormaPago | null })}>
                <SelectTrigger><SelectValue placeholder="—" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="efectivo">Efectivo</SelectItem>
                  <SelectItem value="cheque_transferencia">Cheque / Transferencia</SelectItem>
                  <SelectItem value="tarjeta">Tarjeta</SelectItem>
                  <SelectItem value="credito">Crédito</SelectItem>
                  <SelectItem value="permuta">Permuta</SelectItem>
                  <SelectItem value="nota_credito">Nota de crédito</SelectItem>
                  <SelectItem value="mixto">Mixto</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="rounded border bg-background/60 p-3 space-y-2">
              <label className="flex items-start gap-2 text-sm">
                <Checkbox checked={crearCxp} onCheckedChange={(v) => setCrearCxp(!!v)} />
                <span>También crear cuenta por pagar vinculada a este proveedor</span>
              </label>
              {crearCxp && (
                <div className="grid gap-1.5">
                  <Label className="text-xs">Fecha de vencimiento del pago (opcional)</Label>
                  <Input type="date" value={cxpVence} onChange={(e) => setCxpVence(e.target.value)} />
                </div>
              )}
            </div>
            <details className="rounded border bg-background/60">
              <summary className="cursor-pointer text-xs font-medium px-3 py-2 select-none">Detalles fiscales avanzados (opcional)</summary>
              <div className="p-3 space-y-2 border-t">
                <div className="grid grid-cols-2 gap-3">
                  <div><Label className="text-xs">ITBIS sujeto proporcionalidad (Art. 349)</Label><Input type="number" step="0.01" value={form.itbis_proporcionalidad_349 ?? 0} onChange={(e) => setForm({ ...form, itbis_proporcionalidad_349: Number(e.target.value) })} /></div>
                  <div><Label className="text-xs">ITBIS llevado al costo</Label><Input type="number" step="0.01" value={form.itbis_llevado_costo ?? 0} onChange={(e) => setForm({ ...form, itbis_llevado_costo: Number(e.target.value) })} /></div>
                  <div><Label className="text-xs">ITBIS percibido en compras</Label><Input type="number" step="0.01" value={form.itbis_percibido_compras ?? 0} onChange={(e) => setForm({ ...form, itbis_percibido_compras: Number(e.target.value) })} /></div>
                  <div><Label className="text-xs">ISR percibido en compras</Label><Input type="number" step="0.01" value={form.isr_percibido_compras ?? 0} onChange={(e) => setForm({ ...form, isr_percibido_compras: Number(e.target.value) })} /></div>
                  <div><Label className="text-xs">Impuesto Selectivo al Consumo</Label><Input type="number" step="0.01" value={form.impuesto_selectivo_consumo ?? 0} onChange={(e) => setForm({ ...form, impuesto_selectivo_consumo: Number(e.target.value) })} /></div>
                  <div><Label className="text-xs">Otros impuestos / tasas</Label><Input type="number" step="0.01" value={form.otros_impuestos_tasas ?? 0} onChange={(e) => setForm({ ...form, otros_impuestos_tasas: Number(e.target.value) })} /></div>
                  <div><Label className="text-xs">Monto propina legal</Label><Input type="number" step="0.01" value={form.monto_propina_legal ?? 0} onChange={(e) => setForm({ ...form, monto_propina_legal: Number(e.target.value) })} /></div>
                </div>
              </div>
            </details>
          </fieldset>
        </DialogBody>
        <DialogFooter>
          <Button variant="ghost" onClick={onClose}>Cancelar</Button>
          <Button onClick={() => save.mutate()} disabled={save.isPending}>Guardar</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function CopyDialog({ items, onClose, onConfirm, pending }: { items: Row[]; onClose: () => void; onConfirm: (ids: string[]) => void; pending: boolean }) {
  const [selected, setSelected] = useState<Set<string>>(new Set(items.map(i => i.id)));
  const toggle = (id: string) => {
    const n = new Set(selected);
    if (n.has(id)) n.delete(id); else n.add(id);
    setSelected(n);
  };
  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Copiar recurrentes del mes anterior</DialogTitle>
          <DialogDescription>Se crearán con la fecha del mes en curso. Marca los que quieres copiar.</DialogDescription>
        </DialogHeader>
        <div className="space-y-2 max-h-80 overflow-auto">
          {items.map(r => (
            <label key={r.id} className="flex items-center gap-2 border rounded p-2">
              <Checkbox checked={selected.has(r.id)} onCheckedChange={() => toggle(r.id)} />
              <div className="flex-1">
                <div className="text-sm font-medium">{r.concepto}</div>
                <div className="text-xs text-muted-foreground">{fmt(Number(r.monto), r.moneda)} · {r.fecha}</div>
              </div>
            </label>
          ))}
        </div>
        <DialogFooter>
          <Button variant="ghost" onClick={onClose}>Cancelar</Button>
          <Button onClick={() => onConfirm(Array.from(selected))} disabled={pending || selected.size === 0}>
            Copiar {selected.size} gasto{selected.size === 1 ? "" : "s"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

const MESES_CORTOS = ["Ene","Feb","Mar","Abr","May","Jun","Jul","Ago","Sep","Oct","Nov","Dic"];

function VistaAnual({ onPickMonth }: { onPickMonth: (year: number, monthIdx: number) => void }) {
  const currentYear = new Date().getFullYear();
  const [year, setYear] = useState<number>(currentYear);

  const { data: years } = useQuery({
    queryKey: ["gastos-op-years"],
    queryFn: async () => {
      const { data, error } = await leerPaginado(() => supabase
        .from("gastos_operativos").select("fecha").is("eliminado_en", null), "gastos operativos");
      if (error) throw error;
      const set = new Set<number>((data ?? []).map((r: any) => Number(String(r.fecha).slice(0, 4))));
      set.add(currentYear);
      return [...set].filter(Boolean).sort((a, b) => b - a);
    },
  });

  const { data, isLoading } = useQuery({
    queryKey: ["gastos-op-anual", year],
    queryFn: async () => {
      const { data, error } = await leerPaginado(() => supabase
        .from("gastos_operativos")
        .select("fecha, monto, moneda, es_recurrente")
        .is("eliminado_en", null)
        .gte("fecha", `${year - 1}-01-01`)
        .lte("fecha", `${year}-12-31`), "gastos operativos");
      if (error) throw error;
      return (data ?? []) as { fecha: string; monto: number; moneda: Moneda; es_recurrente: boolean }[];
    },
  });

  const view = useMemo(() => {
    const rows = data ?? [];
    const meses = MESES_CORTOS.map((m, i) => ({
      idx: i, mes: m, dop: 0, usd: 0, cantidad: 0, recurrentes: 0,
    }));
    let prevDop = 0, prevUsd = 0, curCmpDop = 0, curCmpUsd = 0;
    const lastMonth = year === currentYear ? new Date().getMonth() : 11;

    for (const r of rows) {
      const y = Number(r.fecha.slice(0, 4));
      const m = Number(r.fecha.slice(5, 7)) - 1;
      const monto = Number(r.monto || 0);
      if (y === year) {
        const b = meses[m];
        if (!b) continue;
        if (r.moneda === "USD") b.usd += monto; else b.dop += monto;
        b.cantidad += 1;
        if (r.es_recurrente) b.recurrentes += 1;
        if (m <= lastMonth) { if (r.moneda === "USD") curCmpUsd += monto; else curCmpDop += monto; }
      } else if (y === year - 1 && m <= lastMonth) {
        if (r.moneda === "USD") prevUsd += monto; else prevDop += monto;
      }
    }
    const totDop = meses.reduce((s, m) => s + m.dop, 0);
    const totUsd = meses.reduce((s, m) => s + m.usd, 0);
    const totCant = meses.reduce((s, m) => s + m.cantidad, 0);
    const totRec = meses.reduce((s, m) => s + m.recurrentes, 0);
    const varPct = prevDop > 0 ? ((curCmpDop - prevDop) / prevDop) * 100 : (curCmpDop > 0 ? 100 : 0);
    return { meses, totDop, totUsd, totCant, totRec, prevDop, prevUsd, curCmpDop, curCmpUsd, varPct, lastMonth };
  }, [data, year, currentYear]);

  const parcial = year === currentYear;

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3 flex-wrap">
        <Label className="text-sm">Año</Label>
        <div className="w-32">
          <Select value={String(year)} onValueChange={(v) => setYear(Number(v))}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>
              {(years ?? [currentYear]).map((y) => (
                <SelectItem key={y} value={String(y)}>{y}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>
              Total {year}{parcial ? ` (Ene–${MESES_CORTOS[view.lastMonth]})` : ""} · DOP
            </CardDescription>
            <CardTitle>{fmt(view.curCmpDop, "DOP")}</CardTitle>
          </CardHeader>
          <CardContent className="pt-0 text-xs text-muted-foreground">
            USD del mismo período: {fmt(view.curCmpUsd, "USD")}
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>
              Total {year - 1}{parcial ? ` (Ene–${MESES_CORTOS[view.lastMonth]})` : ""} · DOP
            </CardDescription>
            <CardTitle>{fmt(view.prevDop, "DOP")}</CardTitle>
          </CardHeader>
          <CardContent className="pt-0 text-xs">
            <span className={view.varPct <= 0 ? "text-emerald-600" : "text-red-600"}>
              {view.varPct <= 0 ? "▼" : "▲"} {Math.abs(view.varPct).toFixed(1)}% vs {year - 1}
            </span>
            <span className="text-muted-foreground"> · USD {fmt(view.prevUsd, "USD")}</span>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Gastos por mes · {year}</CardTitle>
          <CardDescription>Clic en una barra para ver el detalle del mes</CardDescription>
        </CardHeader>
        <CardContent>
          {isLoading ? <div className="text-sm text-muted-foreground">Cargando…</div> : (
            <div className="h-72">
              <ResponsiveContainer>
                <BarChart data={view.meses} onClick={(e: any) => {
                  const i = e?.activeTooltipIndex;
                  if (typeof i === "number") onPickMonth(year, i);
                }}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="mes" />
                  <YAxis tickFormatter={(v) => `${(Number(v) / 1000).toFixed(0)}k`} />
                  <Tooltip formatter={(v: any, n: any) => fmt(Number(v), n === "USD" ? "USD" : "DOP")} />
                  <Legend />
                  <Bar dataKey="dop" name="DOP" fill="hsl(var(--primary))" className="cursor-pointer" />
                  <Bar dataKey="usd" name="USD" fill="hsl(var(--destructive))" className="cursor-pointer" />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle className="text-base">Resumen mensual {year}</CardTitle></CardHeader>
        <CardContent>
          <div className="overflow-auto max-h-[70vh]">
            <table className="w-full text-sm">
              <thead className="sticky-table-header text-left border-b text-muted-foreground">
                <tr>
                  <th className="py-2 pr-3">Mes</th>
                  <th className="py-2 pr-3 text-right">Total DOP</th>
                  <th className="py-2 pr-3 text-right">Total USD</th>
                  <th className="py-2 pr-3 text-right">Gastos</th>
                  <th className="py-2 pr-3 text-right">Recurrentes</th>
                </tr>
              </thead>
              <tbody>
                {view.meses.map((m) => (
                  <tr
                    key={m.idx}
                    className="border-b hover:bg-muted/40 cursor-pointer"
                    onClick={() => onPickMonth(year, m.idx)}
                  >
                    <td className="py-2 pr-3 font-medium">{m.mes}</td>
                    <td className="py-2 pr-3 text-right">{fmt(m.dop, "DOP")}</td>
                    <td className="py-2 pr-3 text-right">{fmt(m.usd, "USD")}</td>
                    <td className="py-2 pr-3 text-right">{m.cantidad}</td>
                    <td className="py-2 pr-3 text-right">{m.recurrentes}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="font-semibold">
                  <td className="py-2 pr-3">TOTAL ANUAL</td>
                  <td className="py-2 pr-3 text-right">{fmt(view.totDop, "DOP")}</td>
                  <td className="py-2 pr-3 text-right">{fmt(view.totUsd, "USD")}</td>
                  <td className="py-2 pr-3 text-right">{view.totCant}</td>
                  <td className="py-2 pr-3 text-right">{view.totRec}</td>
                </tr>
              </tfoot>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
