import { MarcoEncabezado } from "@/components/marco-comun";
import { createFileRoute, useNavigate, Link } from "@tanstack/react-router";
import { useMutation, useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ImporteCotizacionInput } from '@/components/importe-cotizacion-input';
import { NumeroCompraInput } from '@/components/numero-compra-input';
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ArrowLeft, Upload, FileText } from "lucide-react";
import { useState } from "react";
import { toast } from "@/lib/avisos";
import { CatalogoAutocomplete } from "@/components/catalogo-autocomplete";
import { TIPOS_MERCANCIA } from "@/lib/estados-cotizacion";
import { useMyRoles } from "@/lib/auth-hooks";
import { ProductosCard } from "@/components/productos-card";
import { TerceroExtranjeroPicker } from "@/components/terceros-extranjeros";
import { DocumentoPreviewButton } from "@/components/documento-preview-dialog";
import { EscanearBlButton, EscanearFacturaButton } from "@/components/escanear-documento-expediente-buttons";
import type { OcrExtraction } from "@/lib/ai-ocr.functions";


import { nombreArchivoStorage } from "@/lib/nombre-archivo-storage";
export const Route = createFileRoute("/_authenticated/cotizaciones/nueva")({
  head: () => ({ meta: [
    { title: 'Nueva cotización de compra | ADECOMEX' },
    { name: 'description', content: 'Registrar productos, importes y documentos de una nueva cotización de compra.' },
    { property: 'og:title', content: 'Nueva cotización de compra | ADECOMEX' },
    { property: 'og:description', content: 'Registrar productos, importes y documentos de una nueva cotización de compra.' },
    { property: 'og:type', content: 'website' },
    { name: 'twitter:card', content: 'summary' },
  ] }),
  component: NuevaCotizacion,
});

