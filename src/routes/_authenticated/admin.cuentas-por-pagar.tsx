import { coincideFila, prepararBusqueda } from "@/lib/busqueda-identificadores";
import { SearchInput, ListadoSinResultados } from "@/components/busqueda";
import { usuarioRuta } from "@/lib/sesion-verificacion";
import { MarcoEncabezado } from "@/components/marco-comun";
import { createFileRoute, redirect } from "@tanstack/react-router";
import { Fragment, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { NumericFormat } from "react-number-format";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  Dialog, DialogBody, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription,
} from "@/components/ui/dialog";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { toast } from "@/lib/avisos";
import { Plus, CreditCard, Trash2, Pencil, ChevronDown, ChevronRight, FileOutput, Paperclip } from "lucide-react";
import { Checkbox } from "@/components/ui/checkbox";
import { TIPOS_BIENES_SERVICIOS } from "@/lib/fiscal-606";
import { fmtLocalDate, daysFromToday, parseLocalDate } from "@/lib/dates";
import { EscanearFacturaCxpButton, type FacturaEscaneada } from "@/components/escanear-factura-cxp-button";
import { DocumentoPreviewButton } from "@/components/documento-preview-dialog";
import { duplicadosFactura, notasDesdeLectura, puedeAdjuntarFactura, rutaFacturaCxp, type CuentaExistente } from "@/lib/factura-proveedor";
import { AdjuntarFacturaCxpButton } from "@/components/adjuntar-factura-cxp-button";
import { useCurrentUser, useMyRoles } from "@/lib/auth-hooks";
import { ColumnasCxpMenu, useColumnasCxp } from "@/components/cxp-columnas";
import { columnasVisiblesCxp } from "@/lib/cxp-columnas";
import { nombreArchivoStorage } from "@/lib/nombre-archivo-storage";


