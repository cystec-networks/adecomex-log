import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { leerPaginado } from "@/lib/lectura-completa";
import { SERVICIOS_TARIFA } from "@/lib/transporte-tarifa";
import { fmtRD } from "@/lib/facturas-ecf";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { toast } from "@/lib/avisos";

const inicial = { cliente_id: "", origen: "", destino: "", tipo_servicio: "normal", desde: "", precio: "", precio_comprobante: "", activo: true };
export function TransporteTarifasCliente() {
  const qc = useQueryClient();
  const [form, setForm] = useState(inicial);
  const [editando, setEditando] = useState<string | null>(null);
  const [abierto, setAbierto] = useState(false);
  const { data: admin = false } = useQuery({ queryKey: ["tarifas-cliente-admin"], queryFn: async () => {
    const { data: u, error } = await supabase.auth.getUser(); if (error) throw error;
    if (!u.user) return false;
    const r = await supabase.from("user_roles").select("role").eq("user_id", u.user.id).eq("role", "admin");
    if (r.error) throw r.error; return !!r.data?.length;
  } });
  const { data: tarifas = [], isError } = useQuery({ queryKey: ["tarifas-cliente-catalogo"], queryFn: async () => (await leerPaginado(() => supabase.from("transporte_tarifas_cliente").select("*,clientes(nombre)"), "tarifas de venta")).data });
  const { data: clientes = [] } = useQuery({ queryKey: ["tarifas-clientes"], queryFn: async () => (await leerPaginado(() => supabase.from("clientes").select("id,nombre"), "clientes para tarifas")).data });
  const guardar = useMutation({ mutationFn: async () => {
    if (!admin) throw new Error("Solo Administrador puede modificar tarifas");
    if (!form.cliente_id || !form.origen.trim() || !form.destino.trim() || !form.desde || !(Number(form.precio) > 0) || (form.precio_comprobante && !(Number(form.precio_comprobante) > 0))) throw new Error("Completa cliente, ruta, vigencia y un precio válido");
    const payload = { ...form, origen: form.origen.trim(), destino: form.destino.trim(), precio: Number(form.precio), precio_comprobante: form.precio_comprobante ? Number(form.precio_comprobante) : null };
    const r = editando ? await supabase.from("transporte_tarifas_cliente").update(payload).eq("id", editando) : await supabase.from("transporte_tarifas_cliente").insert(payload);
    if (r.error) throw r.error;
  }, onSuccess: () => { toast.success("Tarifa guardada con Auditoría"); setAbierto(false); qc.invalidateQueries({ queryKey: ["tarifas-cliente-catalogo"] }); qc.invalidateQueries({ queryKey: ["transportes-tarifas-venta"] }); qc.invalidateQueries({ queryKey: ["transporte-tarifa-resumen"] }); qc.invalidateQueries({ queryKey: ["vinculacion-candidatos"] }); qc.invalidateQueries({ queryKey: ["vinculacion-por-claves"] }); qc.invalidateQueries({ queryKey: ["vinculacion-buscar"] }); }, onError: (e: Error) => toast.error(e.message) });
  return <Card>
    <CardHeader className="flex flex-row items-center justify-between gap-2"><CardTitle className="text-base">Tarifas de venta al cliente</CardTitle>{admin && <Button type="button" onClick={() => { setForm(inicial); setEditando(null); setAbierto(true); }}>Nueva tarifa de cliente</Button>}</CardHeader>
    <CardContent className="space-y-2">
      <p className="text-xs text-muted-foreground">Venta por cliente, servicio, ruta y fecha. No cambia el comprobante ni el pago al transportista. Sin coincidencia: «Sin tarifa ajustada» y precio del comprobante.</p>
      {isError && <p className="text-destructive text-xs">No se pudieron leer las tarifas.</p>}
      <ul className="space-y-2">{tarifas.map((t) => <li key={t.id} className="flex flex-wrap justify-between gap-2 rounded border p-2 text-xs"><div><p className="font-semibold">{t.clientes?.nombre} · {t.origen} → {t.destino} · {SERVICIOS_TARIFA.find((s) => s.value === t.tipo_servicio)?.label}</p><p>{fmtRD(t.precio)} por viaje · desde {t.desde.split("-").reverse().join("/")} · {t.activo ? "Activa" : "Inactiva"}{t.precio_comprobante != null && ` · Comprobante de referencia ${fmtRD(t.precio_comprobante)}`}</p></div>{admin && <Button variant="outline" type="button" size="sm" aria-label={`Editar tarifa de ${t.clientes?.nombre}`} onClick={() => { setEditando(t.id); setForm({ cliente_id: t.cliente_id, origen: t.origen, destino: t.destino, desde: t.desde, tipo_servicio: t.tipo_servicio, precio: String(t.precio), precio_comprobante: t.precio_comprobante == null ? "" : String(t.precio_comprobante), activo: t.activo }); setAbierto(true); }}>Editar</Button>}</li>)}</ul>
    </CardContent>
    <Dialog open={abierto} onOpenChange={setAbierto}><DialogContent><DialogHeader><DialogTitle>{editando ? "Editar tarifa de cliente" : "Nueva tarifa de cliente"}</DialogTitle><DialogDescription>Solo Administrador. Cada cambio queda en Auditoría; el comprobante no se reescribe.</DialogDescription></DialogHeader>
      <form id="tarifa-cliente-form" className="grid gap-3" onSubmit={(e) => { e.preventDefault(); guardar.mutate(); }}>
        <div className="min-w-0 space-y-1"><Label htmlFor="tarifa-cliente">Cliente</Label><Select value={form.cliente_id} onValueChange={(v) => setForm({ ...form, cliente_id: v })}><SelectTrigger id="tarifa-cliente"><SelectValue placeholder="Selecciona cliente" /></SelectTrigger><SelectContent>{clientes.map((c) => <SelectItem key={c.id} value={c.id}>{c.nombre}</SelectItem>)}</SelectContent></Select></div>
        <div className="min-w-0 space-y-1"><Label htmlFor="tarifa-servicio">Tipo de servicio</Label><Select value={form.tipo_servicio} onValueChange={(v) => setForm({ ...form, tipo_servicio: v })}><SelectTrigger id="tarifa-servicio"><SelectValue /></SelectTrigger><SelectContent>{SERVICIOS_TARIFA.map((s) => <SelectItem key={s.value} value={s.value}>{s.label}</SelectItem>)}</SelectContent></Select></div>
        {([['origen','Origen'],['destino','Destino'],['desde','Vigente desde'],['precio','Tarifa de venta por viaje (RD$)'],['precio_comprobante','Precio de referencia del comprobante (RD$)']] as const).map(([campo, etiqueta]) => <div key={campo} className="min-w-0 space-y-1"><Label htmlFor={`tarifa-${campo}`}>{etiqueta}</Label><Input id={`tarifa-${campo}`} type={campo === "desde" ? "date" : "text"} inputMode={campo.includes("precio") ? "decimal" : "text"} required={campo !== "precio_comprobante"} value={form[campo]} onChange={(e) => setForm({ ...form, [campo]: e.target.value })} /></div>)}
        <label className="flex gap-2 text-xs"><input type="checkbox" checked={form.activo} onChange={(e) => setForm({ ...form, activo: e.target.checked })} /> Tarifa activa</label>
      </form>
      <DialogFooter><Button type="button" variant="outline" onClick={() => setAbierto(false)}>Cancelar</Button><Button type="submit" form="tarifa-cliente-form" disabled={guardar.isPending || !admin}>Guardar tarifa</Button></DialogFooter>
    </DialogContent></Dialog>
  </Card>;
}