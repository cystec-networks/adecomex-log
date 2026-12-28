import { MarcoEncabezado } from "@/components/marco-comun";
import { BarraAcciones, AccionBarra } from "@/components/barra-acciones";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { ImporteCotizacionInput } from '@/components/importe-cotizacion-input';
import { NumeroCompraInput } from '@/components/numero-compra-input';
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ArrowLeft, Save, PackagePlus, Upload, FileText } from "lucide-react";
import { toast } from "@/lib/avisos";
import { useEffect, useState } from "react";
import { CatalogoAutocomplete } from "@/components/catalogo-autocomplete";
import { TerceroExtranjeroPicker } from "@/components/terceros-extranjeros";
import { BadgeVigencia } from "@/components/badge-vigencia";
import { useMyRoles } from "@/lib/auth-hooks";
import { TarjetaCampos, CampoTarjeta, ValorLectura, fechaLectura, numeroLectura } from "@/components/tarjeta-campos";
import { ProductosCard } from "@/components/productos-card";
import { copiarProductos } from "@/lib/copiar-productos";
import { fmtLocalDate } from "@/lib/dates";
import { CalcularEstimadoButton, PreLiquidacionPdfButtonCotizacion } from "@/components/preliquidacion-cotizacion";
import { DocumentoPreviewButton } from "@/components/documento-preview-dialog";
import { tipoDocumentoCompra } from '@/lib/correo-cotizacion';
import { nombreArchivoStorage } from "@/lib/nombre-archivo-storage";
import {
  COTIZACION_ESTADOS, COTIZACION_ESTADO_CLASS, cotizacionEstadoLabel, TIPOS_MERCANCIA,
} from "@/lib/estados-cotizacion";

export const Route = createFileRoute("/_authenticated/cotizaciones/$id")({
  head: () => ({ meta: [
    { title: 'Cotización de Compra | ADECOMEX' },
    { name: 'description', content: 'Productos, documentos y seguimiento de la cotización de compra.' },
    { property: 'og:title', content: 'Cotización de Compra | ADECOMEX' },
    { property: 'og:description', content: 'Productos, documentos y seguimiento de la cotización de compra.' },
    { property: 'og:type', content: 'website' },
    { name: 'twitter:card', content: 'summary' },
  ] }),
  component: DetalleCotizacion,
});

