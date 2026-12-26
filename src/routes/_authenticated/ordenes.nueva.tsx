import { MarcoEncabezado } from "@/components/marco-comun";
import { createFileRoute, useNavigate, Link } from "@tanstack/react-router";
import { useMutation, useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NumeroCompraInput } from '@/components/numero-compra-input';
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ArrowLeft } from "lucide-react";
import { useState } from "react";
import { toast } from "@/lib/avisos";
import { CatalogoAutocomplete } from "@/components/catalogo-autocomplete";
import { TIPOS_MERCANCIA } from "@/lib/estados-cotizacion";
import { useMyRoles } from "@/lib/auth-hooks";
import { ProductosCard } from "@/components/productos-card";


export const Route = createFileRoute("/_authenticated/ordenes/nueva")({
  head: () => ({ meta: [
    { title: 'Nueva orden de compras | ADECOMEX' },
    { name: 'description', content: 'Registrar una orden de compras con productos y valores estimados.' },
    { property: 'og:title', content: 'Nueva orden de compras | ADECOMEX' },
    { property: 'og:description', content: 'Registrar una orden de compras con productos y valores estimados.' },
    { property: 'og:type', content: 'website' },
    { name: 'twitter:card', content: 'summary' },
  ] }),
  component: NuevaOrden,
});

function NuevaOrden() {
  const nav = useNavigate();
  const { data: roles } = useMyRoles();
  const canEdit = (roles ?? []).some((r) => r === "admin" || r === "vendedor");

  const [form, setForm] = useState<any>({
    cliente_id: "", vendedor_id: "", tipo_mercancia: "", origen: "", destino: "",
    incoterm: "", peso_kg: "", volumen_m3: "", tarifa_propuesta: "", moneda: "USD", notas: "",
  });
  const set = (k: string, v: any) => setForm((f: any) => ({ ...f, [k]: v }));
  const [productos, setProductos] = useState<any[]>([]);


  const { data: clientes } = useQuery({
    queryKey: ["clientes-select"],
    queryFn: async () => (await supabase.from("clientes").select("id,nombre").order("nombre")).data ?? [],
  });
  const { data: perfiles } = useQuery({
    queryKey: ["vendedores-lite"],
    queryFn: async () => {
      const { data } = await supabase.rpc("listar_vendedores");
      return (data ?? []).map((r: any) => ({ id: r.user_id, nombre: r.nombre }));
    },
  });

  const num = (v: any) => (v === "" || v == null ? null : Number(v));

  const create = useMutation({
    mutationFn: async () => {
      const payload: any = {
        cotizacion_id: null,
        cliente_id: form.cliente_id || null,
        vendedor_id: form.vendedor_id || null,
        notas: form.notas || null,
        cot_numero: null,
        cot_fecha_emision: null,
        cot_fecha_vigencia: null,
        cot_notas: null,
        cot_tipo_mercancia: form.tipo_mercancia || null,
        cot_origen: form.origen || null,
        cot_destino: form.destino || null,
        cot_incoterm: form.incoterm || null,
        cot_peso_kg: num(form.peso_kg),
        cot_volumen_m3: num(form.volumen_m3),
        cot_tarifa_propuesta: num(form.tarifa_propuesta),
        cot_moneda: form.moneda || null,
      };
      const { data, error } = await supabase.from("ordenes").insert(payload).select().single();
      if (error) throw error;
      if (productos.length > 0) {
        const filas = productos.map(({ id, ...p }: any, i: number) => ({ ...p, orden_id: data.id, item_no: i + 1 }));
        const { error: eProd } = await (supabase.from("orden_productos") as any).insert(filas);
        if (eProd) throw eProd;
      }
      return data;

    },
    onSuccess: (o: any) => {
      toast.success(`Orden ${o.numero} creada`);
      nav({ to: "/ordenes/$id", params: { id: o.id } });
    },
    onError: (e: any) => toast.error(e.message, { critico: true }),
  });

  if (roles && !canEdit) {
    return (
      <div className="p-6 max-w-xl mx-auto">
        <Card>
          <CardHeader><CardTitle className="text-base text-destructive">Acceso restringido</CardTitle></CardHeader>
          <CardContent className="space-y-3 text-sm text-muted-foreground">
            <p>Solo los roles Gestor de Compra y Administrador pueden crear órdenes de compras.</p>
            <Button asChild variant="outline"><Link to="/ordenes">Volver</Link></Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="p-6 max-w-4xl mx-auto space-y-6">
      <MarcoEncabezado className="flex items-center gap-3">
        <Button variant="ghost" size="sm" asChild><Link to="/ordenes"><ArrowLeft className="h-4 w-4 mr-1" />Volver</Link></Button>
        <div>
          <h1 className="font-display text-2xl font-bold">Nueva orden de compras</h1>
          <p className="text-sm text-muted-foreground">Orden de compras directa, sin cotización de compras previa.</p>
        </div>
      </MarcoEncabezado>

      <form onSubmit={(e) => { e.preventDefault(); create.mutate(); }} className="space-y-6">
        <Card>
          <CardHeader><CardTitle className="text-base">Cliente y responsable</CardTitle></CardHeader>
          <CardContent className="grid gap-4 md:grid-cols-2">
            <div className="grid gap-1.5"><Label>Cliente</Label>
              <Select value={form.cliente_id || undefined} onValueChange={(v) => set("cliente_id", v)}>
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
          <CardHeader><CardTitle className="text-base">Datos de la orden de compras</CardTitle></CardHeader>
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
            <div className="grid gap-1.5"><Label>Tarifa propuesta</Label><Input type="number" step="0.01" value={form.tarifa_propuesta} onChange={(e) => set("tarifa_propuesta", e.target.value)} /></div>
            <div className="grid gap-1.5"><Label>Moneda</Label>
              <Select value={form.moneda} onValueChange={(v) => set("moneda", v)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>{["USD", "DOP", "EUR"].map((m) => <SelectItem key={m} value={m}>{m}</SelectItem>)}</SelectContent>
              </Select>
            </div>
          </CardContent>
        </Card>

        <ProductosCard tabla="orden_productos" items={productos} onItemsChange={setProductos} paisOrigen={form.origen} />


        <Card>
          <CardHeader><CardTitle className="text-base">Notas / observaciones</CardTitle></CardHeader>
          <CardContent><Textarea rows={4} value={form.notas} onChange={(e) => set("notas", e.target.value)} /></CardContent>
        </Card>

        <div className="flex justify-end">
          <Button type="submit" disabled={create.isPending}>{create.isPending ? "Creando…" : "Crear orden de compras"}</Button>
        </div>
      </form>
    </div>
  );
}
