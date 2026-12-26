import { leerTodasLasFilas, leerPaginado } from "@/lib/lectura-completa";
import { useMyRoles } from "@/lib/auth-hooks";
import { puedeVerRentabilidad } from "@/lib/rentabilidad-transporte";
import { CATEGORIA_PAGO_TRANSPORTES, coincidenciasPagoTransporte } from "@/lib/costo-transporte-duplicado";
import { facturasQueCubrenTransportes } from "@/lib/ingreso-sin-asignar";
import { usuarioRuta } from "@/lib/sesion-verificacion";
import { MarcoEncabezado } from "@/components/marco-comun";
import { createFileRoute, redirect } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  BarChart, Bar, LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer,
  CartesianGrid, Legend,
} from "recharts";
import { ChevronLeft, ChevronRight, Info } from "lucide-react";

export const Route = createFileRoute("/_authenticated/admin/dashboard-financiero")({
  head: () => ({ meta: [
    { title: "Dashboard Financiero | ADECOMEX Flow" },
    { name: "description", content: "Dashboard Financiero: consulta y gestión en ADECOMEX Flow." },
    { property: "og:title", content: "Dashboard Financiero | ADECOMEX Flow" },
    { property: "og:description", content: "Dashboard Financiero: consulta y gestión en ADECOMEX Flow." },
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
  component: DashboardFinanciero,
  errorComponent: ({ error }) => <div className="p-6 text-destructive">{(error as Error)?.message}</div>,
});

const fmtRD = (n: number) => `RD$ ${(n || 0).toLocaleString("es-DO", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const fmtPct = (n: number) => `${n.toFixed(1)}%`;
const monthLabel = (d: Date) => d.toLocaleDateString("es-DO", { month: "short", year: "2-digit" });
const ymKey = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
const parseDate = (s: string | null | undefined): Date | null => {
  if (!s) return null;
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s);
  const d = m ? new Date(+m[1], +m[2] - 1, +m[3]) : new Date(s);
  return isNaN(d.getTime()) ? null : d;
};

function DashboardFinanciero() {
  const [anchor, setAnchor] = useState<Date>(() => new Date());

  // Ventana 12 meses (mes anchor y 11 anteriores)
  const from = new Date(anchor.getFullYear(), anchor.getMonth() - 11, 1);
  const to = new Date(anchor.getFullYear(), anchor.getMonth() + 1, 0, 23, 59, 59, 999);
  const fromStr = from.toISOString().slice(0, 10);
  const toStr = to.toISOString().slice(0, 10);
  // Los gastos se leen con dos meses de holgura para que un pago y sus viajes de meses vecinos se reconozcan juntos.
  // Los ingresos se leen con un mes de holgura para reconocer la factura de un viaje del mes vecino.
  const ingFromStr = new Date(from.getFullYear(), from.getMonth() - 1, 1).toISOString().slice(0, 10);
  const ingToStr = new Date(to.getFullYear(), to.getMonth() + 2, 0).toISOString().slice(0, 10);
  const opexFromStr = new Date(from.getFullYear(), from.getMonth() - 2, 1).toISOString().slice(0, 10);
  const opexToStr = new Date(to.getFullYear(), to.getMonth() + 3, 0).toISOString().slice(0, 10);

  const { data, isLoading } = useQuery({
    queryKey: ["dash-financiero", ymKey(anchor)],
    queryFn: async () => {
      const [facRes, gasRes, trRes, opRes] = await Promise.all([
        // Cada factura cuenta una sola vez (en su Transporte si está vinculada) y sin ITBIS: lo decide la vista.
        leerTodasLasFilas((a, b) => supabase.from("v_dashboard_financiero_ingresos")
          .select("id, origen, fecha, monto, cliente_id, numero, viajes, precio, a_mano")
          .gte("fecha", ingFromStr).lte("fecha", ingToStr).order("origen").order("id").range(a, b), "ingresos del período").then((data) => ({ data })),
        leerTodasLasFilas((a, b) => supabase.from("gastos")
          .select("monto, fecha, es_reembolso")
          .is("deleted_at", null)
          .gte("fecha", fromStr).lte("fecha", toStr).order("id").range(a, b), "gastos del período").then((data) => ({ data })),
        leerTodasLasFilas((a, b) => supabase.from("transportes")
          .select("id, numero_viaje, costo_viaje, factura_costo_numero, factura_fecha, fecha_salida, eta")
          .is("eliminado_en", null).order("id").range(a, b), "transportes").then((data) => ({ data })),
        leerTodasLasFilas((a, b) => supabase.from("gastos_operativos")
          .select("id, monto, moneda, fecha, concepto, categoria, ncf_proveedor")
          .is("eliminado_en", null)
          .gte("fecha", opexFromStr).lte("fecha", opexToStr).order("id").range(a, b), "gastos operativos del período").then((data) => ({ data })),
      ]);
      return {
        facturas: facRes.data ?? [],
        gastos: gasRes.data ?? [],
        transportes: trRes.data ?? [],
        opex: opRes.data ?? [],
      };
    },
  });

  const view = useMemo(() => {
    // Buckets por mes (12 meses)
    const months: { key: string; label: string; date: Date }[] = [];
    for (let i = 0; i < 12; i++) {
      const d = new Date(anchor.getFullYear(), anchor.getMonth() - 11 + i, 1);
      months.push({ key: ymKey(d), label: monthLabel(d), date: d });
    }
    const zero = () => Object.fromEntries(months.map(m => [m.key, 0])) as Record<string, number>;

    const ingresosExp = zero();
    const ingresosTr = zero();
    const costosExp = zero();
    const costosTr = zero();
    const opex = zero();

    const ingresosSinAsignar = zero();
    const notasCredito = zero();
    // Factura sin vínculo que coincide con el ingreso a mano de un Transporte: se cuenta solo la factura.
    const filasIngreso = data?.facturas ?? [];
    const { propuestas, cubierto } = facturasQueCubrenTransportes(
      filasIngreso.filter((f) => f.origen === "sin_asignar" && f.id && f.fecha)
        .map((f) => ({ id: f.id ?? "", numero: f.numero ?? "", clienteId: f.cliente_id, fecha: f.fecha ?? "", monto: Number(f.monto || 0) })),
      filasIngreso.filter((f) => f.origen === "transporte" && f.a_mano && f.id && f.fecha)
        .map((f) => ({ id: f.id ?? "", numero: f.numero ?? "", clienteId: f.cliente_id, fecha: f.fecha ?? "", ingreso: Number(f.monto || 0), viajes: Number(f.viajes || 1), precio: Number(f.precio || 0) })),
    );
    const cubiertoMes = zero();
    for (const f of filasIngreso) {
      const d = parseDate(f.fecha);
      if (!d) continue;
      const k = ymKey(d);
      const destino = f.origen === "transporte" ? ingresosTr : f.origen === "sin_asignar" ? ingresosSinAsignar : f.origen === "nota_credito" ? notasCredito : ingresosExp;
      const yaEnFactura = f.origen === "transporte" ? (cubierto.get(f.id ?? "") ?? 0) : 0;
      if (k in destino) destino[k] = (destino[k] ?? 0) + Number(f.monto || 0) - yaEnFactura;
      if (k in cubiertoMes) cubiertoMes[k] = (cubiertoMes[k] ?? 0) + yaEnFactura;
    }
    for (const g of data?.gastos ?? []) {
      if ((g as any).es_reembolso) continue; // reembolsables no son costo del negocio
      const d = parseDate((g as any).fecha);
      if (!d) continue;
      const k = ymKey(d);
      if (k in costosExp) costosExp[k] += Number((g as any).monto || 0);
    }
    for (const t of data?.transportes ?? []) {
      // Costo: usa costo_viaje COMPLETO (NO descuenta CxC)
      const dCosto = parseDate((t as any).fecha_salida) ?? parseDate((t as any).eta) ?? parseDate((t as any).factura_fecha);
      if (dCosto) {
        const k = ymKey(dCosto);
        if (k in costosTr) costosTr[k] += Number((t as any).costo_viaje || 0);
      }
    }
    // Pagos de transporte cuyo NCF e importe coinciden con el costo de Transportes: ya están en Costos directos.
    const pagosTr = (data?.opex ?? []).filter((o) => o.categoria === CATEGORIA_PAGO_TRANSPORTES);
    const { coincidencias, sinCoincidencia } = coincidenciasPagoTransporte(
      pagosTr.map((o) => ({ id: o.id, monto: Number(o.monto || 0), ncf: o.ncf_proveedor })),
      (data?.transportes ?? []).map((t) => ({ id: t.id, numero: t.numero_viaje ?? "", costo: Number(t.costo_viaje || 0), ncf: t.factura_costo_numero })),
    );
    const yaContado = zero();
    const sinCoincidenciaIds = new Set(sinCoincidencia.map((x) => x.gastoId));
    for (const o of data?.opex ?? []) {
      const d = parseDate((o as any).fecha);
      if (!d) continue;
      const k = ymKey(d);
      if (coincidencias.has(o.id)) { if (k in yaContado) yaContado[k] = (yaContado[k] ?? 0) + Number(o.monto || 0); continue; }
      // Convertimos monotonía: por simplicidad, todo se agrega en su valor bruto (misma convención que otros dashboards)
      if (k in opex) opex[k] += Number((o as any).monto || 0);
    }

    const serie = months.map(m => {
      const ing = ingresosExp[m.key] + ingresosTr[m.key] + (ingresosSinAsignar[m.key] ?? 0) + (notasCredito[m.key] ?? 0);
      const costoDir = costosExp[m.key] + costosTr[m.key];
      const opx = opex[m.key];
      const utilBruta = ing - costoDir;
      const utilNeta = utilBruta - opx;
      const margen = ing > 0 ? (utilNeta / ing) * 100 : 0;
      return {
        key: m.key, label: m.label,
        ingresos: ing, costosDir: costoDir, opex: opx, utilBruta, utilNeta, margen,
        ingresosExp: ingresosExp[m.key], ingresosTr: ingresosTr[m.key],
        ingresosSinAsignar: ingresosSinAsignar[m.key] ?? 0, notasCredito: notasCredito[m.key] ?? 0, cubierto: cubiertoMes[m.key] ?? 0,
        costosExp: costosExp[m.key], costosTr: costosTr[m.key],
        yaContado: yaContado[m.key] ?? 0,
      };
    });

    const curKey = ymKey(anchor);
    const cur = serie.find(s => s.key === curKey) ?? serie[serie.length - 1];
    const prev = serie[serie.indexOf(cur) - 1];

    // Ranking Opex mes actual por concepto
    const opexByConcepto = new Map<string, number>();
    for (const o of data?.opex ?? []) {
      const d = parseDate((o as any).fecha);
      if (!d || ymKey(d) !== curKey || coincidencias.has(o.id)) continue;
      const c = (o as any).concepto || "—";
      opexByConcepto.set(c, (opexByConcepto.get(c) ?? 0) + Number((o as any).monto || 0));
    }
    const opexRanking = Array.from(opexByConcepto.entries())
      .map(([concepto, monto]) => ({ concepto, monto }))
      .sort((a, b) => b.monto - a.monto)
      .slice(0, 8);

    const pagosSinCoincidencia = pagosTr.filter((o) => {
      const d = parseDate(o.fecha);
      return !!d && ymKey(d) === curKey && sinCoincidenciaIds.has(o.id);
    });
    const sinCoincidenciaMes = {
      cantidad: pagosSinCoincidencia.length,
      monto: pagosSinCoincidencia.reduce((s, o) => s + Number(o.monto || 0), 0),
    };

    // Vinculaciones propuestas cuyo Transporte cae en el mes mostrado (solo propuesta: nada se vincula).
    const propuestasMes = propuestas.filter((p) => { const d = parseDate(p.fechaTransporte); return !!d && ymKey(d) === curKey; });

    return { serie, cur, prev, opexRanking, sinCoincidenciaMes, propuestasMes };
  }, [data, anchor]);

  const delta = (curV: number, prevV: number) => {
    if (!prevV) return null;
    return ((curV - prevV) / Math.abs(prevV)) * 100;
  };

  return (
    <>
      <div className="p-6 space-y-6 max-w-7xl mx-auto">
        <MarcoEncabezado className="flex items-center justify-between flex-wrap gap-3">
          <div>
            <h1 className="text-2xl font-bold">Dashboard Financiero General</h1>
            <p className="text-sm text-muted-foreground">
              Rentabilidad NETA consolidada: Expedientes + Transporte − Gastos Operativos.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={() => setAnchor(new Date(anchor.getFullYear(), anchor.getMonth() - 1, 1))}>
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <div className="font-medium w-40 text-center capitalize">
              {anchor.toLocaleDateString("es-DO", { month: "long", year: "numeric" })}
            </div>
            <Button variant="outline" size="sm" onClick={() => setAnchor(new Date(anchor.getFullYear(), anchor.getMonth() + 1, 1))}>
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        </MarcoEncabezado>

        <Card className="border-blue-500/30 bg-blue-500/5">
          <CardContent className="p-4 text-sm text-muted-foreground flex gap-2">
            <Info className="h-4 w-4 mt-0.5 text-blue-600 shrink-0" />
            <span>
              <strong className="text-foreground">Regla clave:</strong> los "Costos de Transporte" usan el
              <strong> Costo del Viaje completo</strong> (no el Neto a Pagar). El
              <em> Descuento por CxC</em> es una compensación de cobranza y no reduce el costo real.
            </span>
          </CardContent>
        </Card>

        {/* KPIs mes actual */}
        <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
          <KpiCard title="Ingresos totales" value={fmtRD(view.cur?.ingresos ?? 0)} delta={delta(view.cur?.ingresos ?? 0, view.prev?.ingresos ?? 0)} />
          <KpiCard title="Costos directos" value={fmtRD(view.cur?.costosDir ?? 0)} delta={delta(view.cur?.costosDir ?? 0, view.prev?.costosDir ?? 0)} invert />
          <KpiCard title="Gastos operativos" value={fmtRD(view.cur?.opex ?? 0)} delta={delta(view.cur?.opex ?? 0, view.prev?.opex ?? 0)} invert />
          <KpiCard title="Utilidad neta" value={fmtRD(view.cur?.utilNeta ?? 0)} delta={delta(view.cur?.utilNeta ?? 0, view.prev?.utilNeta ?? 0)} />
          <KpiCard title="Margen neto" value={fmtPct(view.cur?.margen ?? 0)} delta={delta(view.cur?.margen ?? 0, view.prev?.margen ?? 0)} />
        </div>

        {/* Estado de resultados */}
        <Card>
          <CardHeader><CardTitle>Estado de resultados · {anchor.toLocaleDateString("es-DO", { month: "long", year: "numeric" })}</CardTitle></CardHeader>
          <CardContent>
            <table className="w-full text-sm">
              <tbody>
                <Line2 label="Ingresos Expedientes (facturación)" value={view.cur?.ingresosExp ?? 0} />
                <Line2 label="Ingresos Transporte (facturado)" value={view.cur?.ingresosTr ?? 0} />
                <Line2 label="Ingreso sin asignar (facturas sin Expediente ni Transporte)" value={view.cur?.ingresosSinAsignar ?? 0} />
                {(view.cur?.notasCredito ?? 0) !== 0 && <Line2 label="Notas de crédito (ajuste)" value={view.cur?.notasCredito ?? 0} />}
                <Line2 label="Ingresos totales" value={view.cur?.ingresos ?? 0} bold divider />
                <Line2 label="(−) Costos directos · Expedientes (gastos no reembolsables)" value={-(view.cur?.costosExp ?? 0)} />
                <Line2 label="(−) Costos directos · Transporte (Costo del Viaje completo)" value={-(view.cur?.costosTr ?? 0)} />
                <Line2 label="Utilidad bruta" value={view.cur?.utilBruta ?? 0} bold divider />
                <Line2 label="(−) Gastos operativos del negocio" value={-(view.cur?.opex ?? 0)} />
                <Line2 label="Utilidad NETA real" value={view.cur?.utilNeta ?? 0} bold highlight />
                <tr><td className="pt-2 text-muted-foreground">Margen neto real</td><td className="pt-2 text-right font-semibold">{fmtPct(view.cur?.margen ?? 0)}</td></tr>
              </tbody>
            </table>
            <p className="mt-3 text-xs text-muted-foreground" data-testid="nota-ingresos-una-vez">
              Cada factura se cuenta una sola vez: en su Transporte si está vinculada a uno, y siempre sin ITBIS.
              Las facturas sin Expediente ni Transporte cuentan por su fecha de emisión como «Ingreso sin asignar»; las notas de crédito restan como ajuste.
            </p>
            {view.propuestasMes.length > 0 && (
              <details className="mt-1 text-xs text-muted-foreground" data-testid="nota-ingreso-sin-asignar">
                <summary className="cursor-pointer">
                  {view.propuestasMes.length} factura(s) sin asignar coinciden con el ingreso a mano de un Transporte de este mes
                  (mismo cliente, importe y fecha cercanos): se cuenta solo la factura y no se suman {fmtRD(view.cur?.cubierto ?? 0)} del
                  ingreso a mano. Vinculación propuesta, sin ejecutar.
                </summary>
                <table className="mt-2 w-full tabular-nums">
                  <thead>
                    <tr className="text-left"><th className="py-1 font-medium">Transporte</th><th className="py-1 font-medium">Factura</th><th className="py-1 text-right font-medium">Importe</th><th className="py-1 text-right font-medium">Diferencia</th></tr>
                  </thead>
                  <tbody>
                    {view.propuestasMes.map((p) => (
                      <tr key={p.facturaId} className="border-t">
                        <td className="py-1">{p.transporte}</td><td className="py-1">{p.factura}</td>
                        <td className="py-1 text-right">{fmtRD(p.importeFactura)}</td><td className="py-1 text-right">{fmtRD(p.diferencia)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </details>
            )}
            <p className="mt-1 text-xs text-muted-foreground" data-testid="nota-costo-transporte-una-vez">
              El costo de transporte se cuenta una sola vez: «Gastos operativos» no incluye {fmtRD(view.cur?.yaContado ?? 0)} de
              pagos de transporte cuyo NCF e importe coinciden con «Costos directos · Transporte».
              {view.sinCoincidenciaMes.cantidad > 0 && (
                <> Siguen como gasto {view.sinCoincidenciaMes.cantidad} pago(s) de transporte sin coincidencia por {fmtRD(view.sinCoincidenciaMes.monto)}.</>
              )}
            </p>
          </CardContent>
        </Card>

        {/* Gráficos 12 meses */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <Card>
            <CardHeader><CardTitle>Ingresos vs Costos vs Opex (12 meses)</CardTitle></CardHeader>
            <CardContent style={{ height: 300 }}>
              {isLoading ? "Cargando…" : (
                <ResponsiveContainer>
                  <BarChart data={view.serie}>
                    <CartesianGrid strokeDasharray="3 3" className="opacity-30" />
                    <XAxis dataKey="label" fontSize={11} />
                    <YAxis fontSize={11} tickFormatter={(v) => `${(v / 1000).toFixed(0)}k`} />
                    <Tooltip formatter={(v: any) => fmtRD(Number(v))} />
                    <Legend />
                    <Bar dataKey="ingresos" name="Ingresos" fill="hsl(var(--primary))" />
                    <Bar dataKey="costosDir" name="Costos directos" fill="hsl(var(--destructive))" />
                    <Bar dataKey="opex" name="Gastos operativos" fill="#f59e0b" />
                  </BarChart>
                </ResponsiveContainer>
              )}
            </CardContent>
          </Card>
          <Card>
            <CardHeader><CardTitle>Utilidad neta y margen (12 meses)</CardTitle></CardHeader>
            <CardContent style={{ height: 300 }}>
              {isLoading ? "Cargando…" : (
                <ResponsiveContainer>
                  <LineChart data={view.serie}>
                    <CartesianGrid strokeDasharray="3 3" className="opacity-30" />
                    <XAxis dataKey="label" fontSize={11} />
                    <YAxis yAxisId="left" fontSize={11} tickFormatter={(v) => `${(v / 1000).toFixed(0)}k`} />
                    <YAxis yAxisId="right" orientation="right" fontSize={11} tickFormatter={(v) => `${v.toFixed(0)}%`} />
                    <Tooltip formatter={(v: any, n: any) => n === "Margen %" ? `${Number(v).toFixed(1)}%` : fmtRD(Number(v))} />
                    <Legend />
                    <Line yAxisId="left" type="monotone" dataKey="utilNeta" name="Utilidad neta" stroke="hsl(var(--primary))" strokeWidth={2} />
                    <Line yAxisId="right" type="monotone" dataKey="margen" name="Margen %" stroke="#10b981" strokeWidth={2} />
                  </LineChart>
                </ResponsiveContainer>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Ranking Opex */}
        <Card>
          <CardHeader><CardTitle>Gastos operativos por concepto · mes actual</CardTitle></CardHeader>
          <CardContent>
            {view.opexRanking.length === 0 ? (
              <div className="text-sm text-muted-foreground py-6 text-center">Sin gastos operativos registrados este mes.</div>
            ) : (
              <div className="space-y-2">
                {view.opexRanking.map(r => {
                  const total = view.opexRanking.reduce((s, x) => s + x.monto, 0) || 1;
                  const pct = (r.monto / total) * 100;
                  return (
                    <div key={r.concepto}>
                      <div className="flex justify-between text-sm">
                        <span>{r.concepto}</span>
                        <span className="font-medium">{fmtRD(r.monto)} <span className="text-muted-foreground">({pct.toFixed(0)}%)</span></span>
                      </div>
                      <div className="h-2 bg-muted rounded overflow-hidden">
                        <div className="h-full bg-primary" style={{ width: `${pct}%` }} />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>

        <RentabilidadExpedientesPanel />
      </div>

    </>
  );
}

function KpiCard({ title, value, delta, invert }: { title: string; value: string; delta: number | null; invert?: boolean }) {
  const good = delta == null ? null : invert ? delta < 0 : delta > 0;
  return (
    <Card>
      <CardHeader className="pb-2">
        <CardDescription>{title}</CardDescription>
        <CardTitle className="text-xl">{value}</CardTitle>
      </CardHeader>
      {delta != null && (
        <CardContent className="pt-0">
          <Badge variant={good ? "default" : "secondary"} className={good ? "bg-emerald-600 hover:bg-emerald-600" : "bg-muted text-muted-foreground"}>
            {delta > 0 ? "▲" : delta < 0 ? "▼" : "•"} {Math.abs(delta).toFixed(1)}% vs mes anterior
          </Badge>
        </CardContent>
      )}
    </Card>
  );
}

function Line2({ label, value, bold, divider, highlight }: { label: string; value: number; bold?: boolean; divider?: boolean; highlight?: boolean }) {
  return (
    <tr className={divider ? "border-t" : ""}>
      <td className={`py-1.5 ${bold ? "font-semibold" : ""} ${highlight ? "text-primary" : ""}`}>{label}</td>
      <td className={`py-1.5 text-right tabular-nums ${bold ? "font-semibold" : ""} ${highlight ? "text-primary" : ""}`}>{fmtRD(value)}</td>
    </tr>
  );
}

function RentabilidadExpedientesPanel() {
  const { data: roles } = useMyRoles();
  const allowed = puedeVerRentabilidad(roles ?? []);
  const fmtMargen = (n: number) => `RD$ ${n.toLocaleString("es-DO", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  const { data, isLoading } = useQuery({
    queryKey: ["v-rentabilidad-expediente"],
    enabled: allowed,
    queryFn: async () => {
      // «Facturado» incluye el ingreso vía Transporte, contado una sola vez (misma lectura que la Rentabilidad del Expediente).
      const { data, error } = await leerPaginado(() => supabase
        .from("v_rentabilidad_expediente_transporte" as any)
        .select("expediente_id,numero,estado,total_facturado:ingreso_total,total_costos_reales,total_gastos,margen_real,margen_pct"), "rentabilidad expediente", "expediente_id");
      if (error) throw error;
      return (data ?? []) as any[];
    },
  });
  if (!allowed) return null;
  const rows = data ?? [];
  const negativos = rows.filter((r) => Number(r.total_facturado) > 0 && Number(r.margen_real) < 0);
  const top10 = [...rows]
    .filter((r) => Number(r.total_facturado) > 0)
    .sort((a, b) => Number(b.margen_real) - Number(a.margen_real))
    .slice(0, 10);

  return (
    <>
      {negativos.length > 0 && (
        <Card className="border-destructive/40 bg-destructive/5">
          <CardHeader className="pb-2">
            <CardTitle className="text-destructive text-base">
              ⚠ {negativos.length} expediente{negativos.length === 1 ? "" : "s"} con margen negativo
            </CardTitle>
            <CardDescription>Se está vendiendo por debajo del costo real (costos + gastos superan lo facturado).</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="overflow-auto max-h-[70vh] pb-[var(--tabla-reserva-asistente,4.5rem)]">
              <table className="w-full text-sm">
                <thead className="sticky-table-header text-xs text-muted-foreground border-b">
                  <tr>
                    <th className="text-left py-2">Expediente</th>
                    <th className="text-left">Estado</th>
                    <th className="text-right">Facturado</th>
                    <th className="text-right">Gastos operativos</th>
                    <th className="text-right">Gastos</th>
                    <th className="text-right" title="Margen del servicio (no incluye costo de mercancía reembolsable)">Margen del servicio</th>
                    <th className="text-right">%</th>
                  </tr>
                </thead>
                <tbody>
                  {negativos.map((r) => (
                    <tr key={r.expediente_id} className="border-b last:border-0">
                      <td className="py-1.5"><a href={`/expedientes/${r.expediente_id}`} className="expediente-numero hover:underline">{r.numero ?? r.expediente_id.slice(0, 8)}</a></td>
                      <td className="text-xs text-muted-foreground">{r.estado}</td>
                      <td className="text-right tabular-nums">{fmtMargen(Number(r.total_facturado))}</td>
                      <td className="text-right tabular-nums">{fmtMargen(Number(r.total_costos_reales))}</td>
                      <td className="text-right tabular-nums">{fmtMargen(Number(r.total_gastos))}</td>
                      <td className="text-right tabular-nums font-semibold text-destructive">{fmtMargen(Number(r.margen_real))}</td>
                      <td className="text-right tabular-nums text-destructive">{r.margen_pct == null ? "—" : `${Number(r.margen_pct).toFixed(1)}%`}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Top 10 expedientes por margen del servicio</CardTitle>
          <CardDescription>Expedientes con facturación registrada, ordenados por margen del servicio en RD$ (facturado − gastos operativos − gastos). No incluye costo de mercancía (Servicio Aduanero, Almacenaje, etc.).</CardDescription>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="text-sm text-muted-foreground py-6 text-center">Cargando…</div>
          ) : top10.length === 0 ? (
            <div className="text-sm text-muted-foreground py-6 text-center">Sin expedientes facturados aún.</div>
          ) : (
            <div className="overflow-auto max-h-[70vh] pb-[var(--tabla-reserva-asistente,4.5rem)]">
              <table className="w-full text-sm">
                <thead className="sticky-table-header text-xs text-muted-foreground border-b">
                  <tr>
                    <th className="text-left py-2">#</th>
                    <th className="text-left">Expediente</th>
                    <th className="text-left">Estado</th>
                    <th className="text-right">Facturado</th>
                    <th className="text-right">Gastos operativos</th>
                    <th className="text-right">Gastos</th>
                    <th className="text-right" title="Margen del servicio (no incluye costo de mercancía reembolsable)">Margen del servicio</th>
                    <th className="text-right">%</th>
                  </tr>
                </thead>
                <tbody>
                  {top10.map((r, i) => {
                    const m = Number(r.margen_real);
                    const tone = m < 0 ? "text-destructive" : "text-emerald-600";
                    return (
                      <tr key={r.expediente_id} className="border-b last:border-0 hover:bg-muted/40">
                        <td className="py-1.5 text-muted-foreground">{i + 1}</td>
                        <td><a href={`/expedientes/${r.expediente_id}`} className="expediente-numero hover:underline">{r.numero ?? r.expediente_id.slice(0, 8)}</a></td>
                        <td className="text-xs text-muted-foreground">{r.estado}</td>
                        <td className="text-right tabular-nums">{fmtMargen(Number(r.total_facturado))}</td>
                        <td className="text-right tabular-nums">{fmtMargen(Number(r.total_costos_reales))}</td>
                        <td className="text-right tabular-nums">{fmtMargen(Number(r.total_gastos))}</td>
                        <td className={`text-right tabular-nums font-semibold ${tone}`}>{fmtMargen(m)}</td>
                        <td className={`text-right tabular-nums ${tone}`}>{r.margen_pct == null ? "—" : `${Number(r.margen_pct).toFixed(1)}%`}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </>
  );
}
