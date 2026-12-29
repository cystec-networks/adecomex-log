import { SearchInput, ListadoSinResultados } from "@/components/busqueda";
import { leerPaginado } from "@/lib/lectura-completa";
import { MarcoEncabezado } from "@/components/marco-comun";
import { BarraAcciones, AccionBarra } from "@/components/barra-acciones";
import { DropdownMenuItem, DropdownMenuLabel } from "@/components/ui/dropdown-menu";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { ORDEN_ESTADOS, ORDEN_ESTADO_CLASS, ordenEstadoLabel } from "@/lib/estados-orden";
import { ArrowLeft, Save, FolderPlus, FolderOpen, ShieldCheck, Plus, Link2 } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { cn } from "@/lib/utils";
import { toast } from "@/lib/avisos";
import { fmtLocalDate } from "@/lib/dates";
import { useMyRoles } from "@/lib/auth-hooks";
import { TarjetaCampos, CampoTarjeta, ValorLectura, numeroLectura } from "@/components/tarjeta-campos";
import { ProductosCard } from "@/components/productos-card";
import { copiarProductos } from "@/lib/copiar-productos";
import { NumeroCompraInput } from "@/components/numero-compra-input";
import { ImporteCotizacionInput } from "@/components/importe-cotizacion-input";
import { CatalogoAutocomplete } from "@/components/catalogo-autocomplete";
import { datosOperativosOrden, guardarOperativosOrden, operativosOrdenSinCambios } from "@/lib/orden-operativa";
import { PortadaOrdenButton } from "@/components/portada-orden-button";

export const Route = createFileRoute("/_authenticated/ordenes/$id")({
  head: () => ({ meta: [
    { title: 'Orden de Compra | ADECOMEX' },
    { name: 'description', content: 'Productos y seguimiento de la orden de compra y su expediente vinculado.' },
    { property: 'og:title', content: 'Orden de Compra | ADECOMEX' },
    { property: 'og:description', content: 'Productos y seguimiento de la orden de compra y su expediente vinculado.' },
    { property: 'og:type', content: 'website' },
    { name: 'twitter:card', content: 'summary' },
  ] }),
  component: DetalleOrden,
});

function ReadOnlyField({ label, value }: { label: string; value: any }) {
  return (
    <div className="grid gap-1">
      <span className="text-[11px] uppercase tracking-wide text-muted-foreground">{label}</span>
      <span className="text-sm">{value === null || value === undefined || value === "" ? "—" : String(value)}</span>
    </div>
  );
}