export const Route = createFileRoute("/_authenticated/admin/cuentas-por-pagar")({
  head: () => ({ meta: [
    { title: "Cuentas por Pagar | ADECOMEX Flow" },
    { name: "description", content: "Cuentas por Pagar: consulta y gestión en ADECOMEX Flow." },
    { property: "og:title", content: "Cuentas por Pagar | ADECOMEX Flow" },
    { property: "og:description", content: "Cuentas por Pagar: consulta y gestión en ADECOMEX Flow." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  ssr: false,
  beforeLoad: async () => {
    const data = await usuarioRuta();
    if (!data.user) throw redirect({ to: "/auth" });
    const { data: r } = await supabase
      .from("user_roles").select("role")
      .eq("user_id", data.user.id).in("role", ["admin", "finanzas"]);
    if (!r || r.length === 0) throw redirect({ to: "/dashboard" });
  },
  component: CuentasPorPagarPage,
});

type Moneda = "DOP" | "USD" | "EUR";
type Estado = "pendiente" | "parcial" | "pagado" | "disputado";
type CategoriaCxp = "compras" | "transportes" | "servicios" | "miscelaneos" | "otros";

type Row = {
  id: string;
  proveedor_nombre: string;
  proveedor_rnc: string | null;
  numero_factura: string | null;
  ncf_proveedor: string | null;
  monto_total: number;
  monto_pagado: number;
  moneda: Moneda;
  fecha_factura: string | null;
  fecha_vencimiento: string | null;
  estado: Estado;
  notas: string | null;
  categoria: CategoriaCxp;
  gasto_id: string | null;
  gasto_operativo_id: string | null;
  expediente_id: string | null;
  factura_archivo_path: string | null;
  factura_archivo_nombre: string | null;
};

const CATEGORIA_CXP_LABEL: Record<CategoriaCxp, string> = {
  compras: "Compras",
  transportes: "Transportes",
  servicios: "Servicios",
  miscelaneos: "Misceláneos",
  otros: "Otros",
};
const CATEGORIA_CXP_ORDEN: CategoriaCxp[] = ["compras", "transportes", "servicios", "miscelaneos", "otros"];



const fmtMoney = (n: number, m: string) =>
  `${m === "USD" ? "US$" : m === "EUR" ? "€" : "RD$"} ${(n || 0).toLocaleString("es-DO", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

// Orden ascendente por número de factura: compara como número natural
// (2207 < 2249 < 10004) con desempate por fecha de factura.
function cmpFactura(a: Row, b: Row) {
  const na = (a.numero_factura ?? "").trim();
  const nb = (b.numero_factura ?? "").trim();
  if (na && nb) {
    const c = na.localeCompare(nb, "es", { numeric: true, sensitivity: "base" });
    if (c !== 0) return c;
  }
  if (na) return -1;
  if (nb) return 1;
  return (a.fecha_factura ?? "").localeCompare(b.fecha_factura ?? "");
}

const ESTADO_LABEL: Record<Estado, string> = {
  pendiente: "Pendiente", parcial: "Parcial", pagado: "Pagado", disputado: "Disputado",
};

function EstadoBadge({ e }: { e: Estado }) {
  const cls: Record<Estado, string> = {
    pendiente: "bg-slate-100 text-slate-700 border-slate-300",
    parcial: "bg-amber-100 text-amber-800 border-amber-300",
    pagado: "bg-emerald-100 text-emerald-800 border-emerald-300",
    disputado: "bg-rose-100 text-rose-800 border-rose-300",
  };
  return <Badge variant="outline" className={cls[e]}>{ESTADO_LABEL[e]}</Badge>;
}

function VencimientoBadge({ fecha, estado }: { fecha: string | null; estado: Estado }) {
  if (!fecha || estado === "pagado") return <span className="text-muted-foreground text-xs">{fecha ? fmtLocalDate(fecha) : "—"}</span>;
  const d = daysFromToday(fecha);
  if (!isFinite(d)) return <span className="text-xs">{fmtLocalDate(fecha)}</span>;
  if (d < 0) return (
    <div className="flex flex-col gap-1">
      <span className="text-xs">{fmtLocalDate(fecha)}</span>
      <Badge className="bg-red-600 hover:bg-red-600 text-white w-fit">Vencida ({Math.abs(d)}d)</Badge>
    </div>
  );
  if (d <= 7) return (
    <div className="flex flex-col gap-1">
      <span className="text-xs">{fmtLocalDate(fecha)}</span>
      <Badge className="bg-amber-500 hover:bg-amber-500 text-white w-fit">Vence en {d}d</Badge>
    </div>
  );
  return <span className="text-xs">{fmtLocalDate(fecha)}</span>;
}

type Agrupacion = "ninguna" | "semana" | "mes" | "anio";

const MESES = [
  "Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio",
  "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre",
];

function pad(n: number) { return String(n).padStart(2, "0"); }

// Devuelve { key, label } del período al que pertenece la fila.
function periodoDe(fecha: string | null, modo: Agrupacion): { key: string; label: string } {
  if (!fecha) return { key: "0000-sin-fecha", label: "Sin fecha" };
  const d = parseLocalDate(fecha);
  if (isNaN(d.getTime())) return { key: "0000-sin-fecha", label: "Sin fecha" };
  const y = d.getFullYear();
  if (modo === "anio") return { key: `${y}`, label: `${y}` };
  if (modo === "mes") return { key: `${y}-${pad(d.getMonth() + 1)}`, label: `${MESES[d.getMonth()]} ${y}` };
  // semana: lunes a domingo
  const lunes = new Date(d);
  const dow = (d.getDay() + 6) % 7; // 0 = lunes
  lunes.setDate(d.getDate() - dow);
  const domingo = new Date(lunes);
  domingo.setDate(lunes.getDate() + 6);
  const key = `${lunes.getFullYear()}-${pad(lunes.getMonth() + 1)}-${pad(lunes.getDate())}`;
  const label =
    lunes.getMonth() === domingo.getMonth()
      ? `Semana del ${lunes.getDate()} al ${domingo.getDate()} de ${MESES[lunes.getMonth()].toLowerCase()} ${lunes.getFullYear()}`
      : `Semana del ${lunes.getDate()} de ${MESES[lunes.getMonth()].toLowerCase()} al ${domingo.getDate()} de ${MESES[domingo.getMonth()].toLowerCase()} ${domingo.getFullYear()}`;
  return { key, label };
}

const emptyForm = {
  proveedor_nombre: "",
  proveedor_rnc: "",
  numero_factura: "",
  ncf_proveedor: "",
  categoria: "otros" as CategoriaCxp,

  monto_total: "" as string,
  moneda: "DOP" as Moneda,
  fecha_factura: "" as string,
  fecha_vencimiento: "" as string,
  notas: "",
  gasto_id: "" as string,
  gasto_operativo_id: "" as string,
};

function CuentasPorPagarPage() {
  const qc = useQueryClient();
  const [fEstado, setFEstado] = useState<string>("todos");
  const [fMoneda, setFMoneda] = useState<string>("todas");
  const [fCategoria, setFCategoria] = useState<CategoriaCxp | "todas">("todas");
  const [fProveedor, setFProveedor] = useState("");
  const [agrupar, setAgrupar] = useState<Agrupacion>("ninguna");
  const [colapsados, setColapsados] = useState<Record<string, boolean>>({});
  const [resumenCatOpen, setResumenCatOpen] = useState(false);
  const [openNew, setOpenNew] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState<string | null>(null);
  // Factura escaneada en esta ventana: se guarda con la cuenta al pulsar Guardar, nunca antes.
  const [factura, setFactura] = useState<FacturaEscaneada | null>(null);
  const [facturaGuardada, setFacturaGuardada] = useState<{ path: string; nombre: string | null } | null>(null);
  const [dupAviso, setDupAviso] = useState<CuentaExistente[] | null>(null);
  // Adjunto quitado a mano: se conserva para poder restaurarlo y para pedir confirmación al guardar.
  const [facturaQuitada, setFacturaQuitada] = useState<FacturaEscaneada | null>(null);
  const [confirmarSinAdjunto, setConfirmarSinAdjunto] = useState(false);
  // Subir archivos exige los roles del almacén de documentos; quien no los tiene no ve «Adjuntar factura».
  const { data: misRoles } = useMyRoles();
  const puedeAdjuntar = puedeAdjuntarFactura(misRoles);
  const { user: usuarioActual } = useCurrentUser();
  const columnas = useColumnasCxp(usuarioActual?.id);
  const ver = useMemo(() => new Set(columnasVisiblesCxp(columnas.pref)), [columnas.pref]);
  const totalColumnas = ver.size + 2;

  const [payRow, setPayRow] = useState<Row | null>(null);
  const [payMonto, setPayMonto] = useState("");
  const [askDisputado, setAskDisputado] = useState(false);
  const [delRow, setDelRow] = useState<Row | null>(null);
  const [convRow, setConvRow] = useState<Row | null>(null);


  const { data: rowsRaw = [], isLoading } = useQuery({
    queryKey: ["cxp", fEstado, fMoneda, fCategoria],
    queryFn: async () => {
      let q = (supabase.from as any)("cuentas_por_pagar")
        .select("*")
        .order("created_at", { ascending: true });
      if (fEstado !== "todos") q = q.eq("estado", fEstado);
      if (fMoneda !== "todas") q = q.eq("moneda", fMoneda);
      if (fCategoria !== "todas") q = q.eq("categoria", fCategoria);
      const { data, error } = await q;
      if (error) throw error;
      // Orden ascendente por No. Factura (orden natural: 2207 < 2249 < 10004).
      return ([...(data ?? [])] as Row[]).sort(cmpFactura);
    },
  });
  // La búsqueda se aplica aquí para comparar NCF, RNC y número de factura sin espacios ni guiones.
  const rows = useMemo(() => {
    const busqueda = prepararBusqueda(fProveedor);
    return (rowsRaw as Row[]).filter((r: any) => coincideFila(busqueda, { textos: [r.proveedor_nombre], identificadores: [r.ncf_proveedor, r.proveedor_rnc, r.numero_factura] }));
  }, [rowsRaw, fProveedor]);
  const hayConvertir = useMemo(() => rows.some((r) => r.estado === "pagado" && !r.gasto_operativo_id), [rows]);
  const cuentaEditada: Row | null = editingId ? ((rows as Row[]).find((r) => r.id === editingId) ?? null) : null;

  const { data: gastosExp = [] } = useQuery({
    queryKey: ["cxp-gastos-exp"],
    queryFn: async () => {
      const { data } = await supabase
        .from("gastos")
        .select("id, concepto, monto, fecha, rnc_cedula_proveedor, expediente_id")
        .is("deleted_at" as any, null)
        .order("fecha", { ascending: false }).limit(200);
      return data ?? [];
    },
  });

  const { data: gastosOp = [] } = useQuery({
    queryKey: ["cxp-gastos-op"],
    queryFn: async () => {
      const { data } = await supabase
        .from("gastos_operativos")
        .select("id, concepto, monto, moneda, fecha, rnc_cedula_proveedor")
        .is("eliminado_en" as any, null)
        .order("fecha", { ascending: false }).limit(200);
      return data ?? [];
    },
  });

  // Franja única del diálogo: hay estado de adjunto que mostrar o solo la indicación de escanear.
  const tieneFranjaAdjunto = !!(factura || facturaQuitada || facturaGuardada || cuentaEditada);
  // Texto completo del vínculo elegido, para la ayuda del selector cuando no cabe en media fila.
  const gastoExpSel = (gastosExp as any[]).find((g) => g.id === form.gasto_id);
  const etiquetaGastoExp = gastoExpSel ? `${fmtLocalDate(gastoExpSel.fecha)} · ${gastoExpSel.concepto} · ${fmtMoney(Number(gastoExpSel.monto), "DOP")}` : undefined;
  const gastoOpSel = (gastosOp as any[]).find((g) => g.id === form.gasto_operativo_id);
  const etiquetaGastoOp = gastoOpSel ? `${fmtLocalDate(gastoOpSel.fecha)} · ${gastoOpSel.concepto} · ${fmtMoney(Number(gastoOpSel.monto), gastoOpSel.moneda)}` : undefined;

  const resumen = useMemo(() => {
    const acc: Record<string, number> = {};
    for (const r of rows) {
      if (r.estado === "pagado") continue;
      const pend = Number(r.monto_total || 0) - Number(r.monto_pagado || 0);
      if (pend <= 0) continue;
      acc[r.moneda] = (acc[r.moneda] ?? 0) + pend;
    }
    return acc;
  }, [rows]);

  const resumenPagado = useMemo(() => {
    const acc: Record<string, number> = {};
    for (const r of rows) {
      const pag = Number(r.monto_pagado || 0);
      if (pag <= 0) continue;
      acc[r.moneda] = (acc[r.moneda] ?? 0) + pag;
    }
    return acc;
  }, [rows]);

  const resumenCategoriaCxp = useMemo(() => {
    const map = new Map<string, { categoria: CategoriaCxp; moneda: Moneda; total: number; saldo: number; count: number }>();
    for (const r of rows) {
      const cat = r.categoria ?? "otros";
      const key = `${cat}::${r.moneda}`;
      const cur = map.get(key) ?? { categoria: cat, moneda: r.moneda, total: 0, saldo: 0, count: 0 };
      const total = Number(r.monto_total || 0);
      const saldo = total - Number(r.monto_pagado || 0);
      cur.total += total;
      cur.saldo += saldo;
      cur.count += 1;
      map.set(key, cur);
    }
    return [...map.values()].sort(
      (a, b) =>
        CATEGORIA_CXP_ORDEN.indexOf(a.categoria) - CATEGORIA_CXP_ORDEN.indexOf(b.categoria) ||
        a.moneda.localeCompare(b.moneda),
    );
  }, [rows]);

  const grupos = useMemo(() => {
    if (agrupar === "ninguna") return [];
    const map = new Map<string, { key: string; label: string; rows: Row[] }>();
    for (const r of rows) {
      const { key, label } = periodoDe(r.fecha_factura, agrupar);
      if (!map.has(key)) map.set(key, { key, label, rows: [] });
      map.get(key)!.rows.push(r);
    }
    return [...map.values()]
      .sort((a, b) => (a.key < b.key ? 1 : a.key > b.key ? -1 : 0))
      .map((g) => {
        const tot: Record<string, { total: number; pagado: number }> = {};
        for (const r of g.rows) {
          const t = (tot[r.moneda] ??= { total: 0, pagado: 0 });
          t.total += Number(r.monto_total || 0);
          t.pagado += Number(r.monto_pagado || 0);
        }
        return { ...g, tot };
      });
  }, [rows, agrupar]);



  const createMut = useMutation({
    mutationFn: async () => {
      const monto = Number(form.monto_total);
      if (!form.proveedor_nombre.trim()) throw new Error("Proveedor requerido");
      if (!isFinite(monto) || monto <= 0) throw new Error("Monto total inválido");
      const { data: u } = await supabase.auth.getUser();
      let expediente_id: string | null = null;
      if (form.gasto_id) {
        const g = gastosExp.find((x: any) => x.id === form.gasto_id);
        expediente_id = (g as any)?.expediente_id ?? null;
      }
      const payload: any = {
        proveedor_nombre: form.proveedor_nombre.trim(),
        proveedor_rnc: form.proveedor_rnc.trim() || null,
        numero_factura: form.numero_factura.trim() || null,
        ncf_proveedor: form.ncf_proveedor.trim() || null,
        categoria: form.categoria,

        monto_total: monto,
        moneda: form.moneda,
        fecha_factura: form.fecha_factura || null,
        fecha_vencimiento: form.fecha_vencimiento || null,
        notas: form.notas.trim() || null,
        gasto_id: form.gasto_id || null,
        gasto_operativo_id: form.gasto_operativo_id || null,
        expediente_id,
        updated_by: u.user?.id ?? null,
      };
      if (factura) {
        payload.lectura_factura = { lectura: factura.lectura, qr: factura.qr, avisos: factura.avisos };
        payload.factura_archivo_sha256 = factura.sha256;
      }
      let cuentaId = editingId;
      if (editingId) {
        const { error } = await (supabase.from as any)("cuentas_por_pagar")
          .update(payload).eq("id", editingId);
        if (error) throw error;
      } else {
        const { data: ins, error } = await (supabase.from as any)("cuentas_por_pagar")
          .insert({ ...payload, created_by: u.user?.id ?? null }).select("id").single();
        if (error) throw error;
        cuentaId = ins.id as string;
      }
      // La cuenta ya está guardada: si el archivo falla, se avisa sin perder la cuenta.
      if (factura && cuentaId) {
        const path = rutaFacturaCxp(cuentaId, nombreArchivoStorage(factura.archivo.name));
        const { error: upErr } = await supabase.storage.from("documentos").upload(path, factura.archivo, { upsert: true, contentType: factura.archivo.type || "application/pdf" });
        if (upErr) return { avisoArchivo: `La cuenta se guardó, pero no se pudo adjuntar la factura: ${upErr.message}` };
        const { error: updErr } = await (supabase.from as any)("cuentas_por_pagar")
          .update({ factura_archivo_path: path, factura_archivo_nombre: factura.archivo.name }).eq("id", cuentaId);
        if (updErr) return { avisoArchivo: `La cuenta se guardó, pero no se pudo anotar la factura adjunta: ${updErr.message}` };
      }
      return { avisoArchivo: null as string | null };
    },
    onSuccess: (res) => {
      toast.success(editingId ? "Cuenta por pagar actualizada" : "Cuenta por pagar creada");
      if (res?.avisoArchivo) toast.warning(res.avisoArchivo, { duration: 12000 });
      setOpenNew(false); setForm(emptyForm); setEditingId(null); setFactura(null); setFacturaGuardada(null); setFacturaQuitada(null);
      qc.invalidateQueries({ queryKey: ["cxp"] });
    },
    onError: (e: any) => toast.error(e.message ?? "Error al guardar"),
  });


  /** Aviso de duplicado (mismo comprobante y proveedor) antes de guardar: avisa, nunca bloquea. */
  const guardarCuenta = async (sinAdjuntoConfirmado = false) => {
    // Se quitó el adjunto de la factura escaneada: se confirma antes de guardar sin ella.
    if (facturaQuitada && !factura && !sinAdjuntoConfirmado) { setConfirmarSinAdjunto(true); return; }
    const ncf = form.ncf_proveedor.trim().toUpperCase();
    if (ncf) {
      const { data, error } = await supabase.from("cuentas_por_pagar")
        .select("id, proveedor_nombre, proveedor_rnc, ncf_proveedor, numero_factura, fecha_factura, monto_total, moneda, estado, factura_archivo_sha256")
        .eq("ncf_proveedor", ncf).order("created_at", { ascending: false }).limit(20);
      if (!error) {
        const dup = duplicadosFactura({ ncf, rnc: form.proveedor_rnc }, (data ?? []) as CuentaExistente[], editingId).porComprobante;
        if (dup.length) { setDupAviso(dup); return; }
      }
    }
    createMut.mutate();
  };

  const payMut = useMutation({
    mutationFn: async ({ row, monto, quitarDisputa }: { row: Row; monto: number; quitarDisputa: boolean }) => {
      if (!isFinite(monto) || monto <= 0) throw new Error("Monto inválido");
      const nuevoPagado = Number(row.monto_pagado || 0) + monto;
      let nuevoEstado: Estado = row.estado;
      if (row.estado === "disputado" && !quitarDisputa) {
        nuevoEstado = "disputado";
      } else if (nuevoPagado >= Number(row.monto_total)) {
        nuevoEstado = "pagado";
      } else if (nuevoPagado > 0) {
        nuevoEstado = "parcial";
      } else {
        nuevoEstado = "pendiente";
      }
      const { data: u } = await supabase.auth.getUser();
      const { error } = await (supabase.from as any)("cuentas_por_pagar")
        .update({ monto_pagado: nuevoPagado, estado: nuevoEstado, updated_by: u.user?.id ?? null })
        .eq("id", row.id);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Pago registrado");
      setPayRow(null); setPayMonto(""); setAskDisputado(false);
      qc.invalidateQueries({ queryKey: ["cxp"] });
    },
    onError: (e: any) => toast.error(e.message ?? "Error al registrar pago"),
  });

  const delMut = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await (supabase.from as any)("cuentas_por_pagar").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Eliminada"); setDelRow(null);
      qc.invalidateQueries({ queryKey: ["cxp"] });
    },
    onError: (e: any) => toast.error(e.message ?? "Error"),
  });

  const handleOpenEdit = (r: Row) => {
    setEditingId(r.id);
    setForm({
      proveedor_nombre: r.proveedor_nombre ?? "",
      proveedor_rnc: r.proveedor_rnc ?? "",
      numero_factura: r.numero_factura ?? "",
      ncf_proveedor: r.ncf_proveedor ?? "",
      categoria: (r.categoria ?? "otros") as CategoriaCxp,
      monto_total: r.monto_total != null ? String(r.monto_total) : "",
      moneda: (r.moneda ?? "DOP") as Moneda,
      fecha_factura: r.fecha_factura ?? "",
      fecha_vencimiento: r.fecha_vencimiento ?? "",
      notas: r.notas ?? "",
      gasto_id: r.gasto_id ?? "",
      gasto_operativo_id: r.gasto_operativo_id ?? "",
    });
    setFactura(null); setFacturaQuitada(null);
    setFacturaGuardada(r.factura_archivo_path ? { path: r.factura_archivo_path, nombre: r.factura_archivo_nombre } : null);
    setOpenNew(true);
  };

  const handleOpenPay = (r: Row) => {
    setPayRow(r); setPayMonto(""); setAskDisputado(false);
  };

  const submitPay = () => {
    if (!payRow) return;
    const monto = Number(payMonto);
    if (payRow.estado === "disputado" && !askDisputado) {
      setAskDisputado(true);
      return;
    }
    payMut.mutate({ row: payRow, monto, quitarDisputa: askDisputado });
  };

  const renderRow = (r: Row) => {
    const saldo = Number(r.monto_total || 0) - Number(r.monto_pagado || 0);
    return (
      <tr key={r.id} className="cxp-fila">
        <td className="cxp-col-proveedor">
          <div className="line-clamp-2 min-w-[140px] font-medium" title={r.proveedor_nombre}>{r.proveedor_nombre}</div>
          {r.notas && <div className="max-w-[160px] truncate text-[11px] text-muted-foreground" title={r.notas}>{r.notas}</div>}
        </td>
        {ver.has("rnc") && <td className="tabular-nums">{r.proveedor_rnc || "—"}</td>}
        {ver.has("numero_factura") && <td className="tabular-nums">{r.numero_factura || "—"}</td>}
        {ver.has("ncf") && <td className="tabular-nums">{r.ncf_proveedor || "—"}</td>}
        {ver.has("categoria") && <td><Badge variant="outline">{CATEGORIA_CXP_LABEL[r.categoria]}</Badge></td>}
        {ver.has("total") && <td className="text-right tabular-nums">{fmtMoney(Number(r.monto_total), r.moneda)}</td>}
        {ver.has("pagado") && <td className="text-right tabular-nums">{fmtMoney(Number(r.monto_pagado), r.moneda)}</td>}
        {ver.has("saldo") && <td className="text-right tabular-nums font-medium">{fmtMoney(saldo, r.moneda)}</td>}
        {ver.has("fecha") && <td>{fmtLocalDate(r.fecha_factura)}</td>}
        {ver.has("vencimiento") && <td><VencimientoBadge fecha={r.fecha_vencimiento} estado={r.estado} /></td>}
        {ver.has("estado") && <td><EstadoBadge e={r.estado} /></td>}
        <td className="cxp-col-acciones">
          <div className="flex items-center gap-1">
            <Button size="sm" variant="outline" className="h-7 w-7 shrink-0 p-0" onClick={() => handleOpenEdit(r)} title="Editar" aria-label="Editar">
              <Pencil className="h-3.5 w-3.5" aria-hidden />
            </Button>
            {r.factura_archivo_path ? (
              <DocumentoPreviewButton path={r.factura_archivo_path} variant="outline" size="sm" title="Ver factura"
                className="relative h-7 w-7 shrink-0 border-primary/50 bg-primary/10 p-0 text-primary hover:bg-primary/20 hover:text-primary"
                nombreOriginal={r.factura_archivo_nombre} tipoDocumento="Factura de proveedor" referencia={r.ncf_proveedor ?? r.numero_factura ?? r.proveedor_nombre}
                accionesPie={(cerrar) => puedeAdjuntar ? (
                  <AdjuntarFacturaCxpButton cuenta={r} onAdjuntada={() => { cerrar(); qc.invalidateQueries({ queryKey: ["cxp"] }); }} />
                ) : null}>
                <Paperclip className="h-4 w-4" aria-hidden /><span className="sr-only">Ver factura</span>
              </DocumentoPreviewButton>
            ) : puedeAdjuntar ? (
              <AdjuntarFacturaCxpButton cuenta={r} modo="icono" onAdjuntada={() => qc.invalidateQueries({ queryKey: ["cxp"] })} />
            ) : (
              <span className="h-7 w-7 shrink-0" aria-hidden />
            )}
            <Button size="sm" variant="outline" className="h-7 min-w-[62px] shrink-0 px-2 text-xs" onClick={() => handleOpenPay(r)} disabled={r.estado === "pagado"}>
              <CreditCard className="h-3.5 w-3.5 mr-1" aria-hidden /> Pago
            </Button>
            <Button size="sm" variant="ghost" className="h-7 w-7 shrink-0 p-0" onClick={() => setDelRow(r)} title="Eliminar" aria-label="Eliminar">
              <Trash2 className="h-3.5 w-3.5" aria-hidden />
            </Button>
            {r.estado === "pagado" && !r.gasto_operativo_id ? (
              <Button size="sm" variant="outline" className="h-7 w-7 shrink-0 p-0" onClick={() => setConvRow(r)} title="Convertir a Gasto Operativo" aria-label="Convertir a Gasto Operativo">
                <FileOutput className="h-3.5 w-3.5" aria-hidden />
              </Button>
            ) : hayConvertir ? (
              <span className="h-7 w-7 shrink-0" aria-hidden />
            ) : null}
          </div>
        </td>
      </tr>
    );
  };


  return (
    <div className="cxp-pagina">
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <MarcoEncabezado>
          <h1 className="text-2xl font-semibold tracking-tight">Cuentas por Pagar</h1>
          <p className="text-sm text-muted-foreground">Pagos pendientes a proveedores, transportistas y agentes en el exterior.</p>
        </MarcoEncabezado>
        <Button onClick={() => { setEditingId(null); setForm(emptyForm); setFactura(null); setFacturaQuitada(null); setFacturaGuardada(null); setOpenNew(true); }}><Plus className="h-4 w-4 mr-1" /> Nueva cuenta por pagar</Button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        <Card>
          <CardHeader className="p-4 pb-2">
            <CardTitle className="text-sm">Total pendiente por pagar <span className="text-xs font-normal text-muted-foreground">— suma de saldos abiertos, por moneda</span></CardTitle>
          </CardHeader>
          <CardContent className="p-4 pt-1">
            {Object.keys(resumen).length === 0 ? (
              <p className="text-sm text-muted-foreground">Sin saldos pendientes.</p>
            ) : (
              <div className="flex gap-6 flex-wrap">
                {Object.entries(resumen).map(([m, v]) => (
                  <div key={m}>
                    <div className="text-xs text-muted-foreground">{m}</div>
                    <div className="text-lg font-semibold tabular-nums">{fmtMoney(v, m)}</div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="p-4 pb-2">
            <CardTitle className="text-sm">Total pagado <span className="text-xs font-normal text-muted-foreground">— suma de pagos registrados, por moneda</span></CardTitle>
          </CardHeader>
          <CardContent className="p-4 pt-1">
            {Object.keys(resumenPagado).length === 0 ? (
              <p className="text-sm text-muted-foreground">Sin pagos registrados.</p>
            ) : (
              <div className="flex gap-6 flex-wrap">
                {Object.entries(resumenPagado).map(([m, v]) => (
                  <div key={m}>
                    <div className="text-xs text-muted-foreground">{m}</div>
                    <div className="text-lg font-semibold tabular-nums">{fmtMoney(v, m)}</div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

      {resumenCategoriaCxp.length > 0 && (
        <Card className={resumenCatOpen ? "md:col-span-3" : undefined}>
          <CardHeader className="p-4 pb-2">
            <button
              type="button"
              className="flex items-center gap-2 w-full text-left"
              onClick={() => setResumenCatOpen((v) => !v)}
              title={resumenCatOpen ? "Ocultar resumen por categoría" : "Mostrar resumen por categoría"}
            >
              {resumenCatOpen ? <ChevronDown className="h-4 w-4 shrink-0" /> : <ChevronRight className="h-4 w-4 shrink-0" />}
              <span>
                <span className="block text-sm font-semibold">Resumen por categoría</span>
                <span className="block text-xs text-muted-foreground">Total y saldo pendiente por categoría y moneda.</span>
              </span>
            </button>
          </CardHeader>
          {resumenCatOpen && (
            <CardContent className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 p-4 pt-0">
              {CATEGORIA_CXP_ORDEN.map((cat) => {
                const grupos = resumenCategoriaCxp.filter((g) => g.categoria === cat);
                if (grupos.length === 0) return null;
                const totalCount = grupos.reduce((acc, g) => acc + g.count, 0);
                return (
                  <div key={cat} className="rounded-lg border bg-muted/30 p-3">
                    <div className="text-xs text-muted-foreground">{CATEGORIA_CXP_LABEL[cat]}</div>
                    <div className="flex flex-col gap-1 mt-1">
                      {grupos.map((g) => (
                        <div key={g.moneda} className="flex justify-between items-center gap-2">
                          <span className="text-base font-semibold tabular-nums">{fmtMoney(g.total, g.moneda)}</span>
                          <span className="text-xs text-muted-foreground whitespace-nowrap">Saldo {fmtMoney(g.saldo, g.moneda)}</span>
                        </div>
                      ))}
                    </div>
                    <div className="text-xs text-muted-foreground mt-1">
                      {totalCount} cuenta{totalCount === 1 ? "" : "s"}
                    </div>
                  </div>
                );
              })}
            </CardContent>
          )}
        </Card>
      )}

      </div>

      <Card className="cxp-tabla-tarjeta">
        <CardHeader className="p-4 pb-2">
          <div className="flex flex-wrap gap-3 items-end">
            <div className="min-w-[160px]">
              <Label className="text-xs">Estado</Label>
              <Select value={fEstado} onValueChange={setFEstado}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="todos">Todos</SelectItem>
                  <SelectItem value="pendiente">Pendiente</SelectItem>
                  <SelectItem value="parcial">Parcial</SelectItem>
                  <SelectItem value="pagado">Pagado</SelectItem>
                  <SelectItem value="disputado">Disputado</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="min-w-[120px]">
              <Label className="text-xs">Moneda</Label>
              <Select value={fMoneda} onValueChange={setFMoneda}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="todas">Todas</SelectItem>
                  <SelectItem value="DOP">DOP</SelectItem>
                  <SelectItem value="USD">USD</SelectItem>
                  <SelectItem value="EUR">EUR</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="min-w-[180px]">
              <Label className="text-xs">Categoría</Label>
              <Select value={fCategoria} onValueChange={(v) => setFCategoria(v as CategoriaCxp | "todas")}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="todas">Todas las categorías</SelectItem>
                  {CATEGORIA_CXP_ORDEN.map((c) => (
                    <SelectItem key={c} value={c}>{CATEGORIA_CXP_LABEL[c]}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="min-w-[150px]">
              <Label className="text-xs">Agrupar por</Label>
              <Select value={agrupar} onValueChange={(v) => setAgrupar(v as Agrupacion)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="ninguna">Sin agrupar</SelectItem>
                  <SelectItem value="semana">Semana</SelectItem>
                  <SelectItem value="mes">Mes</SelectItem>
                  <SelectItem value="anio">Año</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="flex-1 min-w-[200px]">
              <Label className="text-xs">Proveedor</Label>
              <SearchInput value={fProveedor} onValueChange={setFProveedor} placeholder="Buscar proveedor, NCF, RNC o factura…" />
            </div>
            <ColumnasCxpMenu {...columnas} />
          </div>
        </CardHeader>
        <CardContent className="cxp-tabla-contenido p-0">
          <div className="cxp-tabla-zona" data-testid="cxp-tabla-zona">
            <table className="cxp-tabla">
              <thead className="sticky-table-header text-xs uppercase text-muted-foreground">
                <tr>
                  <th className="text-left">Proveedor</th>
                  {ver.has("rnc") && <th className="text-left">RNC</th>}
                  {ver.has("numero_factura") && <th className="text-left">No. factura</th>}
                  {ver.has("ncf") && <th className="text-left">NCF</th>}
                  {ver.has("categoria") && <th className="text-left">Categoría</th>}
                  {ver.has("total") && <th className="text-right">Total</th>}
                  {ver.has("pagado") && <th className="text-right">Pagado</th>}
                  {ver.has("saldo") && <th className="text-right">Saldo</th>}
                  {ver.has("fecha") && <th className="text-left" title="Fecha de factura">Factura</th>}
                  {ver.has("vencimiento") && <th className="text-left">Vencimiento</th>}
                  {ver.has("estado") && <th className="text-left">Estado</th>}
                  <th className="cxp-col-acciones text-left">Acciones</th>
                </tr>
              </thead>
              <tbody>
                {isLoading && (
                  <tr><td colSpan={totalColumnas} className="cxp-vacio text-muted-foreground">Cargando…</td></tr>
                )}
                {!isLoading && rows.length === 0 && (
                  <tr><td colSpan={totalColumnas} className="cxp-vacio text-muted-foreground"><ListadoSinResultados busqueda={fProveedor} filtrosActivos={fEstado !== "todos" || fMoneda !== "todas" || fCategoria !== "todas"} onLimpiarBusqueda={() => setFProveedor("")} onLimpiarFiltros={() => { setFEstado("todos"); setFMoneda("todas"); setFCategoria("todas"); }} mensajeVacio="Sin cuentas por pagar." /></td></tr>
                )}
                {!isLoading && agrupar === "ninguna" && rows.map((r) => renderRow(r))}
                {!isLoading && agrupar !== "ninguna" && grupos.map((g) => {
                  const abierto = !colapsados[g.key];
                  return (
                    <Fragment key={g.key}>
                      <tr className="cxp-grupo">
                        <td colSpan={totalColumnas}>
                          <button
                            type="button"
                            className="cxp-grupo-boton flex items-center justify-between gap-4 text-left"
                            onClick={() => setColapsados((c) => ({ ...c, [g.key]: !!abierto }))}
                          >
                            <span className="flex items-center gap-2 font-semibold">
                              {abierto ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
                              {g.label}
                              <span className="text-xs font-normal text-muted-foreground">({g.rows.length})</span>
                            </span>
                            <span className="flex flex-wrap justify-end gap-4 text-xs tabular-nums">
                              {Object.entries(g.tot).map(([m, t]) => (
                                <span key={m} className="flex gap-3">
                                  <span className="text-muted-foreground">Total: <span className="text-foreground font-medium">{fmtMoney(t.total, m)}</span></span>
                                  <span className="text-muted-foreground">Pagado: <span className="text-foreground font-medium">{fmtMoney(t.pagado, m)}</span></span>
                                  <span className="text-muted-foreground">Saldo: <span className="text-foreground font-medium">{fmtMoney(t.total - t.pagado, m)}</span></span>
                                </span>
                              ))}
                            </span>
                          </button>
                        </td>
                      </tr>
                      {abierto && g.rows.map((r) => renderRow(r))}
                    </Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      {/* Nueva / editar cuenta */}
      <Dialog open={openNew} onOpenChange={(o) => { setOpenNew(o); if (!o) { setEditingId(null); setForm(emptyForm); setFactura(null); setFacturaGuardada(null); setFacturaQuitada(null); } }}>
        <DialogContent fijo data-testid="cxp-dialogo-cuenta" className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>{editingId ? "Editar cuenta por pagar" : "Nueva cuenta por pagar"}</DialogTitle>
            <DialogDescription>
              {editingId
                ? "Modifica los datos de la cuenta por pagar. El estado se controla desde “Registrar pago”."
                : "Registro manual de un pago pendiente a un proveedor."}
            </DialogDescription>
          </DialogHeader>
          <DialogBody data-testid="cxp-dialogo-cuerpo" className="grid grid-cols-2 content-start gap-3">
            {/* Una sola franja: estado del adjunto (o la indicación de escanear) y el botón de escaneo. */}
            <div className={`col-span-2 flex min-w-0 flex-wrap items-center gap-2 rounded-md border px-3 py-2 text-xs ${!factura && facturaQuitada ? "border-amber-300 bg-amber-50 text-amber-900 dark:bg-amber-950/30 dark:text-amber-200" : "bg-muted/20"}`}>
              {tieneFranjaAdjunto ? (
                <div data-testid="cxp-factura-adjunta" className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
                <Paperclip className="h-3.5 w-3.5 shrink-0 text-muted-foreground" aria-hidden />
                {factura ? (
                  <>
                    <span className="min-w-[15rem] flex-1 truncate" title={factura.archivo.name}>
                      Se adjuntará la factura ({factura.archivo.name}) al guardar{facturaGuardada ? "; reemplaza a la actual" : ""}
                    </span>
                    <Button type="button" variant="link" size="sm" className="h-auto shrink-0 p-0 text-xs font-normal text-muted-foreground"
                      onClick={() => { setFacturaQuitada(factura); setFactura(null); }}>Quitar adjunto</Button>
                  </>
                ) : facturaQuitada ? (
                  <>
                    <span className="min-w-0 flex-1" title={facturaQuitada.archivo.name}>
                      Quitaste el adjunto: la cuenta se guardará sin la factura{facturaGuardada ? " nueva (queda la actual)" : ""}.
                    </span>
                    <Button type="button" variant="outline" size="sm" onClick={() => { setFactura(facturaQuitada); setFacturaQuitada(null); }}>Volver a adjuntar</Button>
                  </>
                ) : facturaGuardada ? (
                  <>
                    <span className="min-w-[15rem] flex-1 truncate" title={facturaGuardada.nombre ?? undefined}>Factura adjunta: {facturaGuardada.nombre ?? "archivo"}</span>
                    <DocumentoPreviewButton path={facturaGuardada.path} nombreOriginal={facturaGuardada.nombre} tipoDocumento="Factura de proveedor" referencia={form.ncf_proveedor || form.proveedor_nombre} label="Ver" />
                    {cuentaEditada && puedeAdjuntar && (
                      <AdjuntarFacturaCxpButton cuenta={{ ...cuentaEditada, factura_archivo_path: facturaGuardada.path }}
                        onAdjuntada={(a) => { setFacturaGuardada(a); qc.invalidateQueries({ queryKey: ["cxp"] }); }} />
                    )}
                  </>
                ) : cuentaEditada ? (
                  <>
                    <span className="min-w-0 flex-1">Esta cuenta no tiene la factura adjunta.</span>
                    {puedeAdjuntar
                      ? <AdjuntarFacturaCxpButton cuenta={cuentaEditada} onAdjuntada={(a) => { setFacturaGuardada(a); qc.invalidateQueries({ queryKey: ["cxp"] }); }} />
                      : <span className="text-muted-foreground">Tu rol no permite adjuntar archivos.</span>}
                  </>
                ) : null}
                </div>
              ) : (
                <span className="min-w-0 flex-1 text-muted-foreground">
                  Escanea la factura del proveedor y edita los datos antes de guardar.
                </span>
              )}
              <EscanearFacturaCxpButton
                excluirId={editingId}
                onExtracted={(d) => {
                  const l = d.lectura;
                  setFactura(d); setFacturaQuitada(null);
                  setForm((f) => ({
                    ...f,
                    proveedor_nombre: d.proveedorNombre ?? l.proveedor_nombre ?? f.proveedor_nombre,
                    proveedor_rnc: l.proveedor_rnc ?? f.proveedor_rnc,
                    numero_factura: l.numero_factura ?? f.numero_factura,
                    ncf_proveedor: l.ncf_proveedor ?? f.ncf_proveedor,
                    fecha_factura: l.fecha_factura ?? f.fecha_factura,
                    monto_total: l.monto_total !== null ? String(l.monto_total) : f.monto_total,
                    moneda: l.moneda ?? f.moneda,
                    // Solo llenan campos vacíos: nunca pisan lo que ya está escrito.
                    fecha_vencimiento: f.fecha_vencimiento || l.fecha_vencimiento || "",
                    notas: f.notas.trim() ? f.notas : notasDesdeLectura(l),
                    categoria: "transportes" as CategoriaCxp,
                  }));
                }}
              />
            </div>
            <div className="col-span-2">
              <Label>Proveedor *</Label>
              <Input value={form.proveedor_nombre} onChange={(e) => setForm({ ...form, proveedor_nombre: e.target.value })} />
            </div>
            <div>
              <Label>RNC / Cédula</Label>
              <Input value={form.proveedor_rnc} onChange={(e) => setForm({ ...form, proveedor_rnc: e.target.value })} />
            </div>
            <div>
              <Label>No. de factura</Label>
              <Input value={form.numero_factura} onChange={(e) => setForm({ ...form, numero_factura: e.target.value })} />
            </div>
            <div>
              <Label>NCF del proveedor</Label>
              <Input value={form.ncf_proveedor} onChange={(e) => setForm({ ...form, ncf_proveedor: e.target.value.toUpperCase() })} />
            </div>
            <div>
              <Label>Categoría</Label>
              <Select value={form.categoria} onValueChange={(v) => setForm({ ...form, categoria: v as CategoriaCxp })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {CATEGORIA_CXP_ORDEN.map((c) => (
                    <SelectItem key={c} value={c}>{CATEGORIA_CXP_LABEL[c]}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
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
            <div>
              <Label htmlFor="cxp-monto-total">Monto total *</Label>
              {/* Formato solo de pantalla: el borrador conserva dígitos y punto, sin comas. */}
              <NumericFormat customInput={Input} id="cxp-monto-total" type="text" inputMode="decimal" className="tabular-nums"
                value={form.monto_total} valueIsNumericString thousandSeparator="," decimalSeparator="."
                decimalScale={2} fixedDecimalScale allowNegative={false}
                onValueChange={(v, src) => { if (src.source === "event") setForm((f) => ({ ...f, monto_total: v.value })); }} />
            </div>
            <div>
              <Label>Fecha factura</Label>
              <Input type="date" value={form.fecha_factura} onChange={(e) => setForm({ ...form, fecha_factura: e.target.value })} />
            </div>
            <div>
              <Label>Fecha vencimiento</Label>
              <Input type="date" value={form.fecha_vencimiento} onChange={(e) => setForm({ ...form, fecha_vencimiento: e.target.value })} />
            </div>
            <div className="min-w-0">
              <Label>Vincular a gasto de expediente (opcional)</Label>
              <Select value={form.gasto_id || "none"} onValueChange={(v) => setForm({ ...form, gasto_id: v === "none" ? "" : v })}>
                <SelectTrigger className="w-full min-w-0 [&>span]:min-w-0 [&>span]:truncate [&>svg]:shrink-0" title={etiquetaGastoExp}><SelectValue placeholder="Sin vínculo" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">Sin vínculo</SelectItem>
                  {gastosExp.map((g: any) => (
                    <SelectItem key={g.id} value={g.id}>
                      {fmtLocalDate(g.fecha)} · {g.concepto} · {fmtMoney(Number(g.monto), "DOP")}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="min-w-0">
              <Label>Vincular a gasto operativo (opcional)</Label>
              <Select value={form.gasto_operativo_id || "none"} onValueChange={(v) => setForm({ ...form, gasto_operativo_id: v === "none" ? "" : v })}>
                <SelectTrigger className="w-full min-w-0 [&>span]:min-w-0 [&>span]:truncate [&>svg]:shrink-0" title={etiquetaGastoOp}><SelectValue placeholder="Sin vínculo" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">Sin vínculo</SelectItem>
                  {gastosOp.map((g: any) => (
                    <SelectItem key={g.id} value={g.id}>
                      {fmtLocalDate(g.fecha)} · {g.concepto} · {fmtMoney(Number(g.monto), g.moneda)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="col-span-2">
              <Label htmlFor="cxp-notas">Notas</Label>
              <Textarea id="cxp-notas" rows={3} className="min-h-0 resize-none overflow-y-auto" value={form.notas} onChange={(e) => setForm({ ...form, notas: e.target.value })} />
            </div>
          </DialogBody>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpenNew(false)}>Cancelar</Button>
            <Button onClick={() => void guardarCuenta()} disabled={createMut.isPending}>Guardar</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Se quitó el adjunto de la factura escaneada: confirmar antes de guardar sin ella */}
      <AlertDialog open={confirmarSinAdjunto} onOpenChange={setConfirmarSinAdjunto}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Vas a guardar sin la factura adjunta</AlertDialogTitle>
            <AlertDialogDescription>
              Quitaste el adjunto «{facturaQuitada?.archivo.name}». Si guardas así, la cuenta queda sin {facturaGuardada ? "la factura nueva (conserva la actual)" : "el archivo de la factura"}.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Revisar</AlertDialogCancel>
            <Button variant="outline" onClick={() => { setConfirmarSinAdjunto(false); void guardarCuenta(true); }}>Guardar sin factura</Button>
            <AlertDialogAction onClick={() => { setFactura(facturaQuitada); setFacturaQuitada(null); }}>Volver a adjuntar</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Aviso de duplicado al guardar: informa y deja continuar */}
      <AlertDialog open={!!dupAviso} onOpenChange={(o) => { if (!o) setDupAviso(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Ya existe una cuenta con este comprobante</AlertDialogTitle>
            <AlertDialogDescription asChild>
              <div className="space-y-2 text-sm">
                <p>El comprobante {form.ncf_proveedor.trim().toUpperCase()} de este proveedor ya está registrado:</p>
                <ul className="list-disc space-y-0.5 pl-5">
                  {(dupAviso ?? []).map((e) => (
                    <li key={e.id}>{e.proveedor_nombre} · {fmtLocalDate(e.fecha_factura)} · {fmtMoney(Number(e.monto_total), e.moneda)} · {ESTADO_LABEL[e.estado as Estado] ?? e.estado}</li>
                  ))}
                </ul>
                <p>Es solo un aviso. Guarda de todos modos únicamente si es una corrección o una factura distinta.</p>
              </div>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Revisar</AlertDialogCancel>
            <AlertDialogAction onClick={() => { setDupAviso(null); createMut.mutate(); }}>Guardar de todos modos</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Registrar pago */}
      <Dialog open={!!payRow} onOpenChange={(o) => { if (!o) { setPayRow(null); setAskDisputado(false); setPayMonto(""); } }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Registrar pago</DialogTitle>
            {payRow && (
              <DialogDescription>
                {payRow.proveedor_nombre} · Saldo: {fmtMoney(Number(payRow.monto_total) - Number(payRow.monto_pagado), payRow.moneda)}
              </DialogDescription>
            )}
          </DialogHeader>
          <div className="space-y-3">
            <div>
              <Label>Monto ({payRow?.moneda})</Label>
              <Input type="number" step="0.01" value={payMonto} onChange={(e) => setPayMonto(e.target.value)} autoFocus />
            </div>
            {payRow?.estado === "disputado" && askDisputado && (
              <div className="rounded-md border border-amber-300 bg-amber-50 p-3 text-sm">
                Esta cuenta está marcada como <strong>disputada</strong>. ¿Deseas quitar ese estado al registrar el pago?
                <div className="flex gap-2 mt-2">
                  <Button size="sm" variant="outline" onClick={() => {
                    payMut.mutate({ row: payRow!, monto: Number(payMonto), quitarDisputa: false });
                  }}>Mantener disputado</Button>
                  <Button size="sm" onClick={() => {
                    payMut.mutate({ row: payRow!, monto: Number(payMonto), quitarDisputa: true });
                  }}>Quitar disputa</Button>
                </div>
              </div>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => { setPayRow(null); setAskDisputado(false); }}>Cancelar</Button>
            {!(payRow?.estado === "disputado" && askDisputado) && (
              <Button onClick={submitPay} disabled={payMut.isPending}>Registrar</Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!delRow} onOpenChange={(o) => { if (!o) setDelRow(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Eliminar cuenta por pagar</AlertDialogTitle>
            <AlertDialogDescription>
              Esta acción no se puede deshacer. Solo administradores pueden eliminar.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={() => delRow && delMut.mutate(delRow.id)}>Eliminar</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {convRow && (
        <ConvertirGastoDialog
          row={convRow}
          onClose={() => setConvRow(null)}
          onDone={() => { setConvRow(null); qc.invalidateQueries({ queryKey: ["cxp"] }); qc.invalidateQueries({ queryKey: ["cxp-gastos-op"] }); }}
        />
      )}
    </div>
  );
}

type TipoId = "RNC" | "CEDULA" | "PASAPORTE";
type FormaPago = "efectivo" | "cheque_transferencia" | "tarjeta" | "credito" | "permuta" | "nota_credito" | "mixto";
type Categoria = "nomina" | "gastos_menores_ncf" | "gastos_financieros_ncf" | "pago_transportes_ncf" | "compras_ncf" | "otros";

const CATEGORIA_LABEL: Record<Categoria, string> = {
  nomina: "Nómina",
  gastos_menores_ncf: "Gastos Menores NCF",
  gastos_financieros_ncf: "Gastos Financieros NCF",
  pago_transportes_ncf: "Pago Transportes NCF",
  compras_ncf: "Compras con NCF",
  otros: "Otros",
};
const CATEGORIA_ORDEN: Categoria[] = ["nomina", "gastos_menores_ncf", "gastos_financieros_ncf", "pago_transportes_ncf", "compras_ncf", "otros"];

function ConvertirGastoDialog({ row, onClose, onDone }: { row: Row; onClose: () => void; onDone: () => void }) {
  const [form, setForm] = useState({
    concepto: `Pago a ${row.proveedor_nombre}`,
    categoria: "pago_transportes_ncf" as Categoria,
    fecha: row.fecha_factura ?? new Date().toISOString().slice(0, 10),
    monto: String(row.monto_total ?? 0),
    moneda: (row.moneda ?? "DOP") as Moneda,
    es_recurrente: false,
    notas: "",
    rnc_cedula_proveedor: row.proveedor_rnc ?? "",
    tipo_id_proveedor: "" as "" | TipoId,
    ncf_proveedor: (row.ncf_proveedor ?? "").trim(),
    tipo_bienes_servicios: "" as string,
    monto_facturado_bienes: "0",
    monto_facturado_servicios: String(row.monto_total ?? 0),
    itbis_facturado: "0",
    itbis_retenido: "0",
    isr_retenido: "0",
    forma_pago: "" as "" | FormaPago,
  });

  const save = useMutation({
    mutationFn: async () => {
      if (!form.concepto.trim()) throw new Error("Concepto requerido");
      if (!form.fecha) throw new Error("Fecha requerida");
      const monto = Number(form.monto);
      if (!isFinite(monto) || monto < 0) throw new Error("Monto inválido");
      const { data: u } = await supabase.auth.getUser();
      const servicios = Number(form.monto_facturado_servicios || 0);
      const bienes = Number(form.monto_facturado_bienes || 0);
      const itbis = Number(form.itbis_facturado || 0);
      const { data: ins, error } = await supabase.from("gastos_operativos").insert({
        concepto: form.concepto.trim(),
        categoria: form.categoria,
        fecha: form.fecha,
        monto,
        moneda: form.moneda,
        es_recurrente: form.es_recurrente,
        notas: form.notas.trim() || null,
        rnc_cedula_proveedor: form.rnc_cedula_proveedor.trim() || null,
        tipo_id_proveedor: form.tipo_id_proveedor || null,
        ncf_proveedor: form.ncf_proveedor.trim() || null,
        tipo_bienes_servicios: form.tipo_bienes_servicios ? Number(form.tipo_bienes_servicios) : null,
        monto_facturado_bienes: bienes,
        monto_facturado_servicios: servicios,
        monto_facturado: servicios + bienes + itbis,
        itbis_facturado: itbis,
        itbis_retenido: Number(form.itbis_retenido || 0),
        isr_retenido: Number(form.isr_retenido || 0),
        forma_pago: form.forma_pago || null,
        created_by: u.user?.id ?? null,
      } as any).select("id").single();
      if (error) throw error;
      const { error: upErr } = await (supabase.from as any)("cuentas_por_pagar")
        .update({ gasto_operativo_id: ins.id, updated_by: u.user?.id ?? null })
        .eq("id", row.id);
      if (upErr) throw upErr;
    },
    onSuccess: () => { toast.success("Cuenta por pagar convertida a gasto operativo"); onDone(); },
    onError: (e: any) => toast.error(e.message ?? "Error al convertir"),
  });

  const set = (k: string, v: any) => setForm((p) => ({ ...p, [k]: v }));

  return (
    <Dialog open onOpenChange={(o) => { if (!o) onClose(); }}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Convertir a Gasto Operativo</DialogTitle>
          <DialogDescription>
            {row.proveedor_nombre} · {fmtMoney(Number(row.monto_total), row.moneda)}
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          <div>
            <Label>Concepto</Label>
            <Input value={form.concepto} onChange={(e) => set("concepto", e.target.value)} />
          </div>
          <div>
            <Label>Categoría</Label>
            <Select value={form.categoria} onValueChange={(v) => set("categoria", v)}>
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
              <Input type="number" step="0.01" value={form.monto} onChange={(e) => set("monto", e.target.value)} />
            </div>
            <div>
              <Label>Moneda</Label>
              <Select value={form.moneda} onValueChange={(v) => set("moneda", v)}>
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
            <Input type="date" value={form.fecha} onChange={(e) => set("fecha", e.target.value)} />
          </div>
          <label className="flex items-center gap-2">
            <Checkbox checked={form.es_recurrente} onCheckedChange={(v) => set("es_recurrente", !!v)} />
            <span className="text-sm">Es recurrente (se repite cada mes)</span>
          </label>
          <div>
            <Label>Notas</Label>
            <Textarea rows={2} value={form.notas} onChange={(e) => set("notas", e.target.value)} />
          </div>

          <fieldset className="border rounded-md p-3 space-y-3">
            <legend className="text-sm font-semibold px-1">Datos fiscales del proveedor (606)</legend>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>Tipo de ID</Label>
                <Select value={form.tipo_id_proveedor} onValueChange={(v) => set("tipo_id_proveedor", v)}>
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
                <Input value={form.rnc_cedula_proveedor} onChange={(e) => set("rnc_cedula_proveedor", e.target.value)} placeholder="9 u 11 dígitos" />
              </div>
              <div>
                <Label>NCF</Label>
                <Input value={form.ncf_proveedor} onChange={(e) => set("ncf_proveedor", e.target.value)} placeholder="11 o 13 caracteres" />
              </div>
              <div>
                <Label>Tipo bienes / servicios</Label>
                <Select value={form.tipo_bienes_servicios} onValueChange={(v) => set("tipo_bienes_servicios", v)}>
                  <SelectTrigger><SelectValue placeholder="—" /></SelectTrigger>
                  <SelectContent>
                    {TIPOS_BIENES_SERVICIOS.map((o) => <SelectItem key={o.v} value={String(o.v)}>{o.l}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>Monto facturado servicios</Label>
                <Input type="number" step="0.01" value={form.monto_facturado_servicios} onChange={(e) => set("monto_facturado_servicios", e.target.value)} />
              </div>
              <div>
                <Label>Monto facturado bienes</Label>
                <Input type="number" step="0.01" value={form.monto_facturado_bienes} onChange={(e) => set("monto_facturado_bienes", e.target.value)} />
              </div>
              <div>
                <Label>ITBIS facturado</Label>
                <Input type="number" step="0.01" value={form.itbis_facturado} onChange={(e) => set("itbis_facturado", e.target.value)} />
              </div>
              <div>
                <Label>ITBIS retenido</Label>
                <Input type="number" step="0.01" value={form.itbis_retenido} onChange={(e) => set("itbis_retenido", e.target.value)} />
              </div>
              <div>
                <Label>ISR retenido</Label>
                <Input type="number" step="0.01" value={form.isr_retenido} onChange={(e) => set("isr_retenido", e.target.value)} />
              </div>
              <div>
                <Label>Forma de pago</Label>
                <Select value={form.forma_pago} onValueChange={(v) => set("forma_pago", v)}>
                  <SelectTrigger><SelectValue placeholder="—" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="efectivo">Efectivo</SelectItem>
                    <SelectItem value="cheque_transferencia">Cheque / Transferencia</SelectItem>
                    <SelectItem value="tarjeta">Tarjeta de Crédito</SelectItem>
                    <SelectItem value="credito">Crédito</SelectItem>
                    <SelectItem value="permuta">Permuta</SelectItem>
                    <SelectItem value="nota_credito">Nota de Crédito</SelectItem>
                    <SelectItem value="mixto">Mixto</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
          </fieldset>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancelar</Button>
          <Button onClick={() => save.mutate()} disabled={save.isPending}>Convertir</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
