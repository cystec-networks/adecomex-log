import { coincideFila, prepararBusqueda } from "@/lib/busqueda-identificadores";
import { SearchInput, ListadoSinResultados } from "@/components/busqueda";
import { leerTodasLasFilas } from "@/lib/lectura-completa";
import { contarEcfSinVinculo } from "@/lib/facturacion-sin-vinculo";
import { usuarioRuta } from "@/lib/sesion-verificacion";
import { MarcoEncabezado } from "@/components/marco-comun";
import { DocumentoGeneradoVistaPrevia } from "@/components/documento-vista-previa";
import { createFileRoute, redirect, Link } from "@tanstack/react-router";
import { z } from "zod";
import { useEffect, useMemo, useRef, useState } from "react";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { PaginaTabla, TarjetaTabla, ContenidoTabla, ZonaTabla, BarraTabla } from "@/components/tabla-zona";
import { ColumnasTablaMenu, useColumnasTabla } from "@/components/tabla-columnas";
import { CuerpoResumenTabla, useResumenTabla } from "@/components/tabla-resumen";
import { BarraAcciones, AccionBarra } from "@/components/barra-acciones";
import type { ColumnaTabla } from "@/lib/tabla-columnas";
import { useCurrentUser } from "@/lib/auth-hooks";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { AlertTriangle, ChevronsDownUp, ChevronsUpDown, ClipboardList, Paperclip, Plus, Trash2, ExternalLink, Link2 } from "lucide-react";
import { VincularFacturaDialog } from "@/components/vincular-factura-dialog";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { toast } from "@/lib/avisos";
import { fmtLocalDate } from "@/lib/dates";
import { FacturaEcfFormDialog } from "@/components/factura-ecf-selector";
import { TIPOS_COMPROBANTE, tipoLabel, tipoBadgeClass, fmtRD, precioBase } from "@/lib/facturas-ecf";
import { DocumentoPreviewButton } from "@/components/documento-preview-dialog";
import { buildDocumentoComercialPdf } from "@/lib/pdf-documento-comercial";
import { FileText } from "lucide-react";

/** e-NCF y Acciones siempre a la vista; el resto lo elige cada persona con «Columnas». */
const COLUMNAS = [
  { id: "encf", etiqueta: "e-NCF", fija: true },
  { id: "tipo", etiqueta: "Tipo" },
  { id: "cliente", etiqueta: "Cliente" },
  { id: "emision", etiqueta: "Emisión" },
  { id: "precio", etiqueta: "Precio" },
  { id: "itbis", etiqueta: "ITBIS" },
  { id: "total", etiqueta: "Monto Total" },
  { id: "vinculado", etiqueta: "Vinculado a" },
  { id: "acciones", etiqueta: "Acciones", fija: true },
] as const satisfies readonly ColumnaTabla[];