function NuevaCotizacion() {
  const nav = useNavigate();
  const { data: roles, isLoading: rolesLoading } = useMyRoles();
  const canEdit = (roles ?? []).some((r) => r === "admin" || r === "vendedor");

  const [form, setForm] = useState<any>({
    cliente_id: "", vendedor_id: "", tipo_mercancia: "", origen: "", destino: "",
    incoterm: "", peso_kg: "", volumen_m3: "", tarifa_propuesta: "", moneda: "USD",
    fecha_emision: new Date().toISOString().slice(0, 10), fecha_vigencia: "", notas: "",
    suplidor: "", suplidor_rnc: "", tipo_operacion: "Importación", tipo_carga: "", contacto: "",
    documento_url: "",
  });
  const set = (k: string, v: any) => setForm((f: any) => ({ ...f, [k]: v }));
  const [productos, setProductos] = useState<any[]>([]);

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


  const { data: clientes } = useQuery({
    queryKey: ["clientes-select"],
    queryFn: async () => (await supabase.from("clientes").select("id,nombre,contacto").order("nombre")).data ?? [],
  });
  const { data: perfiles } = useQuery({
    queryKey: ["vendedores-lite"],
    queryFn: async () => {
      const { data } = await supabase.rpc("listar_vendedores");
      return (data ?? []).map((r: any) => ({ id: r.user_id, nombre: r.nombre }));
    },
  });

  const create = useMutation({
    mutationFn: async () => {
      if (!canEdit) throw new Error("No tienes permiso para crear cotizaciones.");
      const payload: any = { ...form };
      for (const k of ["cliente_id", "vendedor_id", "fecha_vigencia", "documento_url"]) {
        if (!payload[k]) payload[k] = null;
      }
      for (const k of ["peso_kg", "volumen_m3", "tarifa_propuesta"]) {
        payload[k] = payload[k] === "" ? null : Number(payload[k]);
      }
      const { data, error } = await supabase.from("cotizaciones").insert(payload).select().single();
      if (error) throw error;
      if (productos.length > 0) {
        const filas = productos.map(({ id, ...p }: any, i: number) => ({ ...p, cotizacion_id: data.id, item_no: i + 1 }));
        const { error: eProd } = await (supabase.from("cotizacion_productos") as any).insert(filas);
        if (eProd) throw eProd;
      }
      return data;

    },
    onSuccess: (c: any) => {
      toast.success(`Cotización ${c.numero} creada`);
      nav({ to: "/cotizaciones/$id", params: { id: c.id } });
    },
    onError: (e: any) => toast.error(e.message),
  });

  if (rolesLoading) {
    return <div className="p-6 text-sm text-muted-foreground">Verificando permisos…</div>;
  }

  if (!canEdit) {
    return (
      <div className="p-6 max-w-xl mx-auto">
        <Card>
          <CardHeader><CardTitle className="text-base text-destructive">Acceso restringido</CardTitle></CardHeader>
          <CardContent className="space-y-3 text-sm text-muted-foreground">
            <p>Solo los roles Gestor de Compra y Administrador pueden crear cotizaciones de compras.</p>
            <Button asChild variant="outline"><Link to="/cotizaciones">Volver</Link></Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  const aplicarOcr = (res: OcrExtraction) => {
    setForm((f: any) => ({
      ...f,
      suplidor: f.suplidor || res.suplidor || f.suplidor,
      origen: f.origen || res.puerto_salida || f.origen,
      destino: f.destino || res.puerto_arribo || f.destino,
      incoterm: f.incoterm || res.incoterm || f.incoterm,
      peso_kg: f.peso_kg || (res.peso_bruto_kg != null ? String(res.peso_bruto_kg) : f.peso_kg),
      tipo_mercancia: f.tipo_mercancia || f.tipo_mercancia,
      notas: [f.notas, res.descripcion_mercancia || res.productos].filter(Boolean).join("\n"),
    }));
    if (res.cliente && clientes) {
      const match = clientes.find(
        (c: any) =>
          c.nombre.toLowerCase().includes(res.cliente!.toLowerCase()) ||
          res.cliente!.toLowerCase().includes(c.nombre.toLowerCase()),
      );
      if (match) setForm((f: any) => ({ ...f, cliente_id: match.id, contacto: (match.contacto ?? "").toString().trim() }));
    }
  };

  return (
    <div className="p-6 max-w-4xl mx-auto space-y-6">
      <MarcoEncabezado className="flex items-center gap-3 flex-wrap">
        <Button variant="ghost" size="sm" asChild><Link to="/cotizaciones"><ArrowLeft className="h-4 w-4 mr-1" />Volver</Link></Button>
        <div className="flex-1 min-w-40">
          <h1 className="font-display text-2xl font-bold">Nueva cotización de compras</h1>
          <p className="text-sm text-muted-foreground">Captura inicial del flujo comercial.</p>
        </div>
        <div className="flex items-center gap-2">
          <EscanearBlButton onExtracted={aplicarOcr} />
          <EscanearFacturaButton onExtracted={aplicarOcr} />
        </div>
      </MarcoEncabezado>

      <form onSubmit={(e) => { e.preventDefault(); create.mutate(); }} className="space-y-6">
        <Card>
          <CardHeader><CardTitle className="text-base">Cliente y responsable</CardTitle></CardHeader>
          <CardContent className="grid gap-4 md:grid-cols-2">
            <div className="grid gap-1.5"><Label>Cliente</Label>
              <Select value={form.cliente_id || undefined} onValueChange={(v) => {
                const c = (clientes ?? []).find((cl: any) => cl.id === v);
                setForm((f: any) => ({ ...f, cliente_id: v, contacto: (c?.contacto ?? "").toString().trim() }));
              }}>
                <SelectTrigger><SelectValue placeholder="Selecciona cliente" /></SelectTrigger>
                <SelectContent>{(clientes ?? []).map((c: any) => <SelectItem key={c.id} value={c.id}>{c.nombre}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="grid gap-1.5"><Label>Gestor de Compra asignado</Label>
              <Select value={form.vendedor_id || undefined} onValueChange={(v) => set("vendedor_id", v)}>
                <SelectTrigger><SelectValue placeholder="Selecciona vendedor" /></SelectTrigger>
                <SelectContent>{(perfiles ?? []).map((p: any) => <SelectItem key={p.id} value={p.id}>{p.nombre}</SelectItem>)}</SelectContent>
              </Select>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle className="text-base">Datos de la cotización de compras</CardTitle></CardHeader>
          <CardContent className="grid gap-4 md:grid-cols-2">
            <div className="grid gap-1.5"><Label>Tipo de mercancía</Label>
              <Select value={form.tipo_mercancia || undefined} onValueChange={(v) => set("tipo_mercancia", v)}>
                <SelectTrigger><SelectValue placeholder="Selecciona tipo" /></SelectTrigger>
                <SelectContent>{TIPOS_MERCANCIA.map((t) => <SelectItem key={t} value={t}>{t}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="grid gap-1.5"><Label>Incoterm</Label>
              <CatalogoAutocomplete tabla="catalogo_incoterms" value={form.incoterm} onChange={(v) => set("incoterm", v)} />
            </div>
            <div className="grid gap-1.5"><Label>Origen</Label><Input value={form.origen} onChange={(e) => set("origen", e.target.value)} /></div>
            <div className="grid gap-1.5"><Label>Destino</Label><Input value={form.destino} onChange={(e) => set("destino", e.target.value)} /></div>
            <div className="grid gap-1.5"><Label>Peso estimado (kg)</Label><NumeroCompraInput label="Peso estimado (kg)" value={form.peso_kg} onValueChange={(v) => set("peso_kg", v)} /></div>
            <div className="grid gap-1.5"><Label>Volumen estimado (m³)</Label><NumeroCompraInput label="Volumen estimado (m³)" value={form.volumen_m3} onValueChange={(v) => set("volumen_m3", v)} /></div>
            <div className="grid gap-1.5"><Label>Tarifa propuesta</Label><ImporteCotizacionInput value={form.tarifa_propuesta} onValueChange={(v) => set("tarifa_propuesta", v)} /></div>
            <div className="grid gap-1.5"><Label>Moneda</Label>
              <Select value={form.moneda} onValueChange={(v) => set("moneda", v)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>{["USD", "DOP", "EUR"].map((m) => <SelectItem key={m} value={m}>{m}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="grid gap-1.5"><Label>Fecha de emisión</Label><Input type="date" value={form.fecha_emision} onChange={(e) => set("fecha_emision", e.target.value)} /></div>
            <div className="grid gap-1.5"><Label>Fecha de vigencia</Label><Input type="date" value={form.fecha_vigencia} onChange={(e) => set("fecha_vigencia", e.target.value)} /></div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle className="text-base">Exportador / Suplidor y operación</CardTitle></CardHeader>
          <CardContent className="grid gap-4 md:grid-cols-2">
            <div className="grid gap-1.5">
              <div className="flex items-center justify-between gap-2">
                <Label>Exportador / Suplidor</Label>
                <TerceroExtranjeroPicker
                  onSelect={(t) => setForm((f: any) => ({ ...f, suplidor: t.nombre, suplidor_rnc: t.tid }))}
                />
              </div>
              <Input value={form.suplidor} onChange={(e) => set("suplidor", e.target.value)} placeholder="Nombre del exportador/suplidor" />
            </div>
            <div className="grid gap-1.5"><Label>TID del exportador/suplidor</Label>
              <Input value={form.suplidor_rnc} onChange={(e) => set("suplidor_rnc", e.target.value)} placeholder="TID del exportador/suplidor" />
            </div>
            <div className="grid gap-1.5"><Label>Tipo de operación</Label>
              <Select value={form.tipo_operacion || undefined} onValueChange={(v) => set("tipo_operacion", v)}>
                <SelectTrigger><SelectValue placeholder="Selecciona…" /></SelectTrigger>
                <SelectContent>{["Importación", "Exportación"].map((t) => <SelectItem key={t} value={t}>{t}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="grid gap-1.5"><Label>Tipo de carga</Label>
              <CatalogoAutocomplete tabla="catalogo_tipos_carga" value={form.tipo_carga} onChange={(v) => set("tipo_carga", v)} placeholder="Escribe o selecciona…" />
            </div>
            <div className="grid gap-1.5"><Label>Contacto</Label>
              <Input value={form.contacto} onChange={(e) => set("contacto", e.target.value)} />
            </div>
          </CardContent>
        </Card>

        <ProductosCard tabla="cotizacion_productos" items={productos} onItemsChange={setProductos} paisOrigen={form.origen} />



        <Card>
          <CardHeader><CardTitle className="text-base">Documento adjunto</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            <div className="flex items-center gap-3 flex-wrap">
              <label className="inline-flex">
                <input type="file" accept="application/pdf,image/*" className="hidden" onChange={(e) => e.target.files?.[0] && uploadFile(e.target.files[0])} />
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
                  <Button variant="ghost" size="sm" onClick={() => set("documento_url", "")}>Quitar</Button>
                </>
              )}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle className="text-base">Notas / observaciones</CardTitle></CardHeader>
          <CardContent><Textarea rows={4} value={form.notas} onChange={(e) => set("notas", e.target.value)} /></CardContent>
        </Card>

        <div className="flex justify-end">
          <Button type="submit" disabled={create.isPending}>{create.isPending ? "Creando…" : "Crear cotización de compras"}</Button>
        </div>
      </form>
    </div>
  );
}
