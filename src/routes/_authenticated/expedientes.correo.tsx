import { leerTodasLasFilas } from "@/lib/lectura-completa";
import { MarcoEncabezado } from "@/components/marco-comun";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Fragment, useState, type CSSProperties } from "react";
import { AvisoDocumentosCombinados, useDocumentosCombinados } from "@/components/documentos-combinados-aviso";
import { toast } from "@/lib/avisos";
import { ArrowLeft, CheckCircle2, Info, Mail, Trash2, FilePlus2, Link2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { PaginaTabla, TarjetaTabla, ContenidoTabla, ZonaTabla, BarraTabla, TramoTabla } from "@/components/tabla-zona";
import { ColumnasTablaMenu, useColumnasTabla } from "@/components/tabla-columnas";
import { usePestanaCorreosRecordada } from "@/components/correos/pestana-correos";
import { pestanaCorreos, type PestanaCorreos } from "@/lib/correos-pestana";
import type { ColumnaTabla } from "@/lib/tabla-columnas";
import { useCurrentUser } from "@/lib/auth-hooks";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { camposFaltantes } from "@/lib/correo-solicitud";
import { fmtLocalDate } from "@/lib/dates";
import { DocumentoPreviewButton } from "@/components/documento-preview-dialog";
import { sugerirCotizacionCorreo, tipoDocumentoCompra } from "@/lib/correo-cotizacion";
import { useMyRoles } from "@/lib/auth-hooks";
import { extractSolicitudFromDocument } from '@/lib/ai-ocr.functions';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { z } from "zod";
import { zodValidator, fallback } from "@tanstack/zod-adapter";
import { RegistroCorreos } from "@/components/correos/registro-correos";
import { RemitentesIgnorados } from "@/components/correos/remitentes-ignorados";
import { Checkbox } from "@/components/ui/checkbox";
import { CLAVE_REMITENTES_RECORDADOS, ClienteConversionCorreo, clienteInicialConversion, useClientesConversion, useRemitentesRecordados } from "@/components/correos/cliente-conversion";
import { avisoInformativoCorreo, nombreComparable } from "@/lib/correo-cliente";
import { identificarClienteCorreo, lecturasDeAdjuntos } from "@/lib/correo-cliente-partes";
import { ConfirmarClienteCorreo } from "@/components/correos/confirmar-cliente";
import { clienteDocumentoUnico } from "@/lib/cliente-documento";

const searchSchema = z.object({
  registro: fallback(z.string(), "").default(""),
  /** Correo concreto del Registro (enlace desde el hito «Documentos digitales recibidos»). */
  correo: fallback(z.string(), "").default(""),
});

export const Route = createFileRoute("/_authenticated/expedientes/correo")({
  head: () => ({ meta: [
    { title: "Solicitudes recibidas por correo | ADECOMEX" },
    { name: "description", content: "Solicitudes de clientes para convertir manualmente en expedientes o cotizaciones de compra." },
    { property: "og:title", content: "Solicitudes recibidas por correo | ADECOMEX" },
    { property: "og:description", content: "Borradores de expediente creados desde correos de clientes, pendientes de confirmar." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  validateSearch: zodValidator(searchSchema),
  component: BandejaCorreo,
});

/** Remitente y Acciones siempre a la vista; el resto lo elige cada persona con «Columnas». */
// Encabezado + cinco solicitudes: cada fila ocupa cliente (1 línea) y asunto (2 líneas).
const ALTO_MINIMO_SOLICITUDES = { "--tabla-alto-minimo": "21rem" } as CSSProperties;

const COLUMNAS = [
  { id: "recibido", etiqueta: "Recibido" },
  { id: "remitente", etiqueta: "Remitente / Cliente", fija: true },
  { id: "bl", etiqueta: "BL/AWB" },
  { id: "eta", etiqueta: "ETA" },
  { id: "producto", etiqueta: "Producto" },
  { id: "cantidad", etiqueta: "Cantidad" },
  { id: "falta", etiqueta: "Falta" },
  { id: "acciones", etiqueta: "Acciones", fija: true },
] as const satisfies readonly ColumnaTabla[];

function BandejaCorreo() {
  const { registro, correo } = Route.useSearch();
  const { user: usuarioActual } = useCurrentUser();
  const columnas = useColumnasTabla(usuarioActual?.id, "correos-solicitudes", COLUMNAS);
  const { ve } = columnas;
  // Pestaña pulsada en esta visita; sin ella decide `pestanaCorreos` (pendientes, enlace y última elegida en la cuenta).
  const [pestanaElegida, setPestanaElegida] = useState<PestanaCorreos | null>(null);
  const pestanaRecordada = usePestanaCorreosRecordada(usuarioActual?.id);
  const qc = useQueryClient();
  const nav = useNavigate();
  const { data: roles = [] } = useMyRoles();
  const canCompra = roles.some(r => r === 'admin' || r === 'vendedor');
  const [compra, setCompra] = useState<any>(null);
  const [destino, setDestino] = useState('nueva');
  const puedeCrearCliente = roles.some(r => r === 'admin' || r === 'operaciones' || r === 'ejecutivo');
  const { data: clientesCatalogo = [] } = useClientesConversion(true);
  const { data: recordados = [] } = useRemitentesRecordados(canCompra);
  // Cliente de la cotización: el identificado, uno sugerido, buscado o recién creado (se envía al convertir).
  const [clienteElegido, setClienteElegido] = useState<string | null>(null);
  const abrirConversion = (s: any) => { setCompra(s); setDestino('nueva'); setClienteElegido(clienteInicialConversion(s, clientesCatalogo, recordados)); };
  const elegirCliente = (id: string | null) => { setClienteElegido(id); setDestino('nueva'); };
  const { data: cotizaciones = [] } = useQuery({
    queryKey: ['cotizaciones-correo-cliente', clienteElegido],
    enabled: !!clienteElegido,
    queryFn: async () => {
      const { data, error } = await supabase.from('cotizaciones').select('id,numero,estado').eq('cliente_id', clienteElegido!).is('eliminado_en', null).order('created_at', { ascending: false });
      if (error) throw error;
      return data ?? [];
    },
  });
  const convertir = useMutation({
    mutationFn: async () => {
      if (!compra) throw new Error('Selecciona una solicitud');
      if (!clienteElegido) throw new Error('Elige el cliente de la cotización');
      // Legacy requests predate invoice total/currency extraction. Read their source
      // before the atomic conversion; linking never alters an existing quote.
      if (destino === 'nueva') {
        const adjuntos = [...(Array.isArray(compra.adjuntos) ? compra.adjuntos : [])];
        let changed = false;
        for (let i = 0; i < adjuntos.length; i++) {
          const a = adjuntos[i];
          if (tipoDocumentoCompra(a) !== 'Factura proforma' || !a.storage_path) continue;
          if (Object.hasOwn(a.datos ?? {}, 'total_factura') && Object.hasOwn(a.datos ?? {}, 'moneda_factura')) continue;
          const { data: archivo, error: descarga } = await supabase.storage.from('documentos').download(a.storage_path);
          if (descarga || !archivo) throw descarga ?? new Error('No se pudo leer la proforma');
          const base64 = await new Promise<string>((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => resolve(String(reader.result).split(',')[1] ?? '');
            reader.onerror = () => reject(new Error('No se pudo leer la proforma'));
            reader.readAsDataURL(archivo);
          });
          const extraido = await extractSolicitudFromDocument({ data: { filename: a.nombre, mime: a.mime || archivo.type || 'application/pdf', base64, lineas_factura: true } });
          adjuntos[i] = { ...a, datos: { ...a.datos, total_factura: extraido.total_factura ?? null, moneda_factura: extraido.moneda_factura ?? null } };
          changed = true;
        }
        if (changed) {
          const { data: guardado, error } = await supabase.from('solicitudes_correo').update({ adjuntos }).eq('id', compra.id).eq('estado', 'pendiente').select('id').single();
          if (error || !guardado) throw error ?? new Error('La solicitud cambió; vuelve a abrirla');
        }
      }
      const { data, error } = await supabase.rpc('convertir_correo_cotizacion', { p_solicitud_id: compra.id, p_cotizacion_id: destino === 'nueva' ? undefined : destino, p_cliente_id: clienteElegido, p_recordar_empresa: nombreComparable(compra.cliente_nombre) || undefined });
      if (error) throw error;
      if (!data) throw new Error('No se pudo crear o vincular la cotización');
      return data;
    },
    onSuccess: (id) => {
      toast.success(destino === 'nueva' ? 'Cotización de Compra creada' : 'Correo vinculado a la cotización');
      qc.invalidateQueries({ queryKey: ['solicitudes-correo'] });
      qc.invalidateQueries({ queryKey: ['cotizaciones'] });
      qc.invalidateQueries({ queryKey: ['correos-pendientes-kpi'] });
      qc.invalidateQueries({ queryKey: CLAVE_REMITENTES_RECORDADOS });
      setCompra(null);
      nav({ to: '/cotizaciones/$id', params: { id } });
    },
    onError: (e) => toast.error(e.message),
  });
  const [abierto, setAbierto] = useState<string | null>(null);
  const { data = [], isLoading } = useQuery({
    queryKey: ["solicitudes-correo"],
    queryFn: async () => {
      const data = await leerTodasLasFilas((a, b) => supabase.from("solicitudes_correo").select("*")
        .eq("estado", "pendiente").order("created_at", { ascending: false }).order("id").range(a, b), "solicitudes por correo");
      const ids = [...new Set((data ?? []).map((s) => s.cliente_id).filter(Boolean))] as string[];
      const { data: cl } = ids.length ? await supabase.from("clientes").select("id,nombre").in("id", ids) : { data: [] as any[] };
      const nom = new Map((cl ?? []).map((c: any) => [c.id, c.nombre]));
      return (data ?? []).map((s) => ({ ...s, clientes: s.cliente_id ? { nombre: nom.get(s.cliente_id) } : null })) as any[];
    },
  });
  const combinados = useDocumentosCombinados({ solicitudIds: data.map((s: any) => s.id) });
  const [seleccion, setSeleccion] = useState<Set<string>>(new Set());
  const visibles = new Set(data.map((s: any) => s.id as string));
  const seleccionadas = [...seleccion].filter((id) => visibles.has(id));
  const alternar = (id: string, marcar: boolean) => setSeleccion((prev) => { const n = new Set(prev); if (marcar) n.add(id); else n.delete(id); return n; });
  // Al descartar, la solicitud pasa al Registro de correos como «Descartado» (recuperable con «Crear solicitud»).
  const descartar = useMutation({
    mutationFn: async (ids: string[]) => {
      if (!ids.length) throw new Error("Selecciona al menos una solicitud");
      const motivo = ids.length > 1 ? "Descartada manualmente desde la bandeja (selección múltiple)" : "Descartada manualmente desde la bandeja";
      const { data: hechas, error } = await supabase.from("solicitudes_correo").update({ estado: "descartada", motivo_descarte: motivo })
        .in("id", ids).eq("estado", "pendiente").select("id");
      if (error) throw error;
      return hechas?.length ?? 0;
    },
    onSuccess: (n) => {
      toast.success(n === 1 ? "Solicitud descartada; queda en el Registro de correos." : `${n} solicitudes descartadas; quedan en el Registro de correos.`);
      setSeleccion(new Set());
      qc.invalidateQueries({ queryKey: ["solicitudes-correo"] });
      qc.invalidateQueries({ queryKey: ["registro-correos"] });
      qc.invalidateQueries({ queryKey: ["correos-pendientes-kpi"] });
    },
    onError: (e: any) => toast.error(e.message),
  });

  const pestana = pestanaCorreos({
    elegidaAhora: pestanaElegida, enlaceARegistro: Boolean(registro || correo),
    cargando: isLoading || !pestanaRecordada.lista, pendientes: data.length, recordada: pestanaRecordada.recordada,
  });
  const elegirPestana = (valor: string) => {
    const elegida: PestanaCorreos = valor === "registro" ? "registro" : "solicitudes";
    setPestanaElegida(elegida);
    pestanaRecordada.recordar(elegida);
  };
  return (
    <PaginaTabla className="p-3 md:p-4 w-full max-w-[1600px] mx-auto">
      <MarcoEncabezado className="flex items-center gap-2 flex-wrap">
        <Button variant="ghost" size="sm" asChild><Link to="/expedientes"><ArrowLeft className="h-4 w-4 mr-1" />Expedientes</Link></Button>
        <h1 className="font-display text-lg font-bold flex items-center gap-2"><Mail className="h-4 w-4" />Solicitudes recibidas por correo</h1>
        <Badge variant="secondary">{data.length}</Badge>
        <div className="ml-auto flex items-center gap-2">
          {seleccionadas.length > 0 && (
            <Button size="sm" variant="destructive" className="h-8" disabled={descartar.isPending}
              onClick={() => { if (confirm(`¿Descartar ${seleccionadas.length} solicitud${seleccionadas.length === 1 ? "" : "es"}? Quedarán en el Registro de correos y se pueden recuperar con «Crear solicitud».`)) descartar.mutate(seleccionadas); }}>
              <Trash2 className="h-3.5 w-3.5 mr-1" />Descartar seleccionadas ({seleccionadas.length})
            </Button>
          )}
          <RemitentesIgnorados />
        </div>
      </MarcoEncabezado>
      <p className="text-xs text-muted-foreground">Solo embarques nuevos con documentos de importación en PDF. Borradores pendientes de confirmar: no cuentan en reportes, Costos, Finanzas ni dashboards hasta «Confirmar y activar».</p>
      <AvisoDocumentosCombinados documentos={combinados} />
      <Tabs value={pestana} onValueChange={elegirPestana} className="tabla-tramo">
        <TabsList className="h-auto flex-wrap self-start">
          <TabsTrigger value="solicitudes" className="gap-1.5" title={isLoading ? undefined : data.length > 0 ? `${data.length} solicitud${data.length === 1 ? "" : "es"} pendiente${data.length === 1 ? "" : "s"} de confirmar` : "Sin solicitudes pendientes"}>
            Solicitudes
            <span data-pendientes={isLoading ? undefined : data.length > 0 ? "si" : "no"}
              className={`inline-flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 text-[11px] font-semibold tabular-nums leading-none ${!isLoading && data.length > 0 ? "bg-brand-red text-white" : "bg-muted-foreground/15 text-muted-foreground"}`}>
              {isLoading ? "…" : data.length}
            </span>
          </TabsTrigger>
          <TabsTrigger value="registro">Registro de correos</TabsTrigger>
        </TabsList>
        <TabsContent value="solicitudes" className="tabla-tramo" style={ALTO_MINIMO_SOLICITUDES}>
      <TarjetaTabla>
        {!isLoading && data.length > 0 && <BarraTabla>
          <span className="text-[12px] text-muted-foreground">{data.length} solicitud{data.length === 1 ? "" : "es"} pendiente{data.length === 1 ? "" : "s"}</span>
          <div className="ml-auto"><ColumnasTablaMenu {...columnas} /></div>
        </BarraTabla>}
        <ContenidoTabla className="p-0">
          {isLoading ? <p className="p-6 text-sm text-muted-foreground">Cargando…</p> : data.length === 0 ? (
            <p className="p-6 text-sm text-muted-foreground text-center">No hay solicitudes pendientes.</p>
          ) : (
            <ZonaTabla aria-label="Solicitudes recibidas por correo">
            <table className="w-full text-[12px]">
              <thead className="text-left text-muted-foreground">
                <tr><th className="px-2 py-1 w-8"><Checkbox aria-label="Seleccionar todas" checked={data.length > 0 && seleccionadas.length === data.length ? true : seleccionadas.length > 0 ? "indeterminate" : false}
                  onCheckedChange={(v) => setSeleccion(v === true ? new Set(data.map((s: any) => s.id)) : new Set())} /></th>{ve("recibido") && <th className="px-2 py-1">Recibido</th>}<th className="px-2 py-1">Remitente / Cliente</th>{ve("bl") && <th className="px-2">BL/AWB</th>}{ve("eta") && <th className="px-2">ETA</th>}{ve("producto") && <th className="px-2">Producto</th>}{ve("cantidad") && <th className="px-2">Cantidad</th>}{ve("falta") && <th className="px-2">Falta</th>}<th data-tabla-acciones className="px-2 text-right">Acciones</th></tr>
              </thead>
              <tbody>
                {data.map((s) => {
                  const falta = camposFaltantes(s);
                  // Fila compacta: una línea de cliente; correo, notas y producto completos van en la ayuda y en el detalle del asunto.
                  const clienteAhora = s.cliente_id ? null : clienteDocumentoUnico(s.cliente_nombre, clientesCatalogo.filter((c) => c.activo !== false));
                  const sinRegistrar = !s.cliente_id && !clienteAhora;
                  const clienteFila: string = s.cliente_id ? (s.clientes?.nombre ?? s.cliente_nombre ?? "—") : clienteAhora ? clienteAhora.nombre : "Cliente sin registrar";
                  const notaCliente: string | null = s.cliente_id ? null : clienteAhora ? "Registrado después de recibir el correo; se confirma al convertir" : s.cliente_nombre ? `Leído: ${s.cliente_nombre}` : null;
                  const correoRemitente: string | null = s.remitente_correo ?? s.remitente ?? null;
                  // Cliente por tipo de documento (BL primero): si los documentos nombran empresas distintas, se pide confirmar.
                  const lecturasCliente = lecturasDeAdjuntos(s.adjuntos);
                  const decisionCliente = lecturasCliente.length ? identificarClienteCorreo(lecturasCliente, clientesCatalogo) : null;
                  const confirmarCliente = decisionCliente?.confirmar ? `Confirmar cliente: ${decisionCliente.motivo}` : null;
                  const ayudaRemitente = [clienteFila, notaCliente, confirmarCliente, correoRemitente].filter(Boolean).join("\n");
                  return (
                    <Fragment key={s.id}>
                      <tr className={`align-top ${seleccion.has(s.id) ? "bg-muted/40" : ""}`}>
                        <td className="px-2 py-1"><Checkbox aria-label={`Seleccionar ${s.asunto ?? "solicitud"}`} checked={seleccion.has(s.id)} onCheckedChange={(v) => alternar(s.id, v === true)} /></td>
                        {ve("recibido") && <td className="px-2 py-1 whitespace-nowrap">{new Date(s.created_at).toLocaleString("es-DO", { timeZone: "America/Santo_Domingo" })}</td>}
                        <td className="px-2 py-1">
                          <div data-solicitud-remitente title={ayudaRemitente} className="flex max-w-[18rem] items-center gap-1 leading-4">
                            <span className={`truncate ${sinRegistrar ? "font-medium text-warning-text" : ""}`}>{clienteFila}</span>
                            {notaCliente && <Info aria-hidden className="h-3 w-3 shrink-0 text-muted-foreground" />}
                            {confirmarCliente && <span data-solicitud-confirmar-cliente className="shrink-0 whitespace-nowrap rounded border border-warning/40 bg-warning/15 px-1.5 text-[11px] font-semibold leading-[14px] text-warning-foreground">Confirmar cliente</span>}
                          </div>
                          {/* Sin asunto también se abre: el detalle es el único lugar con adjuntos y avisos. */}
                          <button type="button" className="line-clamp-2 w-full text-left text-[11px] leading-4 text-primary underline" title={s.asunto?.trim() ? s.asunto : "(sin asunto)"} aria-expanded={abierto === s.id} onClick={() => setAbierto(abierto === s.id ? null : s.id)}>{s.asunto?.trim() ? s.asunto : "(sin asunto)"}</button>
                        </td>
                        {ve("bl") && <td className="px-2 py-1 font-mono">{s.bl_awb ?? "—"}</td>}
                        {ve("eta") && <td className="px-2 py-1 whitespace-nowrap">{s.eta ? fmtLocalDate(s.eta) : "—"}</td>}
                        {ve("producto") && <td className="px-2 py-1"><div data-solicitud-producto title={s.producto ?? undefined} className="line-clamp-2 max-w-[14rem]">{s.producto ?? "—"}</div></td>}
                        {ve("cantidad") && <td className="px-2 py-1">{s.cantidad ?? "—"}</td>}

                        {ve("falta") && <td className="px-2 py-1">
                          {falta.length === 0 ? <Badge variant="outline" className="text-[11px]">Completo</Badge> :
                            <div data-solicitud-falta className="flex flex-nowrap gap-1">{falta.map((f) => <Badge key={f} className="shrink-0 whitespace-nowrap bg-warning/15 text-warning-foreground border-warning/40 text-[11px]" variant="outline">{f}</Badge>)}</div>}
                          <div data-solicitud-resumen className="mt-1 whitespace-nowrap text-[11px] text-muted-foreground">
                            {Array.isArray(s.adjuntos) ? s.adjuntos.length : 0} adjunto{Array.isArray(s.adjuntos) && s.adjuntos.length === 1 ? "" : "s"} · {" "}
                            <span data-solicitud-avisos={(s.advertencias ?? []).length}
                              className={(s.advertencias ?? []).length > 0 ? "inline-flex rounded border border-warning/40 bg-warning/15 px-1.5 font-semibold text-warning-foreground" : "text-muted-foreground"}>
                              {(s.advertencias ?? []).length} aviso{(s.advertencias ?? []).length === 1 ? "" : "s"}
                            </span>
                          </div>
                        </td>}
                        <td data-tabla-acciones className="px-2 py-1 text-right">
                          <div className="flex items-center justify-end gap-1 whitespace-nowrap">
                          <Button size="sm" className="h-7 px-2 mr-1" asChild>
                            <Link to="/expedientes/$id" params={{ id: "nuevo" }} search={{ nuevo: "", solicitud: "", correo: s.id }}><CheckCircle2 className="h-3.5 w-3.5 mr-1" />Confirmar y activar</Link>
                          </Button>
                          <Button size="sm" variant="outline" className={sugerirCotizacionCorreo(s) ? 'h-7 px-2 border-warning/40 bg-warning/10' : 'h-7 px-2'} disabled={!canCompra} title={!canCompra ? 'Solo Administrador o Gestor de Compra' : undefined} onClick={() => abrirConversion(s)}><FilePlus2 className="h-3.5 w-3.5 mr-1" />Convertir en Cotización de Compra</Button>
                          <Button size="icon" variant="ghost" className="h-7 w-7 text-muted-foreground hover:text-destructive" title="Descartar" disabled={descartar.isPending} onClick={() => descartar.mutate([s.id])}><Trash2 className="h-4 w-4" /></Button>
                          </div>
                          {sugerirCotizacionCorreo(s) && <Badge variant="outline" className="mt-1 text-[11px] border-warning/40 text-warning-foreground">Sugerido: aún no hay embarque</Badge>}
                        </td>
                      </tr>
                      {abierto === s.id && (
                        <tr key={`${s.id}-txt`} data-tabla-fila="detalle"><td colSpan={columnas.cantidad + 1} className="px-3 py-2"><div className="tabla-grupo-contenido">
                          <div data-solicitud-remitente-detalle className="mb-3 text-[11px]">
                            <div className="text-[12px] font-medium">Remitente y producto</div>
                            <div className="mt-1"><span className="text-muted-foreground">Cliente: </span><span className={sinRegistrar ? "font-medium text-warning-text" : ""}>{clienteFila}</span></div>
                            {notaCliente && <div className="text-muted-foreground">{notaCliente}</div>}
                            <ConfirmarClienteCorreo decision={decisionCliente} value={s.cliente_id ?? null} className="my-1 max-w-[44rem]" />
                            <div><span className="text-muted-foreground">Correo del remitente: </span>{correoRemitente ?? "—"}</div>
                            <div className="whitespace-pre-wrap"><span className="text-muted-foreground">Producto: </span>{s.producto ?? "—"}</div>
                          </div>
                          <div data-solicitud-documentos className="mb-3">
                            <div className="text-[12px] font-medium">Adjuntos y avisos</div>
                          {(s.advertencias ?? []).map((a: string) => avisoInformativoCorreo(a)
                            ? <div key={a} className="mt-1 flex gap-1 text-[11px] text-muted-foreground"><Info className="mt-px h-3 w-3 shrink-0" /><span>Informativo: {a}</span></div>
                            : <div key={a} className="mt-1 text-[11px] text-warning-foreground">⚠ {a}</div>)}
                          {(Array.isArray(s.adjuntos) ? s.adjuntos as { nombre: string; tipo: string; storage_path?: string; error?: string; procesando?: boolean }[] : []).map((d, i) => (
                            <div key={i} className="mt-1 text-[11px] text-muted-foreground">📎 {d.tipo === "Otro" ? "Otros documentos" : d.tipo}: {d.nombre}
                              {d.storage_path && <DocumentoPreviewButton path={d.storage_path} nombreOriginal={d.nombre} tipoDocumento={d.tipo} label="Ver adjunto" className="ml-1 h-6" />}
                              {d.procesando && combinados.some((c) => c.solicitud_id === s.id && c.nombre === d.nombre && (c.estado === "pendiente" || c.estado === "procesando"))
                                ? <div className="text-primary">⏳ Procesando documento combinado…</div>
                                : d.error && <div className="text-warning-foreground">⚠ {d.error}</div>}
                            </div>
                          ))}
                          </div>
                          <div className="text-[11px] text-muted-foreground mb-1">Mensaje procesado</div>
                          <pre className="whitespace-pre-wrap text-[12px]">{s.mensaje_aislado}</pre>
                          <details className="mt-2"><summary className="text-[11px] cursor-pointer text-muted-foreground">Correo completo</summary><pre className="whitespace-pre-wrap text-[11px] mt-1">{s.cuerpo}</pre></details>
                        </div></td></tr>
                      )}
                    </Fragment>
                  );
                })}
              </tbody>
            </table>
            </ZonaTabla>
          )}
        </ContenidoTabla>
      </TarjetaTabla>
        </TabsContent>
        <TabsContent value="registro" className="tabla-tramo">
      <RegistroCorreos key={`${registro}|${correo}`} filtroInicial={registro || undefined} correoDestacado={correo || undefined} />
        </TabsContent>
      </Tabs>
      <Dialog open={!!compra} onOpenChange={(open) => { if (!open && !convertir.isPending) setCompra(null); }}>
        <DialogContent className="w-[95vw] max-w-xl overflow-x-hidden [&>*]:min-w-0">
          <DialogHeader><DialogTitle>Convertir en Cotización de Compra</DialogTitle></DialogHeader>
          <div className="space-y-3 text-[13px] min-w-0">
            {compra && <ClienteConversionCorreo solicitud={compra} clientes={clientesCatalogo} recordados={recordados} value={clienteElegido} onChange={elegirCliente} puedeCrear={puedeCrearCliente} disabled={convertir.isPending} />}
            <div>{compra?.producto} · {compra?.cantidad ?? 'Cantidad pendiente'}</div>
            {(compra?.adjuntos ?? []).filter((a: any) => tipoDocumentoCompra(a) === 'Factura proforma').map((a: any, i: number) => <div key={i} className="text-muted-foreground">Factura Proforma: {a.nombre}</div>)}
            <Select value={destino} onValueChange={setDestino} disabled={convertir.isPending}>
              <SelectTrigger aria-label="Destino de la conversión"><SelectValue /></SelectTrigger>
              <SelectContent><SelectItem value="nueva">Crear nueva Cotización de Compra</SelectItem>{cotizaciones.map(c => <SelectItem key={c.id} value={c.id}>Vincular a {c.numero} · {c.estado}</SelectItem>)}</SelectContent>
            </Select>
            {!clienteElegido && <div className="text-destructive">Elige o crea el cliente para poder crear la cotización.</div>}
          </div>
          <DialogFooter className="gap-2 sm:space-x-0"><Button variant="outline" disabled={convertir.isPending} onClick={() => setCompra(null)}>Cancelar</Button><Button disabled={convertir.isPending || !clienteElegido} onClick={() => convertir.mutate()}>{destino === 'nueva' ? <FilePlus2 className="h-4 w-4 mr-1" /> : <Link2 className="h-4 w-4 mr-1" />}{convertir.isPending ? 'Procesando…' : destino === 'nueva' ? 'Crear Cotización de Compra' : 'Vincular a cotización'}</Button></DialogFooter>
        </DialogContent>
      </Dialog>
    </PaginaTabla>
  );
}