export const Route = createFileRoute("/_authenticated/admin/facturacion")({
  ssr: false,
  validateSearch: z.object({ editar: z.string().optional() }),
  head: () => ({
    meta: [
      { title: "Facturación e-CF | ADECOMEX" },
      { name: "description", content: "Consulta de comprobantes fiscales electrónicos emitidos, agrupados por mes de emisión." },
      { property: "og:title", content: "Facturación e-CF | ADECOMEX" },
      { property: "og:description", content: "Consulta de comprobantes fiscales electrónicos emitidos, agrupados por mes de emisión." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  beforeLoad: async () => {
    const data = await usuarioRuta();
    if (!data.user) throw redirect({ to: "/auth" });
    const { data: r } = await supabase
      .from("user_roles").select("role")
      .eq("user_id", data.user.id).in("role", ["admin", "contabilidad"]);
    if (!r || r.length === 0) throw redirect({ to: "/dashboard" });
  },
  component: FacturacionPage,
});

function FacturacionPage() {
  const qc = useQueryClient();
  const { editar } = Route.useSearch();
  const navigate = Route.useNavigate();
  const [openNew, setOpenNew] = useState(false);
  const [editId, setEditId] = useState<string | undefined>(undefined);

  useEffect(() => {
    if (editar) setEditId(editar);
  }, [editar]);

  const [clienteFiltro, setClienteFiltro] = useState<string>("__all__");
  const [tipoFiltro, setTipoFiltro] = useState<string>("__all__");
  const [desde, setDesde] = useState<string>("");
  const [hasta, setHasta] = useState<string>("");
  const [q, setQ] = useState("");
  const [vincFiltro, setVincFiltro] = useState<"__all__" | "sin" | "con">("__all__");
  const [vincularId, setVincularId] = useState<string | null>(null);

  const { data: clientes } = useQuery({
    queryKey: ["clientes-lite-fac"],
    queryFn: async () => (await supabase.from("clientes").select("id,nombre").order("nombre")).data ?? [],
  });

  const { data: facturas, isLoading } = useQuery({
    queryKey: ["facturas-ecf"],
    queryFn: async () => {
      return leerTodasLasFilas((a, b) => supabase
        .from("facturas_ecf")
        .select("*, facturas_ecf_lineas(*,expedientes(id,numero)), facturas_ecf_asignaciones(expediente_id,transporte_id,monto,expedientes(id,numero),transportes(id,numero_viaje)), expedientes:expedientes!expedientes_factura_ecf_id_fkey(id,numero), transportes:transportes!transportes_factura_ecf_id_fkey(id,numero_viaje)")
        .is("eliminado_en", null)
        .order("encf", { ascending: false }).order("id").range(a, b), "facturas e-CF");
    },
  });

  // Vínculos múltiples Transporte ↔ e-CF (tabla puente); el FK legado
  // transportes.factura_ecf_id solo refleja la primera factura vinculada.
  const { data: vinculosTransporte } = useQuery({
    queryKey: ["transporte-facturas-ecf-todos"],
    queryFn: async () => {
      const filas: { factura_ecf_id: string; transportes: { id: string; numero_viaje: string } | null }[] = [];
      for (let desde = 0; ; desde += 500) {
        const { data, error } = await supabase
          .from("transporte_facturas_ecf")
          .select("factura_ecf_id, transportes:transportes!transporte_facturas_ecf_transporte_id_fkey(id,numero_viaje)")
          .order("created_at")
          .range(desde, desde + 499);
        if (error) throw error;
        filas.push(...((data ?? []) as any[]));
        if ((data ?? []).length < 500) break;
      }
      return filas;
    },
  });

  const transportesPorFactura = useMemo(() => {
    const mapa = new Map<string, { id: string; numero_viaje: string }[]>();
    for (const v of vinculosTransporte ?? []) {
      if (!v.transportes) continue;
      const lista = mapa.get(v.factura_ecf_id) ?? [];
      if (!lista.some((t) => t.id === v.transportes!.id)) lista.push(v.transportes);
      mapa.set(v.factura_ecf_id, lista);
    }
    return mapa;
  }, [vinculosTransporte]);

  const { data: pendientesCount } = useQuery({
    queryKey: ["ecf-pendientes-count"],
    queryFn: async () => {
      const e = await supabase.from("expedientes")
          .select("id", { count: "exact", head: true })
          .is("eliminado_en", null)
          .is("factura_ecf_id", null)
          .not("factura_comercial", "is", null);
      if (e.error) throw e.error;
      return e.count ?? 0;
    },
  });

  const sinVinculoCount = facturas && vinculosTransporte
    ? contarEcfSinVinculo(facturas, transportesPorFactura)
    : undefined;

  /** Destinos de la factura: montos asignados, renglones, Expediente y Transportes vinculados. */
  const destinosDe = (f: any) => {
    const exps = [...new Map([
      ...(f.expedientes ?? []),
      ...(f.facturas_ecf_lineas ?? []).flatMap((l: any) => (l.expedientes ? [l.expedientes] : [])),
      ...(f.facturas_ecf_asignaciones ?? []).flatMap((a: any) => (a.expedientes ? [a.expedientes] : [])),
    ].map((e: any) => [e.id, e] as const)).values()] as { id: string; numero: string }[];
    const trs = [...new Map([
      ...((f.transportes as { id: string; numero_viaje: string }[] | null) ?? []),
      ...(transportesPorFactura.get(f.id) ?? []),
      ...(f.facturas_ecf_asignaciones ?? []).flatMap((a: any) => (a.transportes ? [a.transportes] : [])),
    ].map((t: any) => [t.id, t] as const)).values()] as { id: string; numero_viaje: string }[];
    return { exps, trs };
  };

  const filtered = useMemo(() => {
    const busqueda = prepararBusqueda(q);
    const list = facturas ?? [];
    return list.filter((f: any) => {
      if (vincFiltro !== "__all__") {
        const d = destinosDe(f);
        const vinculada = d.exps.length > 0 || d.trs.length > 0;
        if (vincFiltro === "sin" ? vinculada : !vinculada) return false;
      }
      if (clienteFiltro !== "__all__" && f.cliente_id !== clienteFiltro) return false;
      if (tipoFiltro !== "__all__" && f.tipo_comprobante !== tipoFiltro) return false;
      if (desde && f.fecha_emision < desde) return false;
      if (hasta && f.fecha_emision > hasta) return false;
      if (q && !coincideFila(busqueda, { textos: [f.cliente_razon_social], identificadores: [f.encf, f.cliente_rnc] })) return false;
      return true;
    }).sort((a: any, b: any) => {
      const fa = String(a.fecha_emision ?? ""), fb = String(b.fecha_emision ?? "");
      if (fa !== fb) return fa > fb ? -1 : 1;
      const numeroA = BigInt(String(a.encf ?? "").replace(/\D/g, "") || "0");
      const numeroB = BigInt(String(b.encf ?? "").replace(/\D/g, "") || "0");
      if (numeroA !== numeroB) return numeroA > numeroB ? -1 : 1;
      return String(b.encf ?? "").localeCompare(String(a.encf ?? "")) || String(a.id).localeCompare(String(b.id));
    });
  }, [facturas, clienteFiltro, tipoFiltro, desde, hasta, q, vincFiltro, transportesPorFactura]);

  const grupos = useMemo(() => {
    const mapa = new Map<string, { mes: string; titulo: string; total: number; facturas: typeof filtered }>();
    for (const factura of filtered) {
      const raw = factura.fecha_emision?.slice(0, 7) ?? "";
      const mes = /^\d{4}-\d{2}$/.test(raw) ? raw : "";
      let grupo = mapa.get(mes);
      if (!grupo) {
        grupo = {
          mes,
          titulo: mes
            ? new Intl.DateTimeFormat("es-DO", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${mes}-01T12:00:00Z`))
            : "Sin fecha de emisión",
          total: 0,
          facturas: [],
        };
        mapa.set(mes, grupo);
      }
      grupo.facturas.push(factura);
      grupo.total += Number(factura.monto_total || 0);
    }
    return [...mapa.values()].sort((a, b) => (a.mes === b.mes ? 0 : !a.mes ? 1 : !b.mes ? -1 : a.mes > b.mes ? -1 : 1));
  }, [filtered]);

  const [abiertos, setAbiertos] = useState<Set<string> | null>(null);
  useEffect(() => { setAbiertos(null); }, [clienteFiltro, tipoFiltro, desde, hasta, q, vincFiltro]);
  const estaAbierto = (mes: string) => (abiertos ? abiertos.has(mes) : grupos[0]?.mes === mes);
  const toggleGrupo = (mes: string) => {
    const base = abiertos ?? new Set(grupos[0] ? [grupos[0].mes] : []);
    const next = new Set(base);
    if (next.has(mes)) next.delete(mes); else next.add(mes);
    setAbiertos(next);
  };

  const enviarPapelera = useMutation({
    mutationFn: async (id: string) => {
      const { data: u } = await supabase.auth.getUser();
      const { error } = await supabase.from("facturas_ecf").update({
        eliminado_en: new Date().toISOString(),
        eliminado_por: u.user?.id ?? null,
      }).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Factura enviada a papelera");
      qc.invalidateQueries({ queryKey: ["facturas-ecf"] });
      for (const key of ["costos_producto", "costos-producto-liq", "ecf-vinculada"]) qc.invalidateQueries({ queryKey: [key] });
    },
    onError: (e: any) => toast.error(e.message),
  });

  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const docRef = useRef<any>(null);
  const fileNameRef = useRef("Factura.pdf");
  const cerrarPreview = () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setPreviewUrl(null);
    docRef.current = null;
  };

  const generarFacturaPdf = async (f: any) => {
    const cliente = (clientes ?? []).find((x: any) => x.id === f.cliente_id) as any;
    const lineas = [...(f.facturas_ecf_lineas ?? [])].sort((a: any, b: any) => a.orden - b.orden);
    const doc = await buildDocumentoComercialPdf({
      tipo: "factura",
      titulo: "Factura de Crédito Fiscal",
      numero: f.encf || "—",
      fecha: f.fecha_emision,
      fechaSecundaria: f.fecha_vencimiento_pago ?? null,
      cliente: {
        nombre: f.cliente_razon_social ?? cliente?.nombre,
        direccion: cliente?.direccion,
        rnc: f.cliente_rnc ?? cliente?.rnc,
      },
      lineas: lineas.map((l: any) => ({
        codigo: l.codigo,
        descripcion: l.descripcion,
        cantidad: Number(l.cantidad),
        precio: Number(l.precio),
        gravado: !!l.gravado,
        monto: Number(l.valor || 0) - Number(l.itbis || 0),
      })),
      notas: f.notas,
      subtotal: Number(f.subtotal_gravado || 0) + Number(f.subtotal_exento || 0),
      impuesto: Number(f.total_itbis || 0),
      total: Number(f.monto_total || 0),
      saldoPendiente: Number(f.monto_total || 0),
    });
    fileNameRef.current = `${f.encf || "Factura"}.pdf`;
    docRef.current = doc;
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setPreviewUrl(doc.output("bloburl").toString());
  };

  const { user: usuarioActual } = useCurrentUser();
  const columnas = useColumnasTabla(usuarioActual?.id, "facturacion-ecf", COLUMNAS);
  const { ve } = columnas;
  const resumen = useResumenTabla(usuarioActual?.id, "facturacion-ecf");
  const totalMonto = filtered.reduce((s: number, f: any) => s + Number(f.monto_total || 0), 0);

  return (
    <PaginaTabla altoMinimo="18.5rem" className="mx-auto w-full max-w-[1600px] p-4">
      <MarcoEncabezado className="flex items-center justify-between gap-4 flex-wrap">
        <div>
          <h1 className="font-display text-2xl font-bold">Facturación (e-CF)</h1>
          <p className="text-sm text-muted-foreground">
            Registro interno de Comprobantes Fiscales Electrónicos ya emitidos y timbrados en la Oficina Virtual de la DGII.
          </p>
        </div>
        <BarraAcciones nombre="Acciones de Facturación"
          principal={<AccionBarra nombre="Nueva Factura e-CF" icono={Plus} principal onClick={() => setOpenNew(true)} />}
          frecuentes={<AccionBarra nombre={resumen.abierto ? "Ocultar aviso" : "Mostrar aviso"} icono={resumen.abierto ? ChevronsDownUp : ChevronsUpDown} soloIcono aria-expanded={resumen.abierto} aria-controls={resumen.id} onClick={resumen.alternar} />}
        />
      </MarcoEncabezado>

      <div className="flex flex-wrap items-center gap-2 text-xs" aria-label="Indicadores de vinculación">
        <Button variant="outline" asChild className="h-auto whitespace-normal py-1.5 text-left text-xs">
          <Link to="/admin/facturacion/pendientes">
            <ClipboardList className="h-4 w-4 shrink-0" />
            {pendientesCount ?? "…"} Expedientes con factura comercial informada sin e-CF vinculada
          </Link>
        </Button>
        <Badge variant="outline" className="py-1.5 text-xs">
          {sinVinculoCount ?? "…"} e-CF sin ningún vínculo
        </Badge>
      </div>

      <CuerpoResumenTabla resumen={resumen}>
      <div className="rounded-md bg-amber-50 border border-amber-200 px-3 py-2 text-xs text-amber-800 flex gap-2">
        <AlertTriangle className="h-4 w-4 mt-0.5 flex-shrink-0" />
        <span>
          Este módulo NO genera, firma ni timbra comprobantes fiscales — únicamente registra facturas ya validadas por la DGII para consulta,
          reportes y vinculación con Expedientes/Transportes. Los totales calculados en este módulo son de referencia interna; el documento
          oficial de la DGII siempre prevalece.
        </span>
      </div>
      </CuerpoResumenTabla>

      <TarjetaTabla>
        <BarraTabla className="items-end">
            <div className="space-y-1">
              <Label className="text-xs">Buscar</Label>
              <SearchInput value={q} onValueChange={setQ} placeholder="e-NCF, cliente, RNC…" className="h-8 w-48" inputClassName="h-8" />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Cliente</Label>
              <Select value={clienteFiltro} onValueChange={setClienteFiltro}>
                <SelectTrigger className="h-8 w-48"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="__all__">Todos los clientes</SelectItem>
                  {(clientes ?? []).map((c: any) => (
                    <SelectItem key={c.id} value={c.id}>{c.nombre}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Tipo</Label>
              <Select value={tipoFiltro} onValueChange={setTipoFiltro}>
                <SelectTrigger className="h-8 w-48"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="__all__">Todos</SelectItem>
                  {TIPOS_COMPROBANTE.map((t) => (
                    <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Vinculación</Label>
              <Select value={vincFiltro} onValueChange={(v) => setVincFiltro(v as typeof vincFiltro)}>
                <SelectTrigger className="h-8 w-36" aria-label="Filtrar por vinculación"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="__all__">Todas</SelectItem>
                  <SelectItem value="sin">Sin vincular</SelectItem>
                  <SelectItem value="con">Vinculadas</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Desde</Label>
              <Input type="date" className="h-8" value={desde} onChange={(e) => setDesde(e.target.value)} />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Hasta</Label>
              <Input type="date" className="h-8" value={hasta} onChange={(e) => setHasta(e.target.value)} />
            </div>
            <div className="ml-auto flex items-end gap-3 text-right">
              <div>
                <div className="text-xs text-muted-foreground">{filtered.length} facturas</div>
                <div className="text-lg font-bold leading-tight text-primary">{fmtRD(totalMonto)}</div>
              </div>
              <ColumnasTablaMenu {...columnas} />
            </div>
        </BarraTabla>
        <ContenidoTabla className="p-0">
          <ZonaTabla aria-label="Facturas e-CF">
            <table className="w-full text-sm">
              <thead className="text-xs text-muted-foreground">
                <tr>
                  <th className="text-left px-3 py-2">e-NCF</th>
                  {ve("tipo") && <th className="text-left">Tipo</th>}
                  {ve("cliente") && <th className="text-left">Cliente</th>}
                  {ve("emision") && <th className="text-left">Emisión</th>}
                  {ve("precio") && <th className="text-right whitespace-nowrap px-3">Precio</th>}
                  {ve("itbis") && <th className="text-right whitespace-nowrap px-3">ITBIS</th>}
                  {ve("total") && <th className="text-right whitespace-nowrap px-3">Monto Total</th>}
                  {ve("vinculado") && <th className="text-left">Vinculado a</th>}
                  <th data-tabla-acciones className="text-right px-3">Acciones</th>
                </tr>
              </thead>
              <tbody>
                {isLoading && <tr><td colSpan={columnas.cantidad} className="px-4 py-8 text-center text-muted-foreground">Cargando…</td></tr>}
                {!isLoading && filtered.length === 0 && (
                  <tr><td colSpan={columnas.cantidad} className="px-4 py-8 text-center text-muted-foreground"><ListadoSinResultados busqueda={q} filtrosActivos={clienteFiltro !== "__all__" || tipoFiltro !== "__all__" || Boolean(desde) || Boolean(hasta) || vincFiltro !== "__all__"} onLimpiarBusqueda={() => setQ("")} onLimpiarFiltros={() => { setClienteFiltro("__all__"); setTipoFiltro("__all__"); setDesde(""); setHasta(""); setVincFiltro("__all__"); }} mensajeVacio="Sin facturas registradas." /></td></tr>
                )}
                {grupos.flatMap((grupo) => [
                  <tr key={`mes-${grupo.mes}`} data-tabla-fila="grupo" className="bg-muted/70 border-y border-border cursor-pointer hover:bg-muted" onClick={() => toggleGrupo(grupo.mes)} aria-expanded={estaAbierto(grupo.mes)}>
                    <th colSpan={columnas.cantidad} scope="rowgroup" className="px-3 py-2 text-left text-xs font-bold uppercase text-foreground">
                      <div className="tabla-grupo-contenido flex items-center justify-between gap-3">
                        <span>{estaAbierto(grupo.mes) ? "▾" : "▸"} {grupo.titulo} <span className="font-normal normal-case text-muted-foreground">— {grupo.facturas.length} {grupo.facturas.length === 1 ? "factura" : "facturas"}</span></span>
                        <span>{fmtRD(grupo.total)}</span>
                      </div>
                    </th>
                  </tr>,
                  ...(!estaAbierto(grupo.mes) ? [] : grupo.facturas).map((f: any) => {
                  const { exps, trs } = destinosDe(f);
                  return (
                    <tr key={f.id} className="border-b last:border-0 hover:bg-muted/20">
                      <td className="px-3 py-2 font-mono font-medium whitespace-nowrap">
                        <Button variant="link" className="h-auto p-0 font-mono font-medium"
                          onClick={() => setEditId(f.id)}
                          title="Editar factura"
                        >
                          {f.encf}
                        </Button>
                      </td>

                      {ve("tipo") && <td>
                        <Badge variant="outline" className={tipoBadgeClass(f.tipo_comprobante)}>
                          {f.tipo_comprobante}
                        </Badge>
                      </td>}
                      {ve("cliente") && <td className="max-w-[16rem] pr-3">
                        <div className="truncate font-medium" title={f.cliente_razon_social ?? undefined}>{f.cliente_razon_social ?? "—"}</div>
                        {f.cliente_rnc && <div className="text-xs text-muted-foreground">RNC {f.cliente_rnc}</div>}
                      </td>}
                      {ve("emision") && <td className="whitespace-nowrap text-muted-foreground">{fmtLocalDate(f.fecha_emision)}</td>}
                      {ve("precio") && <td className="text-right tabular-nums whitespace-nowrap px-3">{fmtRD(precioBase(f))}</td>}
                      {ve("itbis") && <td className="text-right tabular-nums whitespace-nowrap px-3 text-muted-foreground">{fmtRD(f.total_itbis)}</td>}
                      {ve("total") && <td className="text-right font-semibold tabular-nums whitespace-nowrap px-3">{fmtRD(f.monto_total)}</td>}
                      {ve("vinculado") && <td>
                        <div className="flex flex-wrap gap-1">
                          {(exps ?? []).map((e) => (
                            <Link key={e.id} to="/expedientes/$id" params={{ id: e.id }}>
                              <Badge variant="secondary" className="expediente-numero hover:bg-primary/20">
                                <ExternalLink className="h-3 w-3 mr-1" />{e.numero}
                              </Badge>
                            </Link>
                          ))}
                          {(trs ?? []).map((t) => (
                            <Link key={t.id} to="/transportes/$id" params={{ id: t.id }}>
                              <Badge variant="secondary" className="hover:bg-primary/20">
                                <ExternalLink className="h-3 w-3 mr-1" />{t.numero_viaje}
                              </Badge>
                            </Link>
                          ))}
                          {(exps ?? []).length === 0 && (trs ?? []).length === 0 && (
                            <span className="text-xs text-muted-foreground">—</span>
                          )}
                        </div>
                      </td>}
                      <td data-tabla-acciones className="px-3 py-2 text-right whitespace-nowrap">
                        <Button size="sm" variant={exps.length || trs.length ? "ghost" : "outline"} className="h-7" onClick={() => setVincularId(f.id)} title="Vincular a Expedientes o Transportes">
                          <Link2 className="h-3.5 w-3.5 mr-1" /> Vincular
                        </Button>
                        {(f.facturas_ecf_lineas ?? []).length > 0 && (
                          <Button
                            size="sm" variant="ghost" className="h-7 w-7 p-0"
                            title="Generar PDF" aria-label="Generar PDF"
                            onClick={() => generarFacturaPdf(f)}
                          >
                            <FileText className="h-3.5 w-3.5" />
                          </Button>
                        )}
                        {f.pdf_url && (
                          <DocumentoPreviewButton
                            path={f.pdf_url as string}
                            tipoDocumento="Factura e-CF"
                            referencia={f.encf}
                            variant="ghost"
                            size="sm"
                            className="h-7 w-7 p-0"
                            title="Ver PDF adjunto"
                          >
                            <Paperclip className="h-3.5 w-3.5" aria-hidden /><span className="sr-only">Ver PDF adjunto</span>
                          </DocumentoPreviewButton>
                        )}
                        <Button
                          size="sm" variant="ghost"
                          className="h-7 w-7 p-0 text-destructive hover:text-destructive"
                          title="Enviar a papelera" aria-label="Enviar a papelera"
                          onClick={() => {
                            if (confirm(`¿Enviar la factura ${f.encf} a papelera?`)) enviarPapelera.mutate(f.id);
                          }}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </td>
                    </tr>
                  );
                  }),
                ])}
              </tbody>
            </table>
          </ZonaTabla>
        </ContenidoTabla>
      </TarjetaTabla>

      <Dialog open={!!previewUrl} onOpenChange={(o) => { if (!o) cerrarPreview(); }}>
        <DialogContent className="max-w-5xl w-[95vw] h-[90vh] flex flex-col p-0 gap-0">
          <DialogHeader className="px-5 py-3 border-b">
            <DialogTitle className="text-base">Factura e-CF · {fileNameRef.current.replace(/\.pdf$/i, "")} · {fileNameRef.current}</DialogTitle>
          </DialogHeader>
          <div className="flex min-h-0 flex-1 flex-col bg-muted/30">
            {previewUrl && <DocumentoGeneradoVistaPrevia url={previewUrl} nombre={fileNameRef.current} />}
          </div>
          <DialogFooter className="px-5 py-3 border-t gap-2 sm:justify-between">

            <Button size="sm" onClick={cerrarPreview}>Cerrar</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <FacturaEcfFormDialog open={openNew} onOpenChange={setOpenNew} />
      <VincularFacturaDialog facturaId={vincularId} open={!!vincularId} onOpenChange={(v) => { if (!v) setVincularId(null); }} />
      {editId && (
        <FacturaEcfFormDialog
          key={editId}
          open
          editId={editId}
          onOpenChange={(v) => {
            if (!v) {
              setEditId(undefined);
              if (editar) navigate({ search: {} as any, replace: true });
            }
          }}
        />
      )}

    </PaginaTabla>
  );
}

export default FacturacionPage;
export { tipoLabel };
