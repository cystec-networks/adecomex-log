import { leerTodasLasFilas } from "@/lib/lectura-completa";
import { MarcoEncabezado } from "@/components/marco-comun";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { BadgeAeropuerto } from "@/components/badge-aeropuerto";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { RotateCcw, Trash2, ShieldAlert } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { fmtLocalDate } from "@/lib/dates";
import { fmtRD } from "@/lib/facturas-ecf";
import { useMyRoles } from "@/lib/auth-hooks";
import { TablaPapeleraDocumentos } from "@/components/documentos-papelera";

type Kind = "expedientes" | "solicitudes" | "permisos" | "transportes" | "cotizaciones" | "ordenes" | "facturas_ecf" | "operaciones_logistica" | "gastos";

export const Route = createFileRoute("/_authenticated/expedientes/papelera")({
  head: () => ({ meta: [
    { title: "Papelera de Reciclaje | ADECOMEX Flow" },
    { name: "description", content: "Papelera de Reciclaje: consulta y gestión en ADECOMEX Flow." },
    { property: "og:title", content: "Papelera de Reciclaje | ADECOMEX Flow" },
    { property: "og:description", content: "Papelera de Reciclaje: consulta y gestión en ADECOMEX Flow." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  component: Papelera,
});

function Papelera() {
  const qc = useQueryClient();
  const { data: roles, isLoading: rolesLoading } = useMyRoles();
  const isAdmin = roles?.includes("admin");

  const [tab, setTab] = useState<Kind | "documentos">("expedientes");
  const [toRestore, setToRestore] = useState<{ kind: Kind; id: string; numero: string } | null>(null);
  const [toDelete, setToDelete] = useState<{ kind: Kind; id: string; numero: string } | null>(null);
  const [confirmText, setConfirmText] = useState("");

  const expedientes = useQuery({
    queryKey: ["papelera-expedientes"],
    enabled: !!isAdmin,
    queryFn: () => leerTodasLasFilas((a, b) => supabase
      .from("expedientes")
      .select("*, clientes(nombre)")
      .not("eliminado_en", "is", null).order("eliminado_en", { ascending: false }).order("id").range(a, b), "la Papelera"),
  });

  const solicitudes = useQuery({
    queryKey: ["papelera-solicitudes"],
    enabled: !!isAdmin,
    queryFn: () => leerTodasLasFilas((a, b) => supabase
      .from("solicitudes")
      .select("*, clientes(nombre)")
      .not("eliminado_en", "is", null).order("eliminado_en", { ascending: false }).order("id").range(a, b), "la Papelera"),
  });

  const permisos = useQuery({
    queryKey: ["papelera-permisos"],
    enabled: !!isAdmin,
    queryFn: () => leerTodasLasFilas((a, b) => supabase
      .from("permisos")
      .select("*, clientes(nombre), expedientes(numero)")
      .not("eliminado_en", "is", null).order("eliminado_en", { ascending: false }).order("id").range(a, b), "la Papelera"),
  });

  const transportes = useQuery({
    queryKey: ["papelera-transportes"],
    enabled: !!isAdmin,
    queryFn: () => leerTodasLasFilas((a, b) => supabase
      .from("transportes")
      .select("*, clientes(nombre), expedientes(numero)")
      .not("eliminado_en", "is", null).order("eliminado_en", { ascending: false }).order("id").range(a, b), "la Papelera"),
  });

  const cotizaciones = useQuery({
    queryKey: ["papelera-cotizaciones"],
    enabled: !!isAdmin,
    queryFn: () => leerTodasLasFilas((a, b) => supabase
      .from("cotizaciones")
      .select("*, clientes(nombre)")
      .not("eliminado_en", "is", null).order("eliminado_en", { ascending: false }).order("id").range(a, b), "la Papelera"),
  });

  const ordenes = useQuery({
    queryKey: ["papelera-ordenes"],
    enabled: !!isAdmin,
    queryFn: () => leerTodasLasFilas((a, b) => supabase
      .from("ordenes")
      .select("*, clientes(nombre)")
      .not("eliminado_en", "is", null).order("eliminado_en", { ascending: false }).order("id").range(a, b), "la Papelera"),
  });

  const facturas = useQuery({
    queryKey: ["papelera-facturas_ecf"],
    enabled: !!isAdmin,
    queryFn: () => leerTodasLasFilas((a, b) => supabase
      .from("facturas_ecf")
      .select("*")
      .not("eliminado_en", "is", null).order("eliminado_en", { ascending: false }).order("id").range(a, b), "la Papelera"),
  });

  const operacionesLogistica = useQuery({
    queryKey: ["papelera-operaciones_logistica"],
    enabled: !!isAdmin,
    queryFn: () => leerTodasLasFilas((a, b) => supabase
      .from("operaciones_logistica")
      .select("*, clientes(nombre)")
      .not("eliminado_en", "is", null).order("eliminado_en", { ascending: false }).order("id").range(a, b), "la Papelera"),
  });

  const gastos = useQuery({
    queryKey: ["papelera-gastos"],
    enabled: !!isAdmin,
    queryFn: () => leerTodasLasFilas((a, b) => supabase
      .from("gastos")
      .select("id, concepto, monto, fecha, deleted_at, expedientes(numero)")
      .not("deleted_at", "is", null).order("deleted_at", { ascending: false }).order("id").range(a, b), "la Papelera"),
  });

  const restoreMut = useMutation({
    mutationFn: async ({ kind, id }: { kind: Kind; id: string }) => {
      const { error } = kind === "gastos"
        ? await supabase.from("gastos").update({ deleted_at: null, deleted_by: null }).eq("id", id)
        : await supabase.from(kind).update({ eliminado_en: null, eliminado_por: null }).eq("id", id);
      if (error) throw error;
    },
    onSuccess: (_d, vars) => {
      const label: Record<Kind, string> = {
        expedientes: "Expediente restaurado",
        solicitudes: "Solicitud restaurada",
        permisos: "Permiso VUCE restaurado",
        transportes: "Transporte restaurado",
        cotizaciones: "Cotización restaurada",
        ordenes: "Orden restaurada",
        facturas_ecf: "Factura restaurada",
        operaciones_logistica: "Operación logística restaurada",
        gastos: "Gasto restaurado",
      };

      toast.success(label[vars.kind]);
      qc.invalidateQueries({ queryKey: [vars.kind] });
      qc.invalidateQueries({ queryKey: [`papelera-${vars.kind}`] });
      if (vars.kind === "operaciones_logistica") qc.invalidateQueries({ queryKey: ["operaciones-logistica"] });
      setToRestore(null);
    },
    onError: (e: any) => toast.error(e.message ?? "No se pudo restaurar"),
  });

  const deleteMut = useMutation({
    mutationFn: async ({ kind, id }: { kind: Kind; id: string }) => {
      const { error } = await supabase.from(kind).delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: (_d, vars) => {
      toast.success("Registro eliminado permanentemente");
      qc.invalidateQueries({ queryKey: [`papelera-${vars.kind}`] });
      setToDelete(null);
      setConfirmText("");
    },
    onError: (e: any) => toast.error(e.message ?? "No se pudo eliminar"),
  });

  if (rolesLoading) return <div className="p-6 text-sm text-muted-foreground">Cargando…</div>;

  if (!isAdmin) {
    return (
      <div className="p-4 md:p-6 max-w-2xl mx-auto">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-destructive">
              <ShieldAlert className="h-5 w-5" /> Acceso restringido
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-sm text-muted-foreground">
            <p>La Papelera de Reciclaje solo está disponible para usuarios con rol <strong>Administrador</strong>.</p>
            <Button asChild variant="outline"><Link to="/expedientes">Volver a Expedientes</Link></Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  const expRows = expedientes.data ?? [];
  const solRows = solicitudes.data ?? [];
  const perRows = permisos.data ?? [];
  const trRows = transportes.data ?? [];
  const cotRows = cotizaciones.data ?? [];
  const ordRows = ordenes.data ?? [];
  const facRows = facturas.data ?? [];
  const logRows = operacionesLogistica.data ?? [];
  const gasRows = gastos.data ?? [];


  return (
    <div className="p-4 md:p-6 space-y-6 max-w-[1600px] mx-auto">
      <MarcoEncabezado>
        <h1 className="font-display text-2xl font-bold flex items-center gap-2">
          <Trash2 className="h-6 w-6" /> Papelera de Reciclaje
        </h1>
        <p className="text-sm text-muted-foreground">
          Registros eliminados. Puedes restaurarlos o borrarlos definitivamente.
        </p>
      </MarcoEncabezado>

      <Tabs value={tab} onValueChange={(v) => setTab(v as Kind | "documentos")}>
        {/* Diez pestañas: bajan de línea en vez de ensanchar la página. */}
        <TabsList className="h-auto max-w-full flex-wrap justify-start">
          <TabsTrigger value="expedientes">Expedientes ({expRows.length})</TabsTrigger>
          <TabsTrigger value="solicitudes">Solicitudes ({solRows.length})</TabsTrigger>
          <TabsTrigger value="permisos">Permisos VUCE ({perRows.length})</TabsTrigger>
          <TabsTrigger value="transportes">Transportes ({trRows.length})</TabsTrigger>
          <TabsTrigger value="cotizaciones">Cotizaciones ({cotRows.length})</TabsTrigger>
          <TabsTrigger value="ordenes">Órdenes ({ordRows.length})</TabsTrigger>
          <TabsTrigger value="facturas_ecf">Facturas ({facRows.length})</TabsTrigger>
          <TabsTrigger value="operaciones_logistica">Logística ({logRows.length})</TabsTrigger>
          <TabsTrigger value="gastos">Gastos ({gasRows.length})</TabsTrigger>
          <TabsTrigger value="documentos">Documentos</TabsTrigger>

        </TabsList>

        <TabsContent value="expedientes">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Expedientes eliminados: {expRows.length}</CardTitle>
            </CardHeader>
            <CardContent className="p-0 overflow-x-auto">
              {expRows.length === 0 ? (
                <div className="px-4 py-8 text-center text-muted-foreground text-sm">Sin expedientes en papelera.</div>
              ) : (
                <table className="w-full text-sm">
                  <thead className="text-xs text-muted-foreground border-b bg-muted/20">
                    <tr>
                      <th className="text-left px-4 py-2">Expediente</th>
                      <th className="text-left">Cliente</th>
                      <th className="text-left">DUA</th>
                      <th className="text-left">BL / AWB</th>
                      <th className="text-left">ETA</th>
                      <th className="text-left">Puerto Arribo</th>
                      <th className="text-left">Estado</th>
                      <th className="text-left">Eliminado el</th>
                      <th className="text-right px-4 py-2">Acciones</th>
                    </tr>
                  </thead>
                  <tbody>
                    {expRows.map((e: any) => (
                      <tr key={e.id} className="border-b last:border-0 hover:bg-muted/40">
                        <td className="px-4 py-2 expediente-numero">{e.numero}</td>
                        <td>{e.clientes?.nombre ?? "—"}</td>
                        <td className="text-xs">{e.numero_dua ?? "—"}</td>
                        <td className="text-muted-foreground">{e.bl_awb ?? "—"}</td>
                        <td>{fmtLocalDate(e.fecha_compromiso)}</td>
                        <td className="text-xs">
                          <span className="inline-flex items-center gap-1.5">
                            {e.puerto_arribo ?? "—"}
                            <BadgeAeropuerto codigo={e.puerto_arribo_codigo} compacto />
                          </span>
                        </td>
                        <td><Badge variant="outline">{e.estado?.replace("_"," ")}</Badge></td>
                        <td className="text-xs text-muted-foreground">{e.eliminado_en ? new Date(e.eliminado_en).toLocaleString("es-DO") : "—"}</td>
                        <td className="px-4 py-2 text-right whitespace-nowrap">
                          <Button variant="ghost" size="sm" onClick={() => setToRestore({ kind: "expedientes", id: e.id, numero: e.numero })}>
                            <RotateCcw className="h-4 w-4 mr-1" /> Restaurar
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            className="text-destructive hover:text-destructive"
                            onClick={() => { setToDelete({ kind: "expedientes", id: e.id, numero: e.numero }); setConfirmText(""); }}
                          >
                            <Trash2 className="h-4 w-4 mr-1" /> Eliminar
                          </Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="solicitudes">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Solicitudes eliminadas: {solRows.length}</CardTitle>
            </CardHeader>
            <CardContent className="p-0 overflow-x-auto">
              {solRows.length === 0 ? (
                <div className="px-4 py-8 text-center text-muted-foreground text-sm">Sin solicitudes en papelera.</div>
              ) : (
                <table className="w-full text-sm">
                  <thead className="text-xs text-muted-foreground border-b bg-muted/20">
                    <tr>
                      <th className="text-left px-4 py-2">Número</th>
                      <th className="text-left">Cliente</th>
                      <th className="text-left">Tipo</th>
                      <th className="text-left">Origen</th>
                      <th className="text-left">Arribo</th>
                      <th className="text-left">Prioridad</th>
                      <th className="text-left">Estado</th>
                      <th className="text-left">Eliminado el</th>
                      <th className="text-right px-4 py-2">Acciones</th>
                    </tr>
                  </thead>
                  <tbody>
                    {solRows.map((s: any) => (
                      <tr key={s.id} className="border-b last:border-0 hover:bg-muted/40">
                        <td className="px-4 py-2 font-medium">{s.numero}</td>
                        <td>{s.clientes?.nombre ?? "—"}</td>
                        <td className="text-muted-foreground">{s.tipo_operacion ?? "—"}</td>
                        <td>{s.origen ?? "—"}</td>
                        <td>{fmtLocalDate(s.fecha_arribo_est)}</td>
                        <td><Badge className="bg-muted text-muted-foreground border-transparent">{s.prioridad}</Badge></td>
                        <td><Badge className="bg-primary/10 text-primary border-transparent">{s.estado?.replace("_"," ")}</Badge></td>
                        <td className="text-xs text-muted-foreground">{s.eliminado_en ? new Date(s.eliminado_en).toLocaleString("es-DO") : "—"}</td>
                        <td className="px-4 py-2 text-right whitespace-nowrap">
                          <Button variant="ghost" size="sm" onClick={() => setToRestore({ kind: "solicitudes", id: s.id, numero: s.numero })}>
                            <RotateCcw className="h-4 w-4 mr-1" /> Restaurar
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            className="text-destructive hover:text-destructive"
                            onClick={() => { setToDelete({ kind: "solicitudes", id: s.id, numero: s.numero }); setConfirmText(""); }}
                          >
                            <Trash2 className="h-4 w-4 mr-1" /> Eliminar
                          </Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="permisos">
          <Card>
            <CardHeader><CardTitle className="text-base">Permisos VUCE eliminados: {perRows.length}</CardTitle></CardHeader>
            <CardContent className="p-0 overflow-x-auto">
              {perRows.length === 0 ? (
                <div className="px-4 py-8 text-center text-muted-foreground text-sm">Sin permisos VUCE en papelera.</div>
              ) : (
                <table className="w-full text-sm">
                  <thead className="text-xs text-muted-foreground border-b bg-muted/20">
                    <tr>
                      <th className="text-left px-4 py-2">N° Permiso VUCE</th>
                      <th className="text-left">Expediente</th>
                      <th className="text-left">Cliente</th>
                      <th className="text-left">Tipo</th>
                      <th className="text-left">Estado</th>
                      <th className="text-left">Vence</th>
                      <th className="text-left">Eliminado el</th>
                      <th className="text-right px-4 py-2">Acciones</th>
                    </tr>
                  </thead>
                  <tbody>
                    {perRows.map((p: any) => (
                      <tr key={p.id} className="border-b last:border-0 hover:bg-muted/40">
                        <td className="px-4 py-2 font-medium">{p.numero}</td>
                        <td className="text-xs expediente-numero">{p.expedientes?.numero ?? "—"}</td>
                        <td>{p.clientes?.nombre ?? "—"}</td>
                        <td className="text-muted-foreground">{p.tipo ?? "—"}</td>
                        <td><Badge variant="outline">{p.estado?.replace("_"," ")}</Badge></td>
                        <td className="text-xs">{fmtLocalDate(p.fecha_vencimiento)}</td>
                        <td className="text-xs text-muted-foreground">{p.eliminado_en ? new Date(p.eliminado_en).toLocaleString("es-DO") : "—"}</td>
                        <td className="px-4 py-2 text-right whitespace-nowrap">
                          <Button variant="ghost" size="sm" onClick={() => setToRestore({ kind: "permisos", id: p.id, numero: p.numero })}>
                            <RotateCcw className="h-4 w-4 mr-1" /> Restaurar
                          </Button>
                          <Button variant="ghost" size="sm" className="text-destructive hover:text-destructive"
                            onClick={() => { setToDelete({ kind: "permisos", id: p.id, numero: p.numero }); setConfirmText(""); }}>
                            <Trash2 className="h-4 w-4 mr-1" /> Eliminar
                          </Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="transportes">
          <Card>
            <CardHeader><CardTitle className="text-base">Transportes eliminados: {trRows.length}</CardTitle></CardHeader>
            <CardContent className="p-0 overflow-x-auto">
              {trRows.length === 0 ? (
                <div className="px-4 py-8 text-center text-muted-foreground text-sm">Sin transportes en papelera.</div>
              ) : (
                <table className="w-full text-sm">
                  <thead className="text-xs text-muted-foreground border-b bg-muted/20">
                    <tr>
                      <th className="text-left px-4 py-2">N° Viaje</th>
                      <th className="text-left">Expediente</th>
                      <th className="text-left">Cliente</th>
                      <th className="text-left">Tipo</th>
                      <th className="text-left">Transportista</th>
                      <th className="text-left">ETA</th>
                      <th className="text-left">Estado</th>
                      <th className="text-left">Eliminado el</th>
                      <th className="text-right px-4 py-2">Acciones</th>
                    </tr>
                  </thead>
                  <tbody>
                    {trRows.map((t: any) => (
                      <tr key={t.id} className="border-b last:border-0 hover:bg-muted/40">
                        <td className="px-4 py-2 font-medium">{t.numero_viaje}</td>
                        <td className="text-xs expediente-numero">{t.expedientes?.numero ?? "—"}</td>
                        <td>{t.clientes?.nombre ?? "—"}</td>
                        <td className="text-muted-foreground">{t.tipo ?? "—"}</td>
                        <td>{t.transportista ?? "—"}</td>
                        <td className="text-xs">{fmtLocalDate(t.eta)}</td>
                        <td><Badge variant="outline">{t.estado?.replace("_"," ")}</Badge></td>
                        <td className="text-xs text-muted-foreground">{t.eliminado_en ? new Date(t.eliminado_en).toLocaleString("es-DO") : "—"}</td>
                        <td className="px-4 py-2 text-right whitespace-nowrap">
                          <Button variant="ghost" size="sm" onClick={() => setToRestore({ kind: "transportes", id: t.id, numero: t.numero_viaje })}>
                            <RotateCcw className="h-4 w-4 mr-1" /> Restaurar
                          </Button>
                          <Button variant="ghost" size="sm" className="text-destructive hover:text-destructive"
                            onClick={() => { setToDelete({ kind: "transportes", id: t.id, numero: t.numero_viaje }); setConfirmText(""); }}>
                            <Trash2 className="h-4 w-4 mr-1" /> Eliminar
                          </Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="cotizaciones">
          <Card>
            <CardHeader><CardTitle className="text-base">Cotizaciones eliminadas: {cotRows.length}</CardTitle></CardHeader>
            <CardContent className="p-0 overflow-x-auto">
              {cotRows.length === 0 ? (
                <div className="px-4 py-8 text-center text-muted-foreground text-sm">Sin cotizaciones en papelera.</div>
              ) : (
                <table className="w-full text-sm">
                  <thead className="text-xs text-muted-foreground border-b bg-muted/20">
                    <tr>
                      <th className="text-left px-4 py-2">Número</th>
                      <th className="text-left">Cliente</th>
                      <th className="text-left">Mercancía</th>
                      <th className="text-left">Origen</th>
                      <th className="text-left">Destino</th>
                      <th className="text-left">Vigencia</th>
                      <th className="text-left">Estado</th>
                      <th className="text-left">Eliminado el</th>
                      <th className="text-right px-4 py-2">Acciones</th>
                    </tr>
                  </thead>
                  <tbody>
                    {cotRows.map((c: any) => (
                      <tr key={c.id} className="border-b last:border-0 hover:bg-muted/40">
                        <td className="px-4 py-2 font-medium">{c.numero}</td>
                        <td>{c.clientes?.nombre ?? "—"}</td>
                        <td className="text-muted-foreground">{c.tipo_mercancia ?? "—"}</td>
                        <td>{c.origen ?? "—"}</td>
                        <td>{c.destino ?? "—"}</td>
                        <td className="text-xs">{fmtLocalDate(c.fecha_vigencia)}</td>
                        <td><Badge variant="outline">{c.estado?.replace("_", " ")}</Badge></td>
                        <td className="text-xs text-muted-foreground">{c.eliminado_en ? new Date(c.eliminado_en).toLocaleString("es-DO") : "—"}</td>
                        <td className="px-4 py-2 text-right whitespace-nowrap">
                          <Button variant="ghost" size="sm" onClick={() => setToRestore({ kind: "cotizaciones", id: c.id, numero: c.numero })}>
                            <RotateCcw className="h-4 w-4 mr-1" /> Restaurar
                          </Button>
                          <Button variant="ghost" size="sm" className="text-destructive hover:text-destructive"
                            onClick={() => { setToDelete({ kind: "cotizaciones", id: c.id, numero: c.numero }); setConfirmText(""); }}>
                            <Trash2 className="h-4 w-4 mr-1" /> Eliminar
                          </Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="ordenes">
          <Card>
            <CardHeader><CardTitle className="text-base">Órdenes eliminadas: {ordRows.length}</CardTitle></CardHeader>
            <CardContent className="p-0 overflow-x-auto">
              {ordRows.length === 0 ? (
                <div className="px-4 py-8 text-center text-muted-foreground text-sm">Sin órdenes en papelera.</div>
              ) : (
                <table className="w-full text-sm">
                  <thead className="text-xs text-muted-foreground border-b bg-muted/20">
                    <tr>
                      <th className="text-left px-4 py-2">Número</th>
                      <th className="text-left">Cotización</th>
                      <th className="text-left">Cliente</th>
                      <th className="text-left">Estado</th>
                      <th className="text-left">Eliminado el</th>
                      <th className="text-right px-4 py-2">Acciones</th>
                    </tr>
                  </thead>
                  <tbody>
                    {ordRows.map((o: any) => (
                      <tr key={o.id} className="border-b last:border-0 hover:bg-muted/40">
                        <td className="px-4 py-2 font-medium">{o.numero}</td>
                        <td className="text-xs text-muted-foreground">{o.cot_numero ?? "—"}</td>
                        <td>{o.clientes?.nombre ?? "—"}</td>
                        <td><Badge variant="outline">{o.estado}</Badge></td>
                        <td className="text-xs text-muted-foreground">{o.eliminado_en ? new Date(o.eliminado_en).toLocaleString("es-DO") : "—"}</td>
                        <td className="px-4 py-2 text-right whitespace-nowrap">
                          <Button variant="ghost" size="sm" onClick={() => setToRestore({ kind: "ordenes", id: o.id, numero: o.numero })}>
                            <RotateCcw className="h-4 w-4 mr-1" /> Restaurar
                          </Button>
                          <Button variant="ghost" size="sm" className="text-destructive hover:text-destructive"
                            onClick={() => { setToDelete({ kind: "ordenes", id: o.id, numero: o.numero }); setConfirmText(""); }}>
                            <Trash2 className="h-4 w-4 mr-1" /> Eliminar
                          </Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="facturas_ecf">
          <Card>
            <CardHeader><CardTitle className="text-base">Facturas eliminadas: {facRows.length}</CardTitle></CardHeader>
            <CardContent className="p-0 overflow-x-auto">
              {facRows.length === 0 ? (
                <div className="px-4 py-8 text-center text-muted-foreground text-sm">Sin facturas en papelera.</div>
              ) : (
                <table className="w-full text-sm">
                  <thead className="text-xs text-muted-foreground border-b bg-muted/20">
                    <tr>
                      <th className="text-left px-4 py-2">e-NCF</th>
                      <th className="text-left">Cliente</th>
                      <th className="text-left">Tipo</th>
                      <th className="text-right">Monto Total</th>
                      <th className="text-left">Fecha Emisión</th>
                      <th className="text-left">Eliminado el</th>
                      <th className="text-right px-4 py-2">Acciones</th>
                    </tr>
                  </thead>
                  <tbody>
                    {facRows.map((f: any) => (
                      <tr key={f.id} className="border-b last:border-0 hover:bg-muted/40">
                        <td className="px-4 py-2 font-mono font-medium">{f.encf}</td>
                        <td>
                          <div className="font-medium">{f.cliente_razon_social ?? "—"}</div>
                          {f.cliente_rnc && <div className="text-xs text-muted-foreground">RNC {f.cliente_rnc}</div>}
                        </td>
                        <td><Badge variant="outline">{f.tipo_comprobante}</Badge></td>
                        <td className="text-right font-semibold">{fmtRD(f.monto_total)}</td>
                        <td className="text-xs">{fmtLocalDate(f.fecha_emision)}</td>
                        <td className="text-xs text-muted-foreground">{f.eliminado_en ? new Date(f.eliminado_en).toLocaleString("es-DO") : "—"}</td>
                        <td className="px-4 py-2 text-right whitespace-nowrap">
                          <Button variant="ghost" size="sm" onClick={() => setToRestore({ kind: "facturas_ecf", id: f.id, numero: f.encf })}>
                            <RotateCcw className="h-4 w-4 mr-1" /> Restaurar
                          </Button>
                          <Button variant="ghost" size="sm" className="text-destructive hover:text-destructive"
                            onClick={() => { setToDelete({ kind: "facturas_ecf", id: f.id, numero: f.encf }); setConfirmText(""); }}>
                            <Trash2 className="h-4 w-4 mr-1" /> Eliminar
                          </Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="operaciones_logistica">
          <Card>
            <CardHeader><CardTitle className="text-base">Operaciones logísticas eliminadas: {logRows.length}</CardTitle></CardHeader>
            <CardContent className="p-0 overflow-x-auto">
              {logRows.length === 0 ? (
                <div className="px-4 py-8 text-center text-muted-foreground text-sm">Sin operaciones logísticas en papelera.</div>
              ) : (
                <table className="w-full text-sm">
                  <thead className="text-xs text-muted-foreground border-b bg-muted/20">
                    <tr>
                      <th className="text-left px-4 py-2">Número</th>
                      <th className="text-left">Cliente</th>
                      <th className="text-left">Tipo</th>
                      <th className="text-left">Estado</th>
                      <th className="text-left">Eliminado el</th>
                      <th className="text-right px-4 py-2">Acciones</th>
                    </tr>
                  </thead>
                  <tbody>
                    {logRows.map((o: any) => (
                      <tr key={o.id} className="border-b last:border-0 hover:bg-muted/40">
                        <td className="px-4 py-2 font-medium">{o.numero}</td>
                        <td>{o.clientes?.nombre ?? "—"}</td>
                        <td className="capitalize text-muted-foreground">{o.tipo ?? "—"}</td>
                        <td><Badge variant="outline">{o.estado?.replaceAll("_", " ")}</Badge></td>
                        <td className="text-xs text-muted-foreground">{o.eliminado_en ? new Date(o.eliminado_en).toLocaleString("es-DO") : "—"}</td>
                        <td className="px-4 py-2 text-right whitespace-nowrap">
                          <Button variant="ghost" size="sm" onClick={() => setToRestore({ kind: "operaciones_logistica", id: o.id, numero: o.numero })}>
                            <RotateCcw className="h-4 w-4 mr-1" /> Restaurar
                          </Button>
                          <Button variant="ghost" size="sm" className="text-destructive hover:text-destructive"
                            onClick={() => { setToDelete({ kind: "operaciones_logistica", id: o.id, numero: o.numero }); setConfirmText(""); }}>
                            <Trash2 className="h-4 w-4 mr-1" /> Eliminar
                          </Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </CardContent>
          </Card>
        </TabsContent>
        <TabsContent value="documentos">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Documentos de Expedientes eliminados</CardTitle>
              <p className="text-xs text-muted-foreground">Se pueden restaurar durante 30 días; solo el Administrador los borra definitivamente.</p>
            </CardHeader>
            <CardContent className="p-0">
              <TablaPapeleraDocumentos />
            </CardContent>
          </Card>
        </TabsContent>
        <TabsContent value="gastos">
          <Card>
            <CardHeader><CardTitle className="text-base">Gastos eliminados: {gasRows.length}</CardTitle></CardHeader>
            <CardContent className="p-0 overflow-x-auto">
              {gasRows.length === 0 ? (
                <div className="px-4 py-8 text-center text-muted-foreground text-sm">Sin gastos en papelera.</div>
              ) : (
                <table className="w-full text-sm">
                  <thead className="text-xs text-muted-foreground border-b bg-muted/20">
                    <tr>
                      <th className="text-left px-4 py-2">Expediente</th>
                      <th className="text-left">Concepto</th>
                      <th className="text-right">Monto</th>
                      <th className="text-left pl-4">Fecha</th>
                      <th className="text-left">Eliminado el</th>
                      <th className="text-right px-4 py-2">Acciones</th>
                    </tr>
                  </thead>
                  <tbody>
                    {gasRows.map((g: any) => {
                      const etiqueta = `${g.concepto ?? "Gasto"} · ${g.expedientes?.numero ?? ""}`;
                      return (
                        <tr key={g.id} className="border-b last:border-0 hover:bg-muted/40">
                          <td className="px-4 py-2 expediente-numero">{g.expedientes?.numero ?? "—"}</td>
                          <td>{g.concepto ?? "—"}</td>
                          <td className="text-right tabular-nums">{fmtRD(Number(g.monto || 0))}</td>
                          <td className="pl-4">{g.fecha ? fmtLocalDate(g.fecha) : "—"}</td>
                          <td className="text-xs text-muted-foreground">{g.deleted_at ? new Date(g.deleted_at).toLocaleString("es-DO") : "—"}</td>
                          <td className="px-4 py-2 text-right whitespace-nowrap">
                            <Button variant="ghost" size="sm" onClick={() => setToRestore({ kind: "gastos", id: g.id, numero: etiqueta })}>
                              <RotateCcw className="h-4 w-4 mr-1" /> Restaurar
                            </Button>
                            <Button variant="ghost" size="sm" className="text-destructive hover:text-destructive"
                              onClick={() => { setToDelete({ kind: "gastos", id: g.id, numero: etiqueta }); setConfirmText(""); }}>
                              <Trash2 className="h-4 w-4 mr-1" /> Eliminar
                            </Button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>



      <AlertDialog open={!!toRestore} onOpenChange={(o) => !o && setToRestore(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Restaurar registro</AlertDialogTitle>
            <AlertDialogDescription>
              El registro <strong className={toRestore?.kind === "expedientes" ? "expediente-numero" : ""}>{toRestore?.numero}</strong> volverá a la lista principal.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={restoreMut.isPending}>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              disabled={restoreMut.isPending}
              onClick={(ev) => { ev.preventDefault(); if (toRestore) restoreMut.mutate({ kind: toRestore.kind, id: toRestore.id }); }}
            >
              {restoreMut.isPending ? "Restaurando…" : "Restaurar"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={!!toDelete} onOpenChange={(o) => { if (!o) { setToDelete(null); setConfirmText(""); } }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="flex items-center gap-2 text-destructive">
              <ShieldAlert className="h-5 w-5" /> Eliminar definitivamente
            </AlertDialogTitle>
            <AlertDialogDescription asChild>
              <div className="space-y-3">
                <p>
                  Esta acción es <strong>irreversible</strong>. Se borrará el registro <strong className={toDelete?.kind === "expedientes" ? "expediente-numero" : ""}>{toDelete?.numero}</strong> junto
                  con sus datos asociados.
                </p>
                <p>Escribe <strong>ELIMINAR</strong> para confirmar:</p>
                <Input value={confirmText} onChange={(e) => setConfirmText(e.target.value)} placeholder="ELIMINAR" autoFocus />
              </div>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleteMut.isPending}>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              disabled={deleteMut.isPending || confirmText !== "ELIMINAR"}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={(ev) => { ev.preventDefault(); if (toDelete && confirmText === "ELIMINAR") deleteMut.mutate({ kind: toDelete.kind, id: toDelete.id }); }}
            >
              {deleteMut.isPending ? "Eliminando…" : "Eliminar definitivamente"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