function DetalleOrden() {
  const { id } = Route.useParams();
  const qc = useQueryClient();
  const nav = useNavigate();
  const { data: roles } = useMyRoles();
  const canEdit = (roles ?? []).some((r) => r === "admin" || r === "vendedor");
  const [vincularOpen, setVincularOpen] = useState(false);
  const [busquedaPermiso, setBusquedaPermiso] = useState("");
  const [selectedPermisoId, setSelectedPermisoId] = useState<string | null>(null);

  const { data: o } = useQuery({
    queryKey: ["orden", id],
    queryFn: async () =>
      (await supabase.from("ordenes").select("*, clientes(nombre), solicitudes(id,numero)").eq("id", id).maybeSingle())
        .data,
  });

  const solicitudVinculada = (o as any)?.solicitudes ?? null;

  const { data: expedienteVinculado } = useQuery({
    queryKey: ["expediente-de-orden", id],
    enabled: !!o,
    queryFn: async () =>
      (await supabase.from("expedientes").select("id,numero").eq("orden_id", id).maybeSingle()).data,
  });

  const { data: permisosVinculados } = useQuery({
    queryKey: ["permisos-por-orden", id],
    enabled: !!o,
    queryFn: async () =>
      (await supabase.from("permisos").select("id,numero,tipo,estado,fecha_vencimiento").eq("orden_id", id).order("created_at", { ascending: false })).data ?? [],
  });

  const { data: permisosDisponibles } = useQuery({
    queryKey: ["permisos-disponibles", id],
    enabled: vincularOpen,
    queryFn: async () =>
      (
        await leerPaginado(() => supabase
          .from("permisos")
          .select("id,numero,tipo,estado,fecha_vencimiento,cliente_id,created_at")
          .is("orden_id", null)
          .is("expediente_id", null)
          .order("created_at", { ascending: false }), "permisos")
      ).data ?? [],
  });

  const disponiblesFiltrados = useMemo(() => {
    const q = busquedaPermiso.trim().toLowerCase();
    const list = (permisosDisponibles ?? []).filter((p: any) =>
      !q ||
      (p.numero ?? "").toLowerCase().includes(q) ||
      (p.tipo ?? "").toLowerCase().includes(q)
    );
    const ordenClienteId = (o as any)?.cliente_id;
    return list.sort((a: any, b: any) => {
      const aSame = a.cliente_id === ordenClienteId ? 1 : 0;
      const bSame = b.cliente_id === ordenClienteId ? 1 : 0;
      if (aSame !== bSame) return bSame - aSame;
      return new Date(b.created_at ?? 0).getTime() - new Date(a.created_at ?? 0).getTime();
    });
  }, [permisosDisponibles, busquedaPermiso, o]);

  const vincularPermiso = useMutation({
    mutationFn: async (permisoId: string) => {
      const { error } = await supabase.from("permisos").update({ orden_id: id }).eq("id", permisoId);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Permiso vinculado a la orden");
      qc.invalidateQueries({ queryKey: ["permisos-por-orden", id] });
      qc.invalidateQueries({ queryKey: ["permisos-disponibles", id] });
      setVincularOpen(false);
      setBusquedaPermiso("");
      setSelectedPermisoId(null);
    },
    onError: (e: any) => toast.error(e.message ?? "No se pudo vincular el permiso"),
  });

  const desvincularPermiso = useMutation({
    mutationFn: async (permisoId: string) => {
      const { error } = await supabase.from("permisos").update({ orden_id: null }).eq("id", permisoId);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Permiso desvinculado");
      qc.invalidateQueries({ queryKey: ["permisos-por-orden", id] });
      qc.invalidateQueries({ queryKey: ["permisos-disponibles", id] });
    },
    onError: (e: any) => toast.error(e.message ?? "No se pudo desvincular el permiso"),
  });

  const convertirExpediente = useMutation({
    mutationFn: async () => {
      if (!o) throw new Error('Orden no disponible');
      const { data: exp, error } = await supabase
        .from("expedientes")
        .insert({
          orden_id: id,
          cliente_id: o.cliente_id,
          suplidor: (o as any).cot_suplidor ?? null,
          suplidor_rnc: (o as any).cot_suplidor_rnc ?? null,
          tipo_operacion: (o as any).cot_tipo_operacion ?? null,
          tipo_carga: (o as any).cot_tipo_carga ?? null,
          contacto_solicitud: (o as any).cot_contacto ?? null,
          incoterm: o.incoterm ?? null,
          pais_origen: o.origen ?? null,
          observaciones: (o as any).notas ?? null,
        } as any)
        .select()
        .single();
      if (error) throw error;
      await copiarProductos({
        origenTabla: "orden_productos", origenCol: "orden_id", origenId: id,
        destinoTabla: "mercancia_items", destinoCol: "expediente_id", destinoId: exp.id,
      });
      await supabase.from("permisos").update({ expediente_id: exp.id }).eq("orden_id", id);
      await supabase.from("auditoria").insert({ entidad: "expedientes", entidad_id: exp.id, accion: "creado" });
      return exp;
    },
    onSuccess: (exp: any) => {
      toast.success(`Expediente ${exp.numero} creado`);
      qc.invalidateQueries({ queryKey: ["expediente-de-orden", id] });
      qc.invalidateQueries({ queryKey: ["expedientes"] });
      nav({ to: "/expedientes/$id", params: { id: exp.id } });
    },
    onError: (e: any) => toast.error(e.message ?? "No se pudo convertir"),
  });

  const [form, setForm] = useState<any>(null);

  useEffect(() => {
    if (o && !form) setForm({ numero: o.numero ?? "", estado: o.estado ?? "abierta", notas: o.notas ?? "", pedido_cliente: (o as any).pedido_cliente ?? "", ...datosOperativosOrden(o) });
  }, [o]);

  const save = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from("ordenes").update({
        numero: form.numero, estado: form.estado, notas: form.notas,
        pedido_cliente: String(form.pedido_cliente ?? "").trim() || null,
        ...guardarOperativosOrden(form),
      }).eq("id", id).select("id").single();
      if (error) {
        if (error.code === "23505") {
          throw new Error("Ese número de orden ya está en uso — elige otro.");
        }
        throw error;
      }
    },
    onSuccess: () => {
      toast.success("Orden actualizada");
      qc.invalidateQueries({ queryKey: ["orden", id] });
      qc.invalidateQueries({ queryKey: ["ordenes"] });
    },
    onError: (e: any) => toast.error(e.message),
  });

  if (!o || !form) return <div className="p-8 text-center text-muted-foreground">Cargando…</div>;

  const money = (v: any, m: any) =>
    v == null ? "—" : `${m ?? "USD"} ${Number(v).toLocaleString("es-DO", { minimumFractionDigits: 2 })}`;

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      <MarcoEncabezado className="sticky top-0 z-20 bg-background border-b pb-3 pt-2 px-6">
        <div className="flex items-center gap-3 flex-wrap">
          <Button variant="ghost" size="sm" asChild><Link to="/ordenes"><ArrowLeft className="h-4 w-4 mr-1" />Volver</Link></Button>
        <div className="flex-1 min-w-0">
          <h1 className="font-display text-2xl font-bold flex items-center gap-3 flex-wrap">
            {canEdit ? (
              <Input
                className="font-display text-2xl font-bold h-auto py-0 px-1 w-auto min-w-[8rem] max-w-[16rem] border-transparent hover:border-input focus-visible:border-input bg-transparent"
                value={form.numero}
                onChange={(e) => setForm({ ...form, numero: e.target.value })}
              />
            ) : (
              o.numero
            )}
            <Badge className={ORDEN_ESTADO_CLASS[form.estado] ?? ""}>{ordenEstadoLabel(form.estado)}</Badge>
          </h1>
          <p className="text-sm text-muted-foreground">
            {(o as any).clientes?.nombre ?? "Sin cliente"} · creada el {fmtLocalDate(o.created_at?.slice(0, 10))}
          </p>
        </div>
        <BarraAcciones nombre="Acciones de la Orden de Compras"
          principal={canEdit && <AccionBarra nombre="Guardar cambios" icono={Save} principal onClick={() => save.mutate()} disabled={save.isPending} />}
          secundarias={expedienteVinculado ? (
            <AccionBarra nombre={`Ver Expediente ${expedienteVinculado.numero}`} icono={FolderPlus} asChild>
              <Link to="/expedientes/$id" params={{ id: expedienteVinculado.id }}>
                <FolderPlus className="size-4" aria-hidden /><span className="barra-accion-texto">Ver Expediente <span className="expediente-numero">{expedienteVinculado.numero}</span> ↗</span>
              </Link>
            </AccionBarra>
          ) : canEdit ? (
            o.estado === "en_transito"
              ? <AccionBarra nombre={convertirExpediente.isPending ? "Convirtiendo…" : "Convertir a Expediente"} icono={FolderPlus} onClick={() => convertirExpediente.mutate()} disabled={convertirExpediente.isPending} />
              : <AccionBarra nombre="Convertir a Expediente" icono={FolderPlus} disabled ayuda="Cambia el estado a 'En Tránsito' para poder convertir a Expediente" />
          ) : null}
          frecuentes={<PortadaOrdenButton ordenId={id} soloIcono disabled={save.isPending || form.numero !== (o.numero ?? "") || form.estado !== o.estado || form.notas !== (o.notas ?? "") || form.pedido_cliente !== ((o as any).pedido_cliente ?? "") || !operativosOrdenSinCambios(form, o)} />}
          mas={solicitudVinculada ? <>
            <DropdownMenuLabel>Relacionados</DropdownMenuLabel>
            <DropdownMenuItem asChild><Link to="/solicitudes/$id" params={{ id: solicitudVinculada.id }}><FolderOpen className="mr-2 size-4" />Ver Solicitud {solicitudVinculada.numero} ↗</Link></DropdownMenuItem>
          </> : undefined}
        />
        </div>
      </MarcoEncabezado>

      <div className="px-6 space-y-6">
      {o.cotizacion_id || o.cot_numero ? (
        <Card className="bg-muted/30 border-dashed">
          <CardHeader className="pb-3 border-b">
            <CardTitle className="text-sm font-semibold uppercase tracking-wide text-primary flex items-center justify-between">
              <span>Datos de la Cotización de Compras Original</span>
              {o.cotizacion_id && (
                <Link to="/cotizaciones/$id" params={{ id: o.cotizacion_id }} className="text-xs font-normal text-primary underline">
                  {o.cot_numero} ↗
                </Link>
              )}
            </CardTitle>
            <p className="text-xs text-muted-foreground">Referencia conservada al momento de la conversión (solo lectura).</p>
          </CardHeader>
          <CardContent className="pt-5 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            <ReadOnlyField label="N° Cotización de Compras" value={o.cot_numero} />
            <ReadOnlyField label="Cliente" value={(o as any).clientes?.nombre} />
            <ReadOnlyField label="Tipo de mercancía" value={o.cot_tipo_mercancia} />
            <ReadOnlyField label="Origen" value={o.cot_origen} />
            <ReadOnlyField label="Destino" value={o.cot_destino} />
            <ReadOnlyField label="Incoterm" value={o.cot_incoterm} />
            <ReadOnlyField label="Peso estimado (kg)" value={o.cot_peso_kg} />
            <ReadOnlyField label="Volumen estimado (m³)" value={o.cot_volumen_m3} />
            <ReadOnlyField label="Tarifa propuesta" value={money(o.cot_tarifa_propuesta, o.cot_moneda)} />
            <ReadOnlyField label="Fecha de emisión" value={fmtLocalDate(o.cot_fecha_emision)} />
            <ReadOnlyField label="Fecha de vigencia" value={fmtLocalDate(o.cot_fecha_vigencia)} />
            <ReadOnlyField label="Notas de la cotización de compras" value={o.cot_notas} />
          </CardContent>
        </Card>
      ) : (
        <Card className="bg-muted/30 border-dashed">
          <CardHeader className="pb-3 border-b">
            <CardTitle className="text-sm font-semibold uppercase tracking-wide text-primary">Datos de la Orden de Compras</CardTitle>
            <p className="text-xs text-muted-foreground">Orden de compras directa: no proviene de una cotización de compras.</p>
          </CardHeader>
          <CardContent className="pt-5 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            <ReadOnlyField label="Cliente" value={(o as any).clientes?.nombre} />
            {o.cot_tipo_mercancia && <ReadOnlyField label="Tipo de mercancía" value={o.cot_tipo_mercancia} />}
            {o.cot_origen && <ReadOnlyField label="Origen" value={o.cot_origen} />}
            {o.cot_destino && <ReadOnlyField label="Destino" value={o.cot_destino} />}
            {o.cot_incoterm && <ReadOnlyField label="Incoterm" value={o.cot_incoterm} />}
            {o.cot_peso_kg != null && <ReadOnlyField label="Peso estimado (kg)" value={o.cot_peso_kg} />}
            {o.cot_volumen_m3 != null && <ReadOnlyField label="Volumen estimado (m³)" value={o.cot_volumen_m3} />}
            {o.cot_tarifa_propuesta != null && (
              <ReadOnlyField label="Tarifa propuesta" value={money(o.cot_tarifa_propuesta, o.cot_moneda)} />
            )}
          </CardContent>
        </Card>
      )}

      <TarjetaCampos titulo="Datos operativos de la Orden de Compras" columnas={6} lectura={!canEdit} id="operativos-orden">
        <CampoTarjeta etiqueta="Origen" className="tc-campo-texto">
          {canEdit ? <Input id="orden-origen" aria-label="Origen" value={form.origen} onChange={(e) => setForm({ ...form, origen: e.target.value })} /> : <ValorLectura>{form.origen || "—"}</ValorLectura>}
        </CampoTarjeta>
        <CampoTarjeta etiqueta="Destino" className="tc-campo-texto">
          {canEdit ? <Input id="orden-destino" aria-label="Destino" value={form.destino} onChange={(e) => setForm({ ...form, destino: e.target.value })} /> : <ValorLectura>{form.destino || "—"}</ValorLectura>}
        </CampoTarjeta>
        <CampoTarjeta etiqueta="Incoterm" className="tc-campo-texto">
          {canEdit ? <CatalogoAutocomplete id="orden-incoterm" tabla="catalogo_incoterms" value={form.incoterm} onChange={(v) => setForm({ ...form, incoterm: v })} />
            : <ValorLectura>{form.incoterm || "—"}</ValorLectura>}
        </CampoTarjeta>
        <CampoTarjeta etiqueta="Peso est. (kg)" numerico>
          {canEdit ? <NumeroCompraInput label="Peso estimado (kg)" value={form.peso_kg} onValueChange={(v) => setForm({ ...form, peso_kg: v })} /> : <ValorLectura>{numeroLectura(form.peso_kg)}</ValorLectura>}
        </CampoTarjeta>
        <CampoTarjeta etiqueta="Volumen est. (m³)" numerico>
          {canEdit ? <NumeroCompraInput label="Volumen estimado (m³)" value={form.volumen_m3} onValueChange={(v) => setForm({ ...form, volumen_m3: v })} /> : <ValorLectura>{numeroLectura(form.volumen_m3)}</ValorLectura>}
        </CampoTarjeta>
        <CampoTarjeta etiqueta={`Tarifa (${form.moneda})`} numerico total>
          {canEdit ? <ImporteCotizacionInput value={form.tarifa_propuesta} onValueChange={(v) => setForm({ ...form, tarifa_propuesta: v })} /> : <ValorLectura className="font-semibold">{numeroLectura(form.tarifa_propuesta, 2)}</ValorLectura>}
        </CampoTarjeta>
      </TarjetaCampos>

      <ProductosCard tabla="orden_productos" parentId={id} readOnly={!canEdit} paisOrigen={form.origen} />

      <Card>
        <CardHeader className="pb-3 border-b">
          <CardTitle className="text-sm font-semibold uppercase tracking-wide text-primary flex items-center justify-between">
            <span className="flex items-center gap-2"><ShieldCheck className="h-4 w-4" />Permisos VUCE vinculados</span>
            {canEdit && (
              <div className="flex items-center gap-2">
                <Button variant="outline" size="sm" onClick={() => setVincularOpen(true)}>
                  <Link2 className="h-4 w-4 mr-1" />Vincular existente
                </Button>
                <Button variant="outline" size="sm" asChild>
                  <Link to="/permisos/nuevo" search={{ orden: id }}>
                    <Plus className="h-4 w-4 mr-1" />Vincular Permiso VUCE
                  </Link>
                </Button>
              </div>
            )}
          </CardTitle>
          <p className="text-xs text-muted-foreground">
            Los permisos vinculados aquí pasan automáticamente al Expediente cuando la Orden se convierte.
          </p>
        </CardHeader>
        <CardContent className="pt-4">
          {(permisosVinculados ?? []).length === 0 ? (
            <p className="text-sm text-muted-foreground">No hay permisos VUCE vinculados a esta orden.</p>
          ) : (
            <div className="border rounded-md overflow-hidden">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-muted/50 text-left text-xs uppercase tracking-wide text-muted-foreground">
                    <th className="px-3 py-2">N° Permiso</th>
                    <th className="px-3 py-2">Tipo</th>
                    <th className="px-3 py-2">Estado</th>
                    <th className="px-3 py-2">Vencimiento</th>
                    <th className="px-3 py-2"></th>
                  </tr>
                </thead>
                <tbody>
                  {(permisosVinculados ?? []).map((p: any) => (
                    <tr key={p.id} className="border-t">
                      <td className="px-3 py-2 font-medium">{p.numero ?? "—"}</td>
                      <td className="px-3 py-2 capitalize">{p.tipo ?? "—"}</td>
                      <td className="px-3 py-2"><Badge variant="outline" className="capitalize">{p.estado}</Badge></td>
                      <td className="px-3 py-2">{fmtLocalDate(p.fecha_vencimiento)}</td>
                      <td className="px-3 py-2 text-right whitespace-nowrap">
                        <Button variant="ghost" size="sm" asChild>
                          <Link to="/permisos/$id" params={{ id: p.id }}>Ver / editar</Link>
                        </Button>
                        {canEdit && (
                          <Button
                            variant="ghost"
                            size="sm"
                            className="text-destructive hover:text-destructive"
                            onClick={() => desvincularPermiso.mutate(p.id)}
                            disabled={desvincularPermiso.isPending}
                          >
                            Desvincular
                          </Button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>


      <Card>
        <CardHeader><CardTitle className="text-base">Orden de Compras</CardTitle></CardHeader>
        <CardContent className="grid gap-4">
          <div className="grid gap-1.5 md:max-w-xs"><Label>Estado</Label>
            <Select value={form.estado} onValueChange={(v) => setForm({ ...form, estado: v })} disabled={!canEdit}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>{ORDEN_ESTADOS.map((e) => <SelectItem key={e} value={e}>{ordenEstadoLabel(e)}</SelectItem>)}</SelectContent>
            </Select>
            {!expedienteVinculado && o.estado !== "en_transito" && (
              <span className="text-[11px] text-amber-700">
                Cambia el estado a "En Tránsito" para poder convertir a Expediente.
              </span>
            )}
          </div>
          <div className="grid gap-1.5 md:max-w-xs"><Label htmlFor="orden-pedido-cliente">Pedido / PO del cliente (opcional)</Label>
            <Input id="orden-pedido-cliente" value={form.pedido_cliente ?? ""} maxLength={80} readOnly={!canEdit} onChange={(e) => setForm({ ...form, pedido_cliente: e.target.value })} />
            <span className="text-[11px] text-muted-foreground">Se usa en «PED.» de las Observaciones del Expediente; si falta, va el número de la Orden.</span>
          </div>
          <div className="grid gap-1.5"><Label>Notas</Label>
            <Textarea rows={4} value={form.notas} readOnly={!canEdit} onChange={(e) => setForm({ ...form, notas: e.target.value })} />
          </div>
        </CardContent>
      </Card>

      <Dialog open={vincularOpen} onOpenChange={setVincularOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Vincular permiso VUCE existente</DialogTitle>
            <DialogDescription>
              Selecciona un permiso libre para asociarlo a esta orden de compra.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <SearchInput
              placeholder="Buscar por número o tipo..."
              value={busquedaPermiso}
              onValueChange={setBusquedaPermiso}
            />
            <div className="max-h-60 overflow-auto border rounded-md">
              {disponiblesFiltrados.length === 0 ? (
                <ListadoSinResultados
                  busqueda={busquedaPermiso}
                  onLimpiarBusqueda={() => setBusquedaPermiso("")}
                  mensajeVacio="No hay permisos disponibles."
                  className="p-3"
                />
              ) : (
                <table className="w-full text-sm">
                  <thead className="bg-muted text-muted-foreground">
                    <tr>
                      <th className="px-3 py-2 text-left font-medium">N° Permiso</th>
                      <th className="px-3 py-2 text-left font-medium">Tipo</th>
                      <th className="px-3 py-2 text-left font-medium">Vence</th>
                    </tr>
                  </thead>
                  <tbody>
                    {disponiblesFiltrados.map((p: any) => (
                      <tr
                        key={p.id}
                        onClick={() => setSelectedPermisoId(p.id)}
                        className={cn(
                          "cursor-pointer border-t",
                          selectedPermisoId === p.id ? "bg-accent" : "hover:bg-muted/50"
                        )}
                      >
                        <td className="px-3 py-2 font-medium">{p.numero ?? "—"}</td>
                        <td className="px-3 py-2 capitalize">{p.tipo}</td>
                        <td className="px-3 py-2">{fmtLocalDate(p.fecha_vencimiento)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setVincularOpen(false)}>Cancelar</Button>
            <Button
              onClick={() => selectedPermisoId && vincularPermiso.mutate(selectedPermisoId)}
              disabled={!selectedPermisoId || vincularPermiso.isPending}
            >
              {vincularPermiso.isPending ? "Vinculando…" : "Confirmar"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <div aria-hidden className="h-[4.5rem]" />
      </div>
    </div>
  );
}
