import { leerTodasLasFilas } from "@/lib/lectura-completa";
import { MarcoEncabezado } from "@/components/marco-comun";
import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import { FileText, Download, CheckCircle2, AlertTriangle, History, Save } from "lucide-react";
import { toast } from "@/lib/avisos";
import { useMyRoles, useCurrentUser } from "@/lib/auth-hooks";
import { fmtLocalDate } from "@/lib/dates";
import { Navigate } from "@tanstack/react-router";
import { FORMA_PAGO_CODE, EMPRESA_RNC_KEY, montoRequerido, montoOpcional, isPagoExterior } from "@/lib/fiscal-606";
import type * as XLSXNS from "xlsx";

let XLSX!: typeof XLSXNS;
async function loadXLSX() {
  if (!XLSX) XLSX = await import("xlsx");
  return XLSX;
}
import { PanelITBIS } from "@/components/panel-itbis";

const BS_LABEL_EXCEL: Record<number, string> = {
  1: "01-GASTOS DE PERSONAL",
  2: "02-GASTOS POR TRABAJOS, SUMINISTROS Y SERVICIOS",
  3: "03-ARRENDAMIENTOS",
  4: "04-GASTOS DE ACTIVOS FIJO",
  5: "05 -GASTOS DE REPRESENTACIÓN",
  6: "06 -OTRAS DEDUCCIONES ADMITIDAS",
  7: "07 -GASTOS FINANCIEROS",
  8: "08 -GASTOS EXTRAORDINARIOS",
  9: "09 -COMPRAS Y GASTOS QUE FORMARAN PARTE DEL COSTO DE VENTA",
  10: "10 -ADQUISICIONES DE ACTIVOS",
  11: "11- GASTOS DE SEGUROS",
};
const ISR_LABEL_EXCEL: Record<number, string> = {
  1: "01 - ALQUILERES",
  2: "02 - HONORARIOS POR SERVICIOS",
  3: "03 - OTRAS RENTAS",
  4: "04 - OTRAS RENTAS (Rentas Presuntas)",
  5: "05 - INTERESES PAGADOS A PERSONAS JURIDICAS RESIDENTES",
  6: "06 - INTERESES PAGADOS A PERSONAS FISICAS RESIDENTES",
  7: "07 - RETENCION POR PROVEEDORES DEL ESTADO",
  8: "08 - JUEGOS TELEFONICOS",
  9: "09 - RETENCIONES SUBSECTOR GANADERIA DE CARNE BOVINA",
};
const FORMA_PAGO_LABEL_EXCEL: Record<string, string> = {
  efectivo: "01 - EFECTIVO",
  cheque_transferencia: "02 - CHEQUES/TRANSFERENCIAS/DEPÓSITO",
  tarjeta: "03 - TARJETA CRÉDITO/DÉBITO",
  credito: "04 - COMPRA A CREDITO",
  permuta: "05 - PERMUTA",
  nota_credito: "06 - NOTA DE CREDITO",
  mixto: "07 - MIXTO",
};