function DetalleCotizacion() {
  const { id } = Route.useParams();
  const qc = useQueryClient();
  const nav = useNavigate();
  const { data: roles } = useMyRoles();
  const canEdit = (roles ?? []).some((r) => r === "admin" || r === "vendedor");

  const { data: c } = useQuery({
    queryKey: ["cotizacion", id],
    queryFn: async () => (await supabase.from("cotizaciones").select("*, clientes(*)").eq("id", id).maybeSingle()).data,
  });
  const { data: correosVinculados = [] } = useQuery({
    queryKey: ['cotizacion-correos', id],
    queryFn: async () => {
      const { data, error } = await supabase.from('solicitudes_correo').select('id,asunto,bl_awb,eta,adjuntos').eq('cotizacion_id', id).eq('estado', 'convertida').order('created_at');
      if (error) throw error;
      return data ?? [];
    },
  });

  const { data: clientes } = useQuery({
    queryKey: ["clientes-lite"],
    queryFn: async () => (await supabase.from("clientes").select("id,nombre").order("nombre")).data ?? [],
  });
  const { data: perfiles } = useQuery({
    queryKey: ["vendedores-lite"],
    queryFn: async () => {
      // user_roles solo es legible por admins; la lista completa de vendedores
      // viene de la función listar_vendedores() (limitada a staff).
      const { data } = await supabase.rpc("listar_vendedores");
      return (data ?? []).map((r: any) => ({ id: r.user_id, nombre: r.nombre }));
    },
  });

  const { data: ordenVinculada } = useQuery({
    queryKey: ["orden-de-cotizacion", id],
    enabled: !!c,
    queryFn: async () => (await supabase.from("ordenes").select("id,numero").eq("cotizacion_id", id).maybeSingle()).data,
  });

  const [form, setForm] = useState<any>(null);
  useEffect(() => {
    if (c && !form) {
      setForm({
        numero: c.numero ?? "",
        estado: c.estado,
        cliente_id: c.cliente_id ?? "",
        vendedor_id: c.vendedor_id ?? "",
        tipo_mercancia: c.tipo_mercancia ?? "",
        origen: c.origen ?? "",
        destino: c.destino ?? "",
        incoterm: c.incoterm ?? "",
        peso_kg: c.peso_kg ?? "",
        volumen_m3: c.volumen_m3 ?? "",
        tarifa_propuesta: c.tarifa_propuesta ?? "",
        moneda: c.moneda ?? "USD",
        fecha_emision: c.fecha_emision ?? "",
        fecha_vigencia: c.fecha_vigencia ?? "",
        notas: c.notas ?? "",
        suplidor: (c as any).suplidor ?? "",
        suplidor_rnc: (c as any).suplidor_rnc ?? "",
        tipo_operacion: (c as any).tipo_operacion ?? "Importación",
        tipo_carga: (c as any).tipo_carga ?? "",
        contacto: (c as any).contacto ?? "",
        documento_url: (c as any).documento_url ?? "",
      });
    }
  }, [c]);

  const convertida = !!(c as any)?.orden_id || !!ordenVinculada;
  const readOnly = !canEdit || convertida;

  const [uploading, setUploading] = useState(false);
  const uploadFile = async (file: File) => {
    setUploading(true);
    try {
      const path = `cotizaciones/${crypto.randomUUID()}-${nombreArchivoStorage(file.name)}`;
      const { error } = await supabase.storage.from("documentos").upload(path, file, { upsert: false });
      if (error) throw error;
      set("documento_url", path);
      toast.success("Documento subido");
    } catch (e: any) {
      toast.error(e.message ?? "Error al subir");
    } finally { setUploading(false); }
  };

  const save = useMutation({
    mutationFn: async () => {
      const payload: any = { ...form };
      for (const k of ["cliente_id", "vendedor_id", "fecha_vigencia", "fecha_emision", "documento_url"]) {
        if (!payload[k]) payload[k] = null;
      }
      for (const k of ["peso_kg", "volumen_m3", "tarifa_propuesta"]) {
        payload[k] = payload[k] === "" || payload[k] == null ? null : Number(payload[k]);
      }
      const { error } = await supabase.from("cotizaciones").update(payload).eq("id", id);
      if (error) {
        if (error.code === "23505") {
          throw new Error("Ese número de cotización ya está en uso — elige otro.");
        }
        throw error;
      }
    },
    onSuccess: () => {
      toast.success("Cotización de compras actualizada");
      qc.invalidateQueries({ queryKey: ["cotizacion", id] });
      qc.invalidateQueries({ queryKey: ["cotizaciones"] });
    },
    onError: (e: any) => toast.error(e.message),
  });

  const convertir = useMutation({
    mutationFn: async () => {
      if (!c) throw new Error('Cotización no disponible');
      const { data: orden, error } = await supabase.from("ordenes").insert({
        cotizacion_id: id,
        cliente_id: c.cliente_id,
        vendedor_id: (c as any).vendedor_id,
        cot_numero: c.numero,
        cot_tipo_mercancia: (c as any).tipo_mercancia,
        cot_origen: (c as any).origen,
        cot_destino: (c as any).destino,
        cot_incoterm: (c as any).incoterm,
        cot_peso_kg: (c as any).peso_kg,
        cot_volumen_m3: (c as any).volumen_m3,
        cot_tarifa_propuesta: (c as any).tarifa_propuesta,
        cot_moneda: (c as any).moneda,
        cot_fecha_emision: (c as any).fecha_emision,
        cot_fecha_vigencia: (c as any).fecha_vigencia,
        cot_notas: (c as any).notas,
        cot_suplidor: (c as any).suplidor,
        cot_suplidor_rnc: (c as any).suplidor_rnc,
        cot_tipo_operacion: (c as any).tipo_operacion,
        cot_tipo_carga: (c as any).tipo_carga,
        cot_contacto: (c as any).contacto,
      }).select().single();
      if (error) throw error;
      const { error: e2 } = await supabase.from("cotizaciones")
        .update({ orden_id: orden.id, estado: "aprobada" }).eq("id", id);
      if (e2) throw e2;
      await copiarProductos({
        origenTabla: "cotizacion_productos", origenCol: "cotizacion_id", origenId: id,
        destinoTabla: "orden_productos", destinoCol: "orden_id", destinoId: orden.id,
      });
      return orden;
    },
    onSuccess: (o: any) => {
      toast.success(`Orden ${o.numero} creada`);
      qc.invalidateQueries({ queryKey: ["cotizacion", id] });
      qc.invalidateQueries({ queryKey: ["cotizaciones"] });
      nav({ to: "/ordenes/$id", params: { id: o.id } });
    },
    onError: (e: any) => toast.error(e.message ?? "No se pudo convertir"),
  });

  if (!c || !form) return <div className="p-8 text-center text-muted-foreground">Cargando…</div>;

  const set = (k: string, v: any) => setForm({ ...form, [k]: v });

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      <MarcoEncabezado className="sticky top-0 z-20 bg-background border-b pb-3 pt-2 px-6">
        <div className="flex items-center gap-3 flex-wrap">
          <Button variant="ghost" size="sm" asChild><Link to="/cotizaciones"><ArrowLeft className="h-4 w-4 mr-1" />Volver</Link></Button>
        <div className="flex-1 min-w-0">
          <h1 className="font-display text-2xl font-bold flex items-center gap-3 flex-wrap">
            {canEdit ? (
              <Input
                className="font-display text-2xl font-bold h-auto py-0 px-1 w-auto min-w-[8rem] max-w-[16rem] border-transparent hover:border-input focus-visible:border-input bg-transparent"
                value={form.numero}
                onChange={(e) => set("numero", e.target.value)}
              />
            ) : (
              c.numero
            )}
            <Badge className={COTIZACION_ESTADO_CLASS[form.estado] ?? ""}>{cotizacionEstadoLabel(form.estado)}</Badge>
            <BadgeVigencia fecha={form.fecha_vigencia} />
          </h1>
          <p className="text-sm text-muted-foreground">
            Emitida el {fmtLocalDate(c.fecha_emision)}
            {(c as any).clientes?.nombre ? ` · ${(c as any).clientes.nombre}` : ""}
          </p>
        </div>
        {(!readOnly || ordenVinculada || (canEdit && form.estado === "aprobada")) && <BarraAcciones nombre="Acciones de la Cotización"
          principal={!readOnly && <AccionBarra nombre="Guardar cambios" icono={Save} principal onClick={() => save.mutate()} disabled={save.isPending} />}
          secundarias={ordenVinculada ? (
            <AccionBarra nombre={`Ver orden de compras ${ordenVinculada.numero}`} icono={PackagePlus} asChild>
              <Link to="/ordenes/$id" params={{ id: ordenVinculada.id }}>
                <PackagePlus className="size-4" aria-hidden /><span className="barra-accion-texto">Ver orden de compras {ordenVinculada.numero} ↗</span>
              </Link>
            </AccionBarra>
          ) : canEdit && form.estado === "aprobada" ? (
            <AccionBarra nombre={convertir.isPending ? "Convirtiendo…" : "Convertir a Orden de Compras"} icono={PackagePlus} onClick={() => convertir.mutate()} disabled={convertir.isPending} />
          ) : null}
        />}
        </div>
      </MarcoEncabezado>

      <div className="px-6 space-y-6">
      {convertida && (
        <Card className="border-dashed bg-muted/30">
          <CardContent className="py-4 text-sm text-muted-foreground">
            Esta cotización de compras fue convertida a una Orden de Compras y quedó en estado final de <strong>solo lectura</strong>.
          </CardContent>
        </Card>
      )}

      <TarjetaCampos titulo="Identificación" columnas={3} lectura={readOnly}>
        <CampoTarjeta etiqueta="Estado" className="tc-campo-texto">
          {readOnly ? <ValorLectura>{cotizacionEstadoLabel(form.estado)}</ValorLectura> : (
            <Select value={form.estado} onValueChange={(v) => set("estado", v)}>
              <SelectTrigger aria-label="Estado"><SelectValue /></SelectTrigger>
              <SelectContent>{COTIZACION_ESTADOS.map((e) => <SelectItem key={e} value={e}>{cotizacionEstadoLabel(e)}</SelectItem>)}</SelectContent>
            </Select>
          )}
        </CampoTarjeta>
        <CampoTarjeta etiqueta="Cliente" className="tc-campo-texto">
          {readOnly ? <ValorLectura>{(clientes ?? []).find((cl: any) => cl.id === form.cliente_id)?.nombre ?? (c as any).clientes?.nombre ?? "—"}</ValorLectura> : (
            <Select value={form.cliente_id || undefined} onValueChange={(v) => set("cliente_id", v)}>
              <SelectTrigger aria-label="Cliente" className="min-w-0 overflow-hidden [&>span]:min-w-0 [&>span]:truncate"><SelectValue placeholder="Selecciona cliente" /></SelectTrigger>
              <SelectContent>{(clientes ?? []).map((cl: any) => <SelectItem key={cl.id} value={cl.id}>{cl.nombre}</SelectItem>)}</SelectContent>
            </Select>
          )}
        </CampoTarjeta>
        <CampoTarjeta etiqueta="Gestor de Compra asignado" className="tc-campo-texto">
          {readOnly ? <ValorLectura>{(perfiles ?? []).find((p: any) => p.id === form.vendedor_id)?.nombre ?? "—"}</ValorLectura> : (
            <Select value={form.vendedor_id || undefined} onValueChange={(v) => set("vendedor_id", v)}>
              <SelectTrigger aria-label="Gestor de Compra asignado" className="min-w-0 overflow-hidden [&>span]:min-w-0 [&>span]:truncate"><SelectValue placeholder="Selecciona vendedor" /></SelectTrigger>
              <SelectContent>{(perfiles ?? []).map((p: any) => <SelectItem key={p.id} value={p.id}>{p.nombre}</SelectItem>)}</SelectContent>
            </Select>
          )}
        </CampoTarjeta>
      </TarjetaCampos>

      <TarjetaCampos titulo="Datos de la cotización" columnas={4} lectura={readOnly}>
        <CampoTarjeta etiqueta="Tipo de mercancía" className="tc-campo-texto">
          {readOnly ? <ValorLectura>{form.tipo_mercancia || "—"}</ValorLectura> : (
            <Select value={form.tipo_mercancia || undefined} onValueChange={(v) => set("tipo_mercancia", v)}>
              <SelectTrigger aria-label="Tipo de mercancía" className="min-w-0 overflow-hidden [&>span]:min-w-0 [&>span]:truncate"><SelectValue placeholder="Selecciona tipo" /></SelectTrigger>
              <SelectContent>{TIPOS_MERCANCIA.map((t) => <SelectItem key={t} value={t}>{t}</SelectItem>)}</SelectContent>
            </Select>
          )}
        </CampoTarjeta>
        <CampoTarjeta etiqueta="Incoterm" className="tc-campo-texto">
          {readOnly ? <ValorLectura>{form.incoterm || "—"}</ValorLectura>
            : <CatalogoAutocomplete tabla="catalogo_incoterms" value={form.incoterm} onChange={(v) => set("incoterm", v)} />}
        </CampoTarjeta>
        <CampoTarjeta etiqueta="Origen" className="tc-campo-texto">
          {readOnly ? <ValorLectura>{form.origen || "—"}</ValorLectura> : <Input aria-label="Origen" value={form.origen} onChange={(e) => set("origen", e.target.value)} />}
        </CampoTarjeta>
        <CampoTarjeta etiqueta="Destino" className="tc-campo-texto">
          {readOnly ? <ValorLectura>{form.destino || "—"}</ValorLectura> : <Input aria-label="Destino" value={form.destino} onChange={(e) => set("destino", e.target.value)} />}
        </CampoTarjeta>
        <CampoTarjeta etiqueta="Fecha de emisión" className="tc-campo-texto">
          {readOnly ? <ValorLectura>{fechaLectura(form.fecha_emision)}</ValorLectura> : <Input aria-label="Fecha de emisión" type="date" value={form.fecha_emision ?? ""} onChange={(e) => set("fecha_emision", e.target.value)} />}
        </CampoTarjeta>
        <CampoTarjeta etiqueta="Fecha de vencimiento" className="tc-campo-texto">
          {readOnly ? <ValorLectura>{fechaLectura(form.fecha_vigencia)}</ValorLectura> : <Input aria-label="Fecha de vencimiento" type="date" value={form.fecha_vigencia ?? ""} onChange={(e) => set("fecha_vigencia", e.target.value)} />}
        </CampoTarjeta>
        <CampoTarjeta etiqueta="Peso est. (kg)" numerico>
          {readOnly ? <ValorLectura>{numeroLectura(form.peso_kg)}</ValorLectura> : <NumeroCompraInput label="Peso estimado (kg)" value={form.peso_kg ?? ""} onValueChange={(v) => set("peso_kg", v)} />}
        </CampoTarjeta>
        <CampoTarjeta etiqueta="Volumen est. (m³)" numerico>
          {readOnly ? <ValorLectura>{numeroLectura(form.volumen_m3)}</ValorLectura> : <NumeroCompraInput label="Volumen estimado (m³)" value={form.volumen_m3 ?? ""} onValueChange={(v) => set("volumen_m3", v)} />}
        </CampoTarjeta>
        <CampoTarjeta etiqueta="Tarifa propuesta" numerico total style={{ gridColumn: "span 2 / -1" }}>
          {readOnly ? <ValorLectura className="font-semibold">{form.moneda} {numeroLectura(form.tarifa_propuesta, 2)}</ValorLectura> : (
            <div className="tc-par">
              <ImporteCotizacionInput value={form.tarifa_propuesta ?? ""} onValueChange={(v) => set("tarifa_propuesta", v)} />
              <Select value={form.moneda} onValueChange={(v) => set("moneda", v)}>
                <SelectTrigger aria-label="Moneda"><SelectValue /></SelectTrigger>
                <SelectContent>{["USD", "DOP", "EUR"].map((m) => <SelectItem key={m} value={m}>{m}</SelectItem>)}</SelectContent>
              </Select>
            </div>
          )}
        </CampoTarjeta>
      </TarjetaCampos>

      <TarjetaCampos titulo="Exportador / Suplidor y operación" columnas={6} lectura={readOnly}>
        <CampoTarjeta etiqueta="Exportador / Suplidor" className="tc-campo-texto tc-doble">
          {readOnly ? <ValorLectura>{form.suplidor || "—"}</ValorLectura> : (
            <div className="tc-fila">
              <Input aria-label="Exportador / Suplidor" value={form.suplidor ?? ""} onChange={(e) => set("suplidor", e.target.value)} placeholder="Nombre del exportador/suplidor" />
              <TerceroExtranjeroPicker onSelect={(t) => setForm({ ...form, suplidor: t.nombre, suplidor_rnc: t.tid })} />
            </div>
          )}
        </CampoTarjeta>
        <CampoTarjeta etiqueta="TID del exportador" className="tc-campo-texto">
          {readOnly ? <ValorLectura>{form.suplidor_rnc || "—"}</ValorLectura> : <Input aria-label="TID del exportador/suplidor" value={form.suplidor_rnc ?? ""} onChange={(e) => set("suplidor_rnc", e.target.value)} />}
        </CampoTarjeta>
        <CampoTarjeta etiqueta="Tipo de operación" className="tc-campo-texto">
          {readOnly ? <ValorLectura>{form.tipo_operacion || "—"}</ValorLectura> : (
            <Select value={form.tipo_operacion || undefined} onValueChange={(v) => set("tipo_operacion", v)}>
              <SelectTrigger aria-label="Tipo de operación"><SelectValue placeholder="Selecciona…" /></SelectTrigger>
              <SelectContent>{["Importación", "Exportación"].map((t) => <SelectItem key={t} value={t}>{t}</SelectItem>)}</SelectContent>
            </Select>
          )}
        </CampoTarjeta>
        <CampoTarjeta etiqueta="Tipo de carga" className="tc-campo-texto">
          {readOnly ? <ValorLectura>{form.tipo_carga || "—"}</ValorLectura>
            : <CatalogoAutocomplete tabla="catalogo_tipos_carga" value={form.tipo_carga} onChange={(v) => set("tipo_carga", v)} placeholder="Escribe o selecciona…" />}
        </CampoTarjeta>
        <CampoTarjeta etiqueta="Contacto" className="tc-campo-texto">
          {readOnly ? <ValorLectura>{form.contacto || "—"}</ValorLectura> : <Input aria-label="Contacto" value={form.contacto ?? ""} onChange={(e) => set("contacto", e.target.value)} />}
        </CampoTarjeta>
      </TarjetaCampos>

      <ProductosCard tabla="cotizacion_productos" parentId={id} readOnly={readOnly} paisOrigen={form.origen} />
      {correosVinculados.length > 0 && <section className="space-y-2 border-t pt-3">
        <h2 className="font-medium text-[14px]">Correos y documentos vinculados</h2>
        {correosVinculados.map(s => <div key={s.id} className="space-y-1 text-[12px]">
          <div className="font-medium break-words">{s.asunto}</div>
          {(s.bl_awb || s.eta) && <div>BL/AWB: {s.bl_awb ?? '—'} · ETA: {s.eta ? fmtLocalDate(s.eta) : '—'}</div>}
          {(Array.isArray(s.adjuntos) ? s.adjuntos : []).map((a: any, i: number) => <div key={i} className="flex items-center gap-2 flex-wrap"><span className="break-words">{tipoDocumentoCompra(a)}: {a.nombre}</span>{a.storage_path && <DocumentoPreviewButton path={a.storage_path} label="Ver respaldo" size="sm" />}</div>)}
        </div>)}
      </section>}

      <Card>
        <CardHeader><CardTitle className="text-base">Pre-Liquidación estimada de impuestos</CardTitle></CardHeader>
        <CardContent className="flex flex-wrap items-center gap-2">
          <CalcularEstimadoButton cotizacionId={id} readOnly={readOnly} />
          <PreLiquidacionPdfButtonCotizacion cotizacionId={id} />
          <p className="text-xs text-muted-foreground w-full">
            Estimación referencial — sujeta a la liquidación oficial de la Dirección General de Aduanas (DGA).
          </p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle className="text-base">Documento adjunto</CardTitle></CardHeader>
        <CardContent className="space-y-3">
          <div className="flex items-center gap-3 flex-wrap">
            <label className={`inline-flex ${readOnly ? "opacity-50 cursor-not-allowed pointer-events-none" : ""}`}>
              <input type="file" accept="application/pdf,image/*" className="hidden" disabled={readOnly} onChange={(e) => e.target.files?.[0] && uploadFile(e.target.files[0])} />
              <span className="inline-flex items-center gap-1.5 px-3 h-9 rounded-md border bg-background hover:bg-muted cursor-pointer text-sm">
                <Upload className="h-4 w-4" /> {uploading ? "Subiendo…" : "Subir PDF/imagen"}
              </span>
            </label>
            {form.documento_url && (
              <>
                <DocumentoPreviewButton
                  path={form.documento_url}
                  variant="outline"
                  size="sm"
                  icon={<FileText className="h-4 w-4 mr-1" />}
                  label="Ver documento"
                />
                <Button variant="ghost" size="sm" onClick={() => set("documento_url", "")} disabled={readOnly}>Quitar</Button>
              </>
            )}
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle className="text-base">Notas / observaciones</CardTitle></CardHeader>
        <CardContent><Textarea rows={4} value={form.notas} readOnly={readOnly} onChange={(e) => set("notas", e.target.value)} /></CardContent>
      </Card>

      {!readOnly && (
        <div className="flex justify-end">
          <Button onClick={() => save.mutate()} disabled={save.isPending}><Save className="h-4 w-4 mr-1" />Guardar cambios</Button>
        </div>
      )}
      <div aria-hidden className="h-[4.5rem]" />
      </div>
    </div>
  );
}
