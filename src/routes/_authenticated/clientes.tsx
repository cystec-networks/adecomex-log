import { SearchInput, ListadoSinResultados } from "@/components/busqueda";
import { MarcoEncabezado } from "@/components/marco-comun";
import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { CardTitle } from "@/components/ui/card";
import { PaginaTabla, TarjetaTabla, ContenidoTabla, ZonaTabla, BarraTabla } from "@/components/tabla-zona";
import { ColumnasTablaMenu, useColumnasTabla } from "@/components/tabla-columnas";
import type { ColumnaTabla } from "@/lib/tabla-columnas";
import { useCurrentUser } from "@/lib/auth-hooks";
import { TarjetaCampos, CampoTarjeta } from "@/components/tarjeta-campos";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Plus, Pencil, AlertCircle } from "lucide-react";
import { useState } from "react";
import { toast } from "@/lib/avisos";

export const Route = createFileRoute("/_authenticated/clientes")({
  head: () => ({ meta: [
    { title: "Clientes | ADECOMEX Flow" },
    { name: "description", content: "Clientes: consulta y gestión en ADECOMEX Flow." },
    { property: "og:title", content: "Clientes | ADECOMEX Flow" },
    { property: "og:description", content: "Clientes: consulta y gestión en ADECOMEX Flow." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  component: Clientes,
});

/** Nombre y Acciones siempre a la vista; el resto lo elige cada persona con «Columnas». */
const COLUMNAS = [
  { id: "nombre", etiqueta: "Nombre", fija: true },
  { id: "rnc", etiqueta: "RNC" },
  { id: "contacto", etiqueta: "Contacto" },
  { id: "email", etiqueta: "Email" },
  { id: "telefono", etiqueta: "Teléfono" },
  { id: "acciones", etiqueta: "Acciones", fija: true },
] as const satisfies readonly ColumnaTabla[];

const empty = { nombre: "", rnc: "", contacto: "", email: "", telefono: "", direccion: "", registrado_proindustria: false };

function Clientes() {
  const qc = useQueryClient();
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<any>(null);
  const [form, setForm] = useState<any>(empty);
  const [asignarCorreo, setAsignarCorreo] = useState(false);
  const [nuevoCorreo, setNuevoCorreo] = useState("");
  const { user: usuarioActual } = useCurrentUser();
  const columnas = useColumnasTabla(usuarioActual?.id, "clientes", COLUMNAS);
  const { ve } = columnas;

  const { data: clientes } = useQuery({
    queryKey: ["clientes"],
    queryFn: async () => (await supabase.from("clientes").select("*").order("created_at", { ascending: false })).data ?? [],
  });

  const save = useMutation({
    mutationFn: async (payload: any) => {
      const { correo_generado: _cg, ...rest } = payload;
      const clean = { ...rest, email: rest.email?.trim() ? rest.email.trim() : null };
      if (editing) {
        const { error } = await supabase.from("clientes").update(clean).eq("id", editing.id);
        if (error) throw error;
      } else {
        const { error } = await supabase.from("clientes").insert(clean);
        if (error) throw error;
      }
    },
    onSuccess: () => {
      toast.success(editing ? "Cliente actualizado" : "Cliente creado");
      qc.invalidateQueries({ queryKey: ["clientes"] });
      resetDialog();
    },
    onError: (e: any) => toast.error(e.message),
  });

  const asignarCorreoReal = useMutation({
    mutationFn: async () => {
      const { data, error } = await supabase.functions.invoke("actualizar-correo-cliente", {
        body: { cliente_id: editing.id, nuevo_correo: nuevoCorreo.trim().toLowerCase() },
      });
      if (error) throw error;
      if ((data as any)?.error) throw new Error((data as any).error);
      return data as any;
    },
    onSuccess: (data: any) => {
      if (data?.warning) toast.warning(data.warning);
      else toast.success("Correo real asignado");
      qc.invalidateQueries({ queryKey: ["clientes"] });
      resetDialog();
    },
    onError: (e: any) => toast.error(e.message),
  });

  function resetDialog() {
    setOpen(false); setEditing(null); setForm(empty); setAsignarCorreo(false); setNuevoCorreo("");
  }

  const filtered = (clientes ?? []).filter((c: any) =>
    !q || c.nombre?.toLowerCase().includes(q.toLowerCase()) || c.rnc?.includes(q)
  );

  const isGen = editing?.correo_generado;

  return (
    <PaginaTabla className="mx-auto w-full max-w-[1600px] p-4">
      <MarcoEncabezado className="flex items-center justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold">Clientes</h1>
          <p className="text-sm text-muted-foreground">Empresas consignatarias registradas.</p>
        </div>
        <Dialog open={open} onOpenChange={(o) => { setOpen(o); if (!o) resetDialog(); }}>
          <DialogTrigger asChild>
            <Button onClick={() => { setEditing(null); setForm(empty); }}><Plus className="h-4 w-4 mr-1" />Nuevo cliente</Button>
          </DialogTrigger>
          <DialogContent className="max-w-2xl">
            <DialogHeader>
              <DialogTitle>{editing ? "Editar cliente" : "Nuevo cliente"}</DialogTitle>
            </DialogHeader>
            <form
              className="grid gap-3"
              onSubmit={(e) => { e.preventDefault(); save.mutate(form); }}
            >
              <TarjetaCampos titulo="Datos del cliente" columnas={4}
                pie={<div className="tc-pie">
                  <label className="flex items-center gap-2 text-sm cursor-pointer">
                    <input type="checkbox" className="h-4 w-4" checked={!!form.registrado_proindustria} onChange={(e) => setForm({ ...form, registrado_proindustria: e.target.checked })} />
                    <span>Empresa registrada en PROINDUSTRIA <span className="text-xs text-muted-foreground">(solo informativo; el 9% se marca por partida)</span></span>
                  </label>
                  <div className="grid gap-1"><Label className="text-xs">Dirección</Label><Textarea rows={2} value={form.direccion ?? ""} onChange={(e) => setForm({ ...form, direccion: e.target.value })} /></div>
                </div>}>
                <CampoTarjeta etiqueta="Nombre / Razón social *" className="tc-campo-texto tc-doble"><Input aria-label="Nombre / Razón social" required value={form.nombre} onChange={(e) => setForm({ ...form, nombre: e.target.value })} /></CampoTarjeta>
                <CampoTarjeta etiqueta="RNC" className="tc-campo-texto"><Input aria-label="RNC" value={form.rnc ?? ""} onChange={(e) => setForm({ ...form, rnc: e.target.value })} /></CampoTarjeta>
                <CampoTarjeta etiqueta="Teléfono" className="tc-campo-texto"><Input aria-label="Teléfono" value={form.telefono ?? ""} onChange={(e) => setForm({ ...form, telefono: e.target.value })} /></CampoTarjeta>
                <CampoTarjeta etiqueta="Contacto" className="tc-campo-texto tc-doble"><Input aria-label="Contacto" value={form.contacto ?? ""} onChange={(e) => setForm({ ...form, contacto: e.target.value })} /></CampoTarjeta>
                <CampoTarjeta etiqueta="Email (opcional)" className="tc-campo-texto tc-doble">
                  <div className="tc-celda">
                  {editing && isGen ? (
                    <>
                      <Input value={form.email ?? ""} disabled className="text-muted-foreground" />
                      <p className="text-xs text-muted-foreground">Correo generado automáticamente, no se usa para comunicación.</p>
                      {!asignarCorreo ? (
                        <Button type="button" size="sm" variant="outline" onClick={() => setAsignarCorreo(true)}>
                          Asignar correo real
                        </Button>
                      ) : (
                        <div className="grid gap-1.5">
                          <Input
                            type="email"
                            placeholder="cliente@dominio.com"
                            value={nuevoCorreo}
                            onChange={(e) => setNuevoCorreo(e.target.value)}
                          />
                          <div className="flex gap-2">
                            <Button
                              type="button"
                              size="sm"
                              disabled={asignarCorreoReal.isPending || !nuevoCorreo.trim()}
                              onClick={() => asignarCorreoReal.mutate()}
                            >
                              {asignarCorreoReal.isPending ? "Guardando…" : "Guardar correo real"}
                            </Button>
                            <Button type="button" size="sm" variant="ghost" onClick={() => { setAsignarCorreo(false); setNuevoCorreo(""); }}>Cancelar</Button>
                          </div>
                        </div>
                      )}
                    </>
                  ) : (
                    <Input type="email" value={form.email ?? ""} onChange={(e) => setForm({ ...form, email: e.target.value })} />
                  )}
                  </div>
                </CampoTarjeta>
              </TarjetaCampos>
              <DialogFooter><Button type="submit" disabled={save.isPending}>Guardar</Button></DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
      </MarcoEncabezado>

      <TarjetaTabla>
        <BarraTabla>
          <CardTitle className="text-base flex-1 min-w-[120px] whitespace-nowrap">{filtered.length} clientes</CardTitle>
          <SearchInput placeholder="Buscar por nombre o RNC…" value={q} onValueChange={setQ} className="h-8 min-w-0 max-w-xs flex-1 basis-32" inputClassName="h-8" />
          <ColumnasTablaMenu {...columnas} />
        </BarraTabla>
        <ContenidoTabla className="p-0">
          {filtered.length === 0 ? (
            <div className="px-4 py-8 text-center text-sm text-muted-foreground"><ListadoSinResultados busqueda={q} onLimpiarBusqueda={() => setQ("")} mensajeVacio="Sin clientes registrados." /></div>
          ) : (
            <ZonaTabla aria-label="Clientes">
              <table className="w-full text-sm">
                <thead className="text-xs text-muted-foreground">
                  <tr>
                    <th data-tabla-id className="text-left px-4 py-2 whitespace-nowrap">Nombre</th>
                    {ve("rnc") && <th className="text-left px-3 py-2 whitespace-nowrap">RNC</th>}
                    {ve("contacto") && <th className="text-left px-3 py-2 whitespace-nowrap">Contacto</th>}
                    {ve("email") && <th className="text-left px-3 py-2 whitespace-nowrap">Email</th>}
                    {ve("telefono") && <th className="text-left px-3 py-2 whitespace-nowrap">Teléfono</th>}
                    <th data-tabla-acciones className="text-right py-2 uppercase">Acciones</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((c: any) => (
                    <tr key={c.id} className="hover:bg-muted/40">
                      <td data-tabla-id className="px-4 py-2 font-medium whitespace-nowrap"><span className="inline-block max-w-[340px] truncate align-bottom" title={c.nombre}>{c.nombre}</span>{c.registrado_proindustria && <Badge variant="outline" className="ml-2 text-[10px] border-emerald-300 text-emerald-700">PROINDUSTRIA</Badge>}</td>
                      {ve("rnc") && <td className="px-3 py-2 whitespace-nowrap text-muted-foreground">{c.rnc ?? "—"}</td>}
                      {ve("contacto") && <td className="px-3 py-2 whitespace-nowrap">{c.contacto ?? "—"}</td>}
                      {ve("email") && <td className="px-3 py-2 whitespace-nowrap">
                        <div className="flex items-center gap-2">
                          <span className={c.correo_generado ? "text-muted-foreground italic" : ""}>{c.email ?? "—"}</span>
                          {c.correo_generado && (
                            <Badge variant="outline" className="gap-1 text-[10px]">
                              <AlertCircle className="h-3 w-3" />Sin correo real
                            </Badge>
                          )}
                        </div>
                      </td>}
                      {ve("telefono") && <td className="px-3 py-2 whitespace-nowrap">{c.telefono ?? "—"}</td>}
                      <td data-tabla-acciones className="py-2 text-right">
                        <Button variant="ghost" size="sm" aria-label={`Editar cliente ${c.nombre}`} onClick={() => { setEditing(c); setForm({ ...empty, ...c }); setOpen(true); }}>
                          <Pencil className="h-4 w-4" />
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </ZonaTabla>
          )}
        </ContenidoTabla>
      </TarjetaTabla>
    </PaginaTabla>
  );
}