export const Route = createFileRoute("/_authenticated/admin/reportes-fiscales")({
  head: () => ({ meta: [
    { title: "Reportes Fiscales DGII | ADECOMEX Flow" },
    { name: "description", content: "Reportes Fiscales DGII: consulta y gestión en ADECOMEX Flow." },
    { property: "og:title", content: "Reportes Fiscales DGII | ADECOMEX Flow" },
    { property: "og:description", content: "Reportes Fiscales DGII: consulta y gestión en ADECOMEX Flow." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  component: ReportesFiscalesPage,
});

const MESES = [
  { v: "01", l: "Enero" }, { v: "02", l: "Febrero" }, { v: "03", l: "Marzo" },
  { v: "04", l: "Abril" }, { v: "05", l: "Mayo" }, { v: "06", l: "Junio" },
  { v: "07", l: "Julio" }, { v: "08", l: "Agosto" }, { v: "09", l: "Septiembre" },
  { v: "10", l: "Octubre" }, { v: "11", l: "Noviembre" }, { v: "12", l: "Diciembre" },
];

const TIPOS_ID = [
  { v: "RNC", l: "RNC" }, { v: "CEDULA", l: "Cédula" }, { v: "PASAPORTE", l: "Pasaporte" },
];
const TIPOS_NCF = ["01","02","03","04","11","12","13","14","15","16","17"];

const RNC_RE = /^\d{9}$|^\d{11}$/;
const NCF_RE = /^[A-Za-z0-9]{11}$|^[A-Za-z0-9]{13}$/;

type Origen = "gasto" | "gasto_operativo";
type Row = {
  key: string;
  id: string;
  origen: Origen;
  fecha: string | null;
  proveedor: string | null;
  concepto: string;
  rnc_cedula_proveedor: string | null;
  tipo_id_proveedor: string | null;
  ncf_proveedor: string | null;
  tipo_ncf_proveedor: string | null;
  ncf_modificado: string | null;
  monto_facturado: number;
  itbis_facturado: number;
  itbis_retenido: number;
  isr_retenido: number;
  forma_pago: string | null;
  tipo_bienes_servicios: number | null;
  monto_facturado_servicios: number;
  monto_facturado_bienes: number;
  tipo_retencion_isr: number | null;
  itbis_proporcionalidad_349: number;
  itbis_llevado_costo: number;
  itbis_percibido_compras: number;
  isr_percibido_compras: number;
  impuesto_selectivo_consumo: number;
  otros_impuestos_tasas: number;
  monto_propina_legal: number;
};

function fmtRD(n: number) {
  return `RD$ ${(n || 0).toLocaleString("es-DO", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function download(filename: string, content: string) {
  const blob = new Blob([content], { type: "text/plain;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

function periodoLabel(p: string) {
  const y = p.slice(0, 4), m = p.slice(4, 6);
  return `${MESES.find(x => x.v === m)?.l ?? m} ${y}`;
}

function validateRow(r: Row): string[] {
  const errs: string[] = [];
  if (!r.rnc_cedula_proveedor) errs.push("RNC/Cédula vacío");
  else if (!RNC_RE.test(r.rnc_cedula_proveedor)) errs.push("RNC/Cédula debe tener 9 u 11 dígitos numéricos");
  if (!r.ncf_proveedor) errs.push("NCF vacío");
  else if (!NCF_RE.test(r.ncf_proveedor)) errs.push("NCF debe tener 11 o 13 caracteres alfanuméricos");
  if (!r.monto_facturado || r.monto_facturado <= 0) errs.push("Monto facturado vacío o cero");
  if (!r.tipo_bienes_servicios) errs.push("Tipo bienes/servicios vacío");
  if (r.tipo_id_proveedor === "PASAPORTE" && !isPagoExterior(r.ncf_proveedor)) {
    errs.push("Proveedores con pasaporte no son válidos para el 606 salvo que sea Pago al Exterior (NCF B17/E17). Verifica con contabilidad cómo clasificar este gasto.");
  }
  return errs;
}

function ReportesFiscalesPage() {
  const { user, loading: userLoading } = useCurrentUser();
  const { data: roles, isPending: rolesPending, fetchStatus } = useMyRoles();
  const now = new Date();
  const [year, setYear] = useState(String(now.getFullYear()));
  const [month, setMonth] = useState(String(now.getMonth() + 1).padStart(2, "0"));
  const [tab, setTab] = useState("606");
  const periodo = `${year}${month}`;

  if (userLoading || (user && rolesPending && fetchStatus !== "idle")) {
    return <div className="p-6">Cargando…</div>;
  }
  if (!user) return <Navigate to="/auth" />;
  const allowed = roles?.some(r => r === "admin" || r === "finanzas" || r === "contabilidad");
  if (!allowed) return <Navigate to="/dashboard" />;



  const years = Array.from({ length: 6 }, (_, i) => String(now.getFullYear() - i));

  return (
    <div className="p-6 space-y-6 max-w-[1400px] mx-auto">
      <MarcoEncabezado className="flex items-start justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-display font-bold">Reportes Fiscales DGII</h1>
          <p className="text-sm text-muted-foreground">
            Genera los formatos 606, 608 para envío a la DGII. Período: <b>{periodoLabel(periodo)}</b>
          </p>
        </div>
        <Card data-marco-informacion className="p-3">
          <div className="flex items-end gap-2">
            <div>
              <Label className="text-xs">Mes</Label>
              <Select value={month} onValueChange={setMonth}>
                <SelectTrigger className="w-[140px]"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {MESES.map(m => <SelectItem key={m.v} value={m.v}>{m.l}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label className="text-xs">Año</Label>
              <Select value={year} onValueChange={setYear}>
                <SelectTrigger className="w-[110px]"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {years.map(y => <SelectItem key={y} value={y}>{y}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <Badge variant="outline" className="ml-1">AAAAMM: {periodo}</Badge>
          </div>
        </Card>
      </MarcoEncabezado>

      <Tabs value={tab} onValueChange={setTab}>
        <TabsList>
          <TabsTrigger value="606">606 · Compras</TabsTrigger>
          <TabsTrigger value="608">608 · Anulados</TabsTrigger>
          <TabsTrigger value="itbis">ITBIS (IT-1)</TabsTrigger>
          <TabsTrigger value="historial"><History className="h-4 w-4 mr-1" />Historial</TabsTrigger>
        </TabsList>
        <TabsContent value="606"><Panel606 periodo={periodo} /></TabsContent>
        <TabsContent value="608"><Panel608 periodo={periodo} /></TabsContent>
        <TabsContent value="itbis"><PanelITBIS periodo={periodo} /></TabsContent>
        <TabsContent value="historial"><PanelHistorial /></TabsContent>
      </Tabs>
    </div>
  );
}

// ============================== 606 ==============================
function Panel606({ periodo }: { periodo: string }) {
  const qc = useQueryClient();
  const { user } = useCurrentUser();
  const y = periodo.slice(0, 4), m = periodo.slice(4, 6);
  const from = `${y}-${m}-01`;
  const nextM = new Date(+y, +m, 1);
  const to = `${nextM.getFullYear()}-${String(nextM.getMonth() + 1).padStart(2, "0")}-01`;

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ["reporte-606", periodo],
    queryFn: async (): Promise<Row[]> => {
      const colsComun = "id,fecha,concepto,rnc_cedula_proveedor,tipo_id_proveedor,ncf_proveedor,tipo_ncf_proveedor,ncf_modificado,monto_facturado,itbis_facturado,itbis_retenido,isr_retenido,forma_pago,tipo_bienes_servicios,monto_facturado_servicios,monto_facturado_bienes,tipo_retencion_isr,itbis_proporcionalidad_349,itbis_llevado_costo,itbis_percibido_compras,isr_percibido_compras,impuesto_selectivo_consumo,otros_impuestos_tasas,monto_propina_legal";
      const colsGastos = `proveedor,${colsComun}`;
      const [g, go] = await Promise.all([
        leerTodasLasFilas<any>((a, b) => supabase.from("gastos").select(colsGastos)
          .not("rnc_cedula_proveedor", "is", null)
          .gte("fecha", from).lt("fecha", to)
          .is("deleted_at", null).order("id").range(a, b), "gastos del 606").then((data) => ({ data })),
        leerTodasLasFilas<any>((a, b) => supabase.from("gastos_operativos").select(colsComun)
          .not("rnc_cedula_proveedor", "is", null)
          .gte("fecha", from).lt("fecha", to)
          .is("eliminado_en", null).order("id").range(a, b), "gastos operativos del 606").then((data) => ({ data })),
      ]);
      const num = (v: any) => Number(v) || 0;
      const mapGastos = (arr: any[]): Row[] => arr.map(r => ({
        key: `gasto:${r.id}`,
        origen: "gasto" as Origen,
        id: r.id,
        fecha: r.fecha,
        proveedor: r.proveedor,
        concepto: r.concepto,
        rnc_cedula_proveedor: r.rnc_cedula_proveedor,
        tipo_id_proveedor: r.tipo_id_proveedor,
        ncf_proveedor: r.ncf_proveedor,
        tipo_ncf_proveedor: r.tipo_ncf_proveedor,
        ncf_modificado: r.ncf_modificado,
        monto_facturado: num(r.monto_facturado),
        itbis_facturado: num(r.itbis_facturado),
        itbis_retenido: num(r.itbis_retenido),
        isr_retenido: num(r.isr_retenido),
        forma_pago: r.forma_pago,
        tipo_bienes_servicios: r.tipo_bienes_servicios,
        monto_facturado_servicios: num(r.monto_facturado_servicios),
        monto_facturado_bienes: num(r.monto_facturado_bienes),
        tipo_retencion_isr: r.tipo_retencion_isr,
        itbis_proporcionalidad_349: num(r.itbis_proporcionalidad_349),
        itbis_llevado_costo: num(r.itbis_llevado_costo),
        itbis_percibido_compras: num(r.itbis_percibido_compras),
        isr_percibido_compras: num(r.isr_percibido_compras),
        impuesto_selectivo_consumo: num(r.impuesto_selectivo_consumo),
        otros_impuestos_tasas: num(r.otros_impuestos_tasas),
        monto_propina_legal: num(r.monto_propina_legal),
      }));
      const mapGastosOp = (arr: any[]): Row[] => arr.map(r => ({
        key: `gasto_operativo:${r.id}`,
        origen: "gasto_operativo" as Origen,
        id: r.id,
        fecha: r.fecha,
        proveedor: null,
        concepto: r.concepto,
        rnc_cedula_proveedor: r.rnc_cedula_proveedor,
        tipo_id_proveedor: r.tipo_id_proveedor,
        ncf_proveedor: r.ncf_proveedor,
        tipo_ncf_proveedor: r.tipo_ncf_proveedor,
        ncf_modificado: r.ncf_modificado,
        monto_facturado: num(r.monto_facturado),
        itbis_facturado: num(r.itbis_facturado),
        itbis_retenido: num(r.itbis_retenido),
        isr_retenido: num(r.isr_retenido),
        forma_pago: r.forma_pago,
        tipo_bienes_servicios: r.tipo_bienes_servicios,
        monto_facturado_servicios: num(r.monto_facturado_servicios),
        monto_facturado_bienes: num(r.monto_facturado_bienes),
        tipo_retencion_isr: r.tipo_retencion_isr,
        itbis_proporcionalidad_349: num(r.itbis_proporcionalidad_349),
        itbis_llevado_costo: num(r.itbis_llevado_costo),
        itbis_percibido_compras: num(r.itbis_percibido_compras),
        isr_percibido_compras: num(r.isr_percibido_compras),
        impuesto_selectivo_consumo: num(r.impuesto_selectivo_consumo),
        otros_impuestos_tasas: num(r.otros_impuestos_tasas),
        monto_propina_legal: num(r.monto_propina_legal),
      }));
      return [...mapGastos(g.data ?? []), ...mapGastosOp(go.data ?? [])]
        .sort((a, b) => (a.fecha ?? "").localeCompare(b.fecha ?? ""));
    },
  });

  const [validated, setValidated] = useState(false);
  const [edits, setEdits] = useState<Record<string, Partial<Row>>>({});

  const merged = useMemo(() => (data ?? []).map(r => ({ ...r, ...edits[r.key] })), [data, edits]);
  const errors = useMemo(() => {
    const m: Record<string, string[]> = {};
    for (const r of merged) {
      const e = validateRow(r);
      if (e.length) m[r.key] = e;
    }
    return m;
  }, [merged]);
  const errorRows = merged.filter(r => errors[r.key]);
  const canGenerate = validated && errorRows.length === 0 && merged.length > 0;

  const setField = (key: string, patch: Partial<Row>) =>
    setEdits(prev => ({ ...prev, [key]: { ...prev[key], ...patch } }));

  const saveEdits = async () => {
    const entries = Object.entries(edits);
    if (!entries.length) { toast.info("No hay cambios"); return; }
    let ok = 0, fail = 0;
    for (const [key, patch] of entries) {
      const [origen, id] = key.split(":");
      const table = origen === "gasto" ? "gastos" : "gastos_operativos";
      const { error } = await supabase.from(table as any).update(patch).eq("id", id);
      if (error) fail++; else ok++;
    }
    toast[fail ? "error" : "success"](`Guardado: ${ok} · Errores: ${fail}`);
    setEdits({});
    await refetch();
    setValidated(false);
  };

  const generar = async () => {
    // Obtener RNC de la empresa
    const { data: rncRow } = await supabase.from("system_settings")
      .select("value").eq("key", EMPRESA_RNC_KEY).maybeSingle();
    const empresaRnc = (rncRow?.value ?? "").trim();
    if (!empresaRnc || !RNC_RE.test(empresaRnc)) {
      toast.error("Configura el RNC de la empresa en Configuración antes de generar el 606.");
      return;
    }

    const tipoIdCode = (t: string | null) =>
      t === "RNC" ? "1" : t === "CEDULA" ? "2" : t === "PASAPORTE" ? "3" : "";
    const fdate = (d: string | null) => (d ?? "").replace(/-/g, "");

    // Cabecera: 606|RNC|PERIODO|CANTIDAD
    const header = ["606", empresaRnc, periodo, String(merged.length)].join("|");

    // 23 columnas por registro (instructivo DGII feb 2026)
    const detalle = merged.map(r => {
      const exterior = isPagoExterior(r.ncf_proveedor);
      const rncCol = exterior ? empresaRnc : (r.rnc_cedula_proveedor ?? "");
      const tipoId = exterior ? "1" : tipoIdCode(r.tipo_id_proveedor);
      const tipoBS = r.tipo_bienes_servicios != null ? String(r.tipo_bienes_servicios).padStart(2, "0") : "";
      const fComp = fdate(r.fecha);
      const fPago = fdate(r.fecha);
      const mfServ = montoRequerido(r.monto_facturado_servicios);
      const mfBien = montoRequerido(r.monto_facturado_bienes);
      const total = montoRequerido((r.monto_facturado_servicios || 0) + (r.monto_facturado_bienes || 0) || r.monto_facturado);
      const itbisFac = montoRequerido(r.itbis_facturado);
      const itbisRet = exterior ? "" : montoOpcional(r.itbis_retenido);
      const itbisProp = exterior ? "" : montoOpcional(r.itbis_proporcionalidad_349);
      const itbisCost = exterior ? "" : montoOpcional(r.itbis_llevado_costo);
      const itbisAdelantar = montoRequerido(Math.max(
        0,
        (r.itbis_facturado || 0)
        - (exterior ? 0 : (r.itbis_retenido || 0))
        - (exterior ? 0 : (r.itbis_proporcionalidad_349 || 0))
        - (exterior ? 0 : (r.itbis_llevado_costo || 0))
      ));
      const itbisPerc = exterior ? "" : montoOpcional(r.itbis_percibido_compras);
      const tipoRet = r.tipo_retencion_isr != null ? String(r.tipo_retencion_isr).padStart(2, "0") : "";
      const isrRet = montoOpcional(r.isr_retenido);
      const isrPerc = exterior ? "" : montoOpcional(r.isr_percibido_compras);
      const isc = exterior ? "" : montoOpcional(r.impuesto_selectivo_consumo);
      const otros = exterior ? "" : montoOpcional(r.otros_impuestos_tasas);
      const propina = exterior ? "" : montoOpcional(r.monto_propina_legal);
      const formaPago = r.forma_pago ? (FORMA_PAGO_CODE[r.forma_pago] ?? "") : "";
      return [
        rncCol,           // 1
        tipoId,           // 2
        tipoBS,           // 3
        r.ncf_proveedor ?? "", // 4
        r.ncf_modificado ?? "", // 5
        fComp,            // 6
        fPago,            // 7
        mfServ,           // 8
        mfBien,           // 9
        total,            // 10
        itbisFac,         // 11
        itbisRet,         // 12
        itbisProp,        // 13
        itbisCost,        // 14
        itbisAdelantar,   // 15
        itbisPerc,        // 16
        tipoRet,          // 17
        isrRet,           // 18
        isrPerc,          // 19
        isc,              // 20
        otros,            // 21
        propina,          // 22
        formaPago,        // 23
      ].join("|");
    });

    const content = [header, ...detalle].join("\r\n");
    const filename = `DGII_606_${empresaRnc}_${periodo}.txt`;
    download(filename, content);

    const total = merged.reduce((s, r) => s + r.monto_facturado, 0);
    const { error } = await supabase.from("envios_dgii").upsert({
      formato: "606", periodo,
      generado_por: user?.id ?? null,
      fecha_generado: new Date().toISOString(),
      cantidad_registros: merged.length,
      monto_total: total,
      archivo_path: filename,
    }, { onConflict: "formato,periodo" });
    if (error) toast.error(`Archivo descargado, pero no se registró en historial: ${error.message}`);
    else toast.success("Archivo 606 generado y registrado en historial");
    qc.invalidateQueries({ queryKey: ["envios-dgii"] });
  };

  const generarExcel = async () => {
    const { data: rncRow } = await supabase.from("system_settings")
      .select("value").eq("key", EMPRESA_RNC_KEY).maybeSingle();
    const empresaRnc = (rncRow?.value ?? "").trim();

    const headers = [
      "Línea", "RNC o Cédula", "Tipo Id", "Tipo Bienes y Servicios Comprados",
      "NCF", "NCF ó Documento Modificado",
      "Fecha Comprobante", "Día",
      "Fecha Pago", "Día",
      "Monto Facturado en Servicios", "Monto Facturado en Bienes", "Total Monto Facturado",
      "ITBIS Facturado", "ITBIS Retenido", "ITBIS sujeto a Proporcionalidad (Art. 349)",
      "ITBIS llevado al Costo", "ITBIS por Adelantar", "ITBIS percibido en compras",
      "Tipo de Retención en ISR", "Monto Retención Renta", "ISR Percibido en compras",
      "Impuesto Selectivo al Consumo", "Otros Impuesto/Tasas", "Monto Propina Legal",
      "Forma de Pago",
    ];

    const tipoIdLabel = (t: string | null) =>
      t === "RNC" ? "1 - RNC" : t === "CEDULA" ? "2 - Cédula" : t === "PASAPORTE" ? "3 - Pasaporte" : "";

    const splitFecha = (d: string | null): [string, string] => {
      if (!d) return ["", ""];
      const [y, mo, da] = d.split("-");
      return [`${y}${mo}`, da];
    };

    const rows = merged.map((r, i) => {
      const exterior = isPagoExterior(r.ncf_proveedor);
      const rncCol = exterior ? empresaRnc : (r.rnc_cedula_proveedor ?? "");
      const [fcYm, fcD] = splitFecha(r.fecha);
      const [fpYm, fpD] = splitFecha(r.fecha);
      const total = (r.monto_facturado_servicios || 0) + (r.monto_facturado_bienes || 0) || r.monto_facturado || 0;
      const itbisAdelantar = Math.max(
        0,
        (r.itbis_facturado || 0)
        - (exterior ? 0 : (r.itbis_retenido || 0))
        - (exterior ? 0 : (r.itbis_proporcionalidad_349 || 0))
        - (exterior ? 0 : (r.itbis_llevado_costo || 0))
      );
      const bsLabel = r.tipo_bienes_servicios ? (BS_LABEL_EXCEL[r.tipo_bienes_servicios] ?? "") : "";
      const isrLabel = r.tipo_retencion_isr ? (ISR_LABEL_EXCEL[r.tipo_retencion_isr] ?? "") : "";
      const fpLabel = r.forma_pago ? (FORMA_PAGO_LABEL_EXCEL[r.forma_pago] ?? "") : "";
      return [
        i + 1,
        rncCol,
        tipoIdLabel(r.tipo_id_proveedor),
        bsLabel,
        r.ncf_proveedor ?? "",
        r.ncf_modificado ?? "",
        fcYm, fcD,
        fpYm, fpD,
        r.monto_facturado_servicios || 0,
        r.monto_facturado_bienes || 0,
        total,
        r.itbis_facturado || 0,
        exterior ? "" : (r.itbis_retenido || 0),
        exterior ? "" : (r.itbis_proporcionalidad_349 || 0),
        exterior ? "" : (r.itbis_llevado_costo || 0),
        itbisAdelantar,
        exterior ? "" : (r.itbis_percibido_compras || 0),
        isrLabel,
        r.isr_retenido || 0,
        exterior ? "" : (r.isr_percibido_compras || 0),
        exterior ? "" : (r.impuesto_selectivo_consumo || 0),
        exterior ? "" : (r.otros_impuestos_tasas || 0),
        exterior ? "" : (r.monto_propina_legal || 0),
        fpLabel,
      ];
    });

    const aoa: any[][] = [];
    for (let i = 0; i < 10; i++) aoa.push([]);
    aoa[3] = ["RNC o Cédula", "", empresaRnc];
    aoa[4] = ["Periodo", "", periodo];
    aoa[5] = ["Cantidad Registros", "", merged.length];
    aoa[10] = headers;
    for (const row of rows) aoa.push(row);

    await loadXLSX();
    const ws = XLSX.utils.aoa_to_sheet(aoa);
    // Formato numérico 2 decimales para columnas de montos (K..Y salvo T que es texto ISR)
    const numericCols = [10, 11, 12, 13, 14, 15, 16, 17, 18, 20, 21, 22, 23, 24];
    const startRow = 11; // fila 12 (0-index 11)
    for (let r = startRow; r < startRow + rows.length; r++) {
      for (const c of numericCols) {
        const ref = XLSX.utils.encode_cell({ r, c });
        const cell = ws[ref];
        if (cell && typeof cell.v === "number") cell.z = "#,##0.00";
      }
    }

    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "606");
    XLSX.writeFile(wb, `Revision_606_${periodo}.xlsx`);
    toast.success("Excel de revisión descargado");
  };

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div>
            <CardTitle className="flex items-center gap-2"><FileText className="h-5 w-5" /> Formato 606 · Compras</CardTitle>
            <p className="text-sm text-muted-foreground mt-1">
              {isLoading ? "Cargando…" : error ? "Error al cargar el reporte" : `${merged.length} registro(s) encontrados en ${periodoLabel(periodo)}`}
            </p>
          </div>
          <div className="flex gap-2">
            {Object.keys(edits).length > 0 && (
              <Button variant="outline" onClick={saveEdits}>
                <Save className="h-4 w-4 mr-1" /> Guardar cambios ({Object.keys(edits).length})
              </Button>
            )}
            <Button variant="outline" onClick={() => setValidated(true)} disabled={merged.length === 0}>
              <CheckCircle2 className="h-4 w-4 mr-1" /> Validar
            </Button>
            <Button variant="outline" onClick={generarExcel} disabled={merged.length === 0}>
              <Download className="h-4 w-4 mr-1" /> Descargar Excel (revisión)
            </Button>
            <Button onClick={generar} disabled={!canGenerate}>
              <Download className="h-4 w-4 mr-1" /> Generar archivo 606
            </Button>
          </div>
        </div>
      </CardHeader>
      <CardContent>
        {error && (
          <div className="mb-4 rounded-md border border-destructive/30 bg-destructive/10 text-destructive px-3 py-2 text-sm flex items-center gap-2">
            <AlertTriangle className="h-4 w-4" />
            <span className="font-medium">Error al cargar el reporte 606:</span>
            <span>{(error as Error).message}</span>
          </div>
        )}

        {validated && (
          errorRows.length === 0 ? (
            <div className="mb-4 rounded-md border border-emerald-500/30 bg-emerald-500/10 text-emerald-800 px-3 py-2 text-sm flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4" /> Validación exitosa · sin errores. Ya puedes generar el archivo.
            </div>
          ) : (
            <div className="mb-4 rounded-md border border-amber-500/30 bg-amber-500/10 text-amber-900 px-3 py-2 text-sm flex items-center gap-2">
              <AlertTriangle className="h-4 w-4" /> Se encontraron {errorRows.length} registro(s) con errores. Corrígelos abajo y vuelve a validar.
            </div>
          )
        )}

        {validated && errorRows.length > 0 && (
          <div className="mb-6">
            <h3 className="font-semibold text-sm mb-2">Registros con errores</h3>
            <div className="overflow-x-auto border rounded-md">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Origen</TableHead>
                    <TableHead>Proveedor</TableHead>
                    <TableHead>Fecha</TableHead>
                    <TableHead>Tipo ID</TableHead>
                    <TableHead>RNC/Cédula</TableHead>
                    <TableHead>Tipo NCF</TableHead>
                    <TableHead>NCF</TableHead>
                    <TableHead className="text-right">Monto</TableHead>
                    <TableHead>Problema</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {errorRows.map(r => (
                    <TableRow key={r.key}>
                      <TableCell>
                        <Badge variant="outline" className="text-[10px]">
                          {r.origen === "gasto" ? "Expediente" : "Operativo"}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-xs">{r.proveedor ?? <span className="text-muted-foreground italic">{r.concepto}</span>}</TableCell>
                      <TableCell className="text-xs">{fmtLocalDate(r.fecha)}</TableCell>
                      <TableCell>
                        <Select value={r.tipo_id_proveedor ?? ""} onValueChange={v => setField(r.key, { tipo_id_proveedor: v })}>
                          <SelectTrigger className="h-8 w-[110px]"><SelectValue placeholder="—" /></SelectTrigger>
                          <SelectContent>
                            {TIPOS_ID.map(t => <SelectItem key={t.v} value={t.v}>{t.l}</SelectItem>)}
                          </SelectContent>
                        </Select>
                      </TableCell>
                      <TableCell>
                        <Input className="h-8 w-[130px]" value={r.rnc_cedula_proveedor ?? ""}
                          onChange={e => setField(r.key, { rnc_cedula_proveedor: e.target.value })} />
                      </TableCell>
                      <TableCell>
                        <Select value={r.tipo_ncf_proveedor ?? ""} onValueChange={v => setField(r.key, { tipo_ncf_proveedor: v })}>
                          <SelectTrigger className="h-8 w-[80px]"><SelectValue placeholder="—" /></SelectTrigger>
                          <SelectContent>
                            {TIPOS_NCF.map(t => <SelectItem key={t} value={t}>{t}</SelectItem>)}
                          </SelectContent>
                        </Select>
                      </TableCell>
                      <TableCell>
                        <Input className="h-8 w-[150px]" value={r.ncf_proveedor ?? ""}
                          onChange={e => setField(r.key, { ncf_proveedor: e.target.value })} />
                      </TableCell>
                      <TableCell>
                        <Input type="number" step="0.01" className="h-8 w-[120px] text-right"
                          value={r.monto_facturado || ""}
                          onChange={e => setField(r.key, { monto_facturado: Number(e.target.value) || 0 })} />
                      </TableCell>
                      <TableCell className="text-xs text-red-700">
                        {errors[r.key].map((e, i) => <div key={i}>• {e}</div>)}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </div>
        )}

        <div className="overflow-x-auto border rounded-md">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Origen</TableHead>
                <TableHead>Fecha</TableHead>
                <TableHead>Proveedor</TableHead>
                <TableHead>RNC/Cédula</TableHead>
                <TableHead>NCF</TableHead>
                <TableHead>Tipo</TableHead>
                <TableHead className="text-right">Monto</TableHead>
                <TableHead className="text-right">ITBIS</TableHead>
                <TableHead>Estado</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {merged.length === 0 && !isLoading && !error && (
                <TableRow><TableCell colSpan={9} className="text-center text-muted-foreground py-6">Sin registros con RNC/cédula en este período.</TableCell></TableRow>
              )}
              {error && !isLoading && (
                <TableRow><TableCell colSpan={9} className="text-center text-destructive py-6">No se pudo cargar el reporte. Revisa el mensaje de error arriba.</TableCell></TableRow>
              )}
              {merged.map(r => {
                const hasErr = !!errors[r.key];
                return (
                  <TableRow key={r.key}>
                    <TableCell><Badge variant="outline" className="text-[10px]">{r.origen === "gasto" ? "Expediente" : "Operativo"}</Badge></TableCell>
                    <TableCell className="text-xs">{fmtLocalDate(r.fecha)}</TableCell>
                    <TableCell className="text-xs">{r.proveedor ?? <span className="text-muted-foreground italic">{r.concepto}</span>}</TableCell>
                    <TableCell className="text-xs font-mono">{r.rnc_cedula_proveedor ?? "—"}</TableCell>
                    <TableCell className="text-xs font-mono">{r.ncf_proveedor ?? "—"}</TableCell>
                    <TableCell className="text-xs">{r.tipo_ncf_proveedor ?? "—"}</TableCell>
                    <TableCell className="text-xs text-right">{fmtRD(r.monto_facturado)}</TableCell>
                    <TableCell className="text-xs text-right">{fmtRD(r.itbis_facturado)}</TableCell>
                    <TableCell>
                      {validated
                        ? (hasErr
                          ? <Badge className="bg-red-500/15 text-red-700 border-red-500/30">Con error</Badge>
                          : <Badge className="bg-emerald-500/15 text-emerald-700 border-emerald-500/30">OK</Badge>)
                        : <Badge variant="outline">Pendiente</Badge>}
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      </CardContent>
    </Card>
  );
}

// ============================== 608 ==============================
type Row608 = {
  key: string;
  id: string;
  encf: string;
  tipo_comprobante: string;
  fecha_emision: string;
  fecha_anulacion: string | null;
  motivo_anulacion: string | null;
  monto_total: number;
};

function Panel608({ periodo }: { periodo: string }) {
  const qc = useQueryClient();
  const { user } = useCurrentUser();
  const y = periodo.slice(0, 4), m = periodo.slice(4, 6);
  const from = `${y}-${m}-01`;
  const nextM = new Date(+y, +m, 1);
  const to = `${nextM.getFullYear()}-${String(nextM.getMonth() + 1).padStart(2, "0")}-01`;

  const { data, isLoading } = useQuery({
    queryKey: ["reporte-608", periodo],
    queryFn: async (): Promise<Row608[]> => {
      const data = await leerTodasLasFilas((a, b) => supabase.from("facturas_ecf")
        .select("id,encf,tipo_comprobante,fecha_emision,fecha_anulacion,motivo_anulacion,monto_total")
        .eq("estado", "anulada")
        .gte("fecha_emision", from).lt("fecha_emision", to)
        .is("eliminado_en", null)
        .order("fecha_emision").order("id").range(a, b), "comprobantes anulados del 608");
      return (data ?? []).map((r: any) => ({ ...r, key: r.id, monto_total: Number(r.monto_total) || 0 }));
    },
  });

  const [validated, setValidated] = useState(false);
  const rows = data ?? [];
  const errors = useMemo(() => {
    const m: Record<string, string[]> = {};
    for (const r of rows) {
      const e: string[] = [];
      if (!r.encf || !NCF_RE.test(r.encf)) e.push("e-NCF con formato inválido");
      if (!r.fecha_anulacion) e.push("Falta fecha de anulación");
      if (!r.tipo_comprobante) e.push("Falta tipo de comprobante");
      if (e.length) m[r.key] = e;
    }
    return m;
  }, [rows]);
  const errorRows = rows.filter(r => errors[r.key]);
  const canGenerate = validated && errorRows.length === 0 && rows.length > 0;

  const generar = async () => {
    // Layout preliminar 608 (pipe-separado): e-NCF|TipoComprobante|FechaComprobante|FechaAnulacion|MontoTotal|Motivo
    const lines = rows.map(r => [
      r.encf,
      r.tipo_comprobante,
      (r.fecha_emision ?? "").replace(/-/g, ""),
      (r.fecha_anulacion ?? "").replace(/-/g, ""),
      r.monto_total.toFixed(2),
      (r.motivo_anulacion ?? "").replace(/\|/g, " "),
    ].join("|"));
    const content = lines.join("\r\n");
    const filename = `608_${periodo}.txt`;
    download(filename, content);

    const total = rows.reduce((s, r) => s + r.monto_total, 0);
    const { error } = await supabase.from("envios_dgii").upsert({
      formato: "608", periodo,
      generado_por: user?.id ?? null,
      fecha_generado: new Date().toISOString(),
      cantidad_registros: rows.length,
      monto_total: total,
      archivo_path: filename,
    }, { onConflict: "formato,periodo" });
    if (error) toast.error(`Archivo descargado, pero no se registró en historial: ${error.message}`);
    else toast.success("Archivo 608 generado y registrado en historial");
    qc.invalidateQueries({ queryKey: ["envios-dgii"] });
  };

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div>
            <CardTitle className="flex items-center gap-2"><FileText className="h-5 w-5" /> Formato 608 · Anulados</CardTitle>
            <p className="text-sm text-muted-foreground mt-1">
              {isLoading ? "Cargando…" : `${rows.length} e-CF anulada(s) en ${periodoLabel(periodo)}`}
            </p>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => setValidated(true)} disabled={rows.length === 0}>
              <CheckCircle2 className="h-4 w-4 mr-1" /> Validar
            </Button>
            <Button onClick={generar} disabled={!canGenerate}>
              <Download className="h-4 w-4 mr-1" /> Generar archivo 608
            </Button>
          </div>
        </div>
      </CardHeader>
      <CardContent>
        {validated && (
          errorRows.length === 0 ? (
            <div className="mb-4 rounded-md border border-emerald-500/30 bg-emerald-500/10 text-emerald-800 px-3 py-2 text-sm flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4" /> Validación exitosa · sin errores.
            </div>
          ) : (
            <div className="mb-4 rounded-md border border-amber-500/30 bg-amber-500/10 text-amber-900 px-3 py-2 text-sm flex items-center gap-2">
              <AlertTriangle className="h-4 w-4" /> {errorRows.length} registro(s) con errores. Corrígelos en el módulo de Facturación (e-CF).
            </div>
          )
        )}
        <div className="overflow-x-auto border rounded-md">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>e-NCF</TableHead>
                <TableHead>Tipo</TableHead>
                <TableHead>Fecha emisión</TableHead>
                <TableHead>Fecha anulación</TableHead>
                <TableHead>Motivo</TableHead>
                <TableHead className="text-right">Monto</TableHead>
                <TableHead>Estado</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.length === 0 && !isLoading && (
                <TableRow><TableCell colSpan={7} className="text-center text-muted-foreground py-6">Sin e-CF anuladas en este período.</TableCell></TableRow>
              )}
              {rows.map(r => {
                const hasErr = !!errors[r.key];
                return (
                  <TableRow key={r.key}>
                    <TableCell className="text-xs font-mono">{r.encf}</TableCell>
                    <TableCell className="text-xs">{r.tipo_comprobante}</TableCell>
                    <TableCell className="text-xs">{fmtLocalDate(r.fecha_emision)}</TableCell>
                    <TableCell className="text-xs">{fmtLocalDate(r.fecha_anulacion)}</TableCell>
                    <TableCell className="text-xs">{r.motivo_anulacion ?? "—"}</TableCell>
                    <TableCell className="text-xs text-right">{fmtRD(r.monto_total)}</TableCell>
                    <TableCell>
                      {validated
                        ? (hasErr
                          ? <Badge className="bg-red-500/15 text-red-700 border-red-500/30">{errors[r.key].join(", ")}</Badge>
                          : <Badge className="bg-emerald-500/15 text-emerald-700 border-emerald-500/30">OK</Badge>)
                        : <Badge variant="outline">Pendiente</Badge>}
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      </CardContent>
    </Card>
  );
}

// ============================== Historial ==============================
function PanelHistorial() {
  const { data, isLoading } = useQuery({
    queryKey: ["envios-dgii"],
    queryFn: async () => {
      const { data, error } = await supabase.from("envios_dgii")
        .select("*").order("fecha_generado", { ascending: false }).limit(200);
      if (error) throw error;
      return data ?? [];
    },
  });
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2"><History className="h-5 w-5" /> Historial de envíos</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="overflow-x-auto border rounded-md">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Formato</TableHead>
                <TableHead>Período</TableHead>
                <TableHead>Generado</TableHead>
                <TableHead className="text-right">Registros</TableHead>
                <TableHead className="text-right">Monto total</TableHead>
                <TableHead>Archivo</TableHead>
                <TableHead>N° acuse</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading && <TableRow><TableCell colSpan={7} className="text-center py-4">Cargando…</TableCell></TableRow>}
              {(data ?? []).length === 0 && !isLoading && (
                <TableRow><TableCell colSpan={7} className="text-center text-muted-foreground py-6">Aún no se han generado archivos.</TableCell></TableRow>
              )}
              {(data ?? []).map((r: any) => (
                <TableRow key={r.id}>
                  <TableCell><Badge variant="outline">{r.formato}</Badge></TableCell>
                  <TableCell className="text-xs">{periodoLabel(r.periodo)}</TableCell>
                  <TableCell className="text-xs">{new Date(r.fecha_generado).toLocaleString("es-DO")}</TableCell>
                  <TableCell className="text-xs text-right">{r.cantidad_registros}</TableCell>
                  <TableCell className="text-xs text-right">{fmtRD(Number(r.monto_total) || 0)}</TableCell>
                  <TableCell className="text-xs font-mono">{r.archivo_path ?? "—"}</TableCell>
                  <TableCell className="text-xs">{r.numero_acuse ?? "—"}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </CardContent>
    </Card>
  );
}
