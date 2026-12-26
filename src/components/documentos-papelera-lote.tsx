// Pestaña «Documentos» de la Papelera de Reciclaje: la misma Papelera de documentos, en la zona común de
// tablas y con selección por lote. Restaurar y borrar siguen pasando por las operaciones auditadas de la
// base; los respaldos de correo nunca entran en un borrado por lote: conservan su aviso uno por uno.
import { useMemo, useState } from "react";
import { Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "@/lib/avisos";
import { RotateCcw, Trash2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { DocumentoPreviewButton } from "@/components/documento-preview-dialog";
import { useNombresUsuarios } from "@/components/documento-historial";
import { BorrarDocumentoPapeleraDialog, type FilaPapelera } from "@/components/documentos-papelera";
import { BarraSeleccionLote, CasillaSeleccionarTodo, ConfirmarLoteDialog } from "@/components/papelera-lote";
import { TarjetaTabla, ContenidoTabla, ZonaTabla, BarraTabla } from "@/components/tabla-zona";
import { ColumnasTablaMenu, useColumnasTabla } from "@/components/tabla-columnas";
import type { ColumnaTabla } from "@/lib/tabla-columnas";
import { useCurrentUser } from "@/lib/auth-hooks";
import { leerPaginado } from "@/lib/lectura-completa";
import { nombreArchivo } from "@/lib/codigo-siga";
import { fmtFechaHora } from "@/lib/documento-versiones";
import { respaldoDeCorreo } from "@/lib/correo-carga-estricta";
import { DIAS_RESTAURACION, diasParaRestaurar, puedeRestaurar, restaurableHasta } from "@/lib/documentos-papelera";
import { alternarFila, auditoriaLote, enLotesPapelera, resumenLote, type AccionLote, type FilaLote } from "@/lib/papelera-lote";

type ColId = "documento" | "expediente" | "eliminado" | "motivo" | "restaurable";
const COLUMNAS: readonly ColumnaTabla<ColId>[] = [
  { id: "documento", etiqueta: "Documento", fija: true },
  { id: "expediente", etiqueta: "Expediente" },
  { id: "eliminado", etiqueta: "Eliminado" },
  { id: "motivo", etiqueta: "Motivo" },
  { id: "restaurable", etiqueta: "Restaurable" },
];
const SIN_FILAS: FilaPapelera[] = [];
const mensaje = (e: unknown) => (e instanceof Error ? e.message : typeof e === "object" && e && "message" in e ? String((e as { message: unknown }).message) : String(e));
const etiquetaDoc = (f: FilaPapelera) => `${f.expedientes?.numero ?? "—"} · ${f.tipo}${f.storage_path ? ` · ${nombreArchivo(f.storage_path)}` : ""}`;

export function PapeleraDocumentosLote({ esAdmin }: { esAdmin: boolean }) {
  const qc = useQueryClient();
  const { user } = useCurrentUser();
  const columnas = useColumnasTabla(user?.id, "papelera-documentos", COLUMNAS);
  const { ve } = columnas;
  const [sel, setSel] = useState<Set<string>>(new Set());
  const [accion, setAccion] = useState<{ tipo: AccionLote; ids: string[] } | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [aBorrar, setABorrar] = useState<FilaPapelera | null>(null);
  const { data: filas = SIN_FILAS, isLoading } = useQuery({
    queryKey: ["documentos-papelera", "todos"],
    queryFn: async () => {
      const { data, error } = await leerPaginado(() => supabase.from("documentos_papelera")
        .select("id, documento_id, expediente_id, tipo, codigo_siga, storage_path, motivo, eliminado_por, eliminado_en, versiones, documento, expedientes(numero)")
        .order("eliminado_en", { ascending: false }), "la Papelera de documentos");
      if (error) throw error;
      return (data ?? []) as unknown as FilaPapelera[];
    },
  });
  const nombres = useNombresUsuarios(filas.map((f) => f.eliminado_por));
  const porId = useMemo(() => new Map(filas.map((f) => [f.id, f])), [filas]);
  const filasLote = useMemo<FilaLote[]>(() => filas.map((f) => ({ id: f.id, etiqueta: etiquetaDoc(f) })), [filas]);
  const visibles = useMemo(() => filas.map((f) => f.id), [filas]);
  const resumen = resumenLote(filasLote, sel);
  const esRespaldo = (id: string) => !!respaldoDeCorreo(porId.get(id)?.documento?.observaciones);
  const vigente = (id: string) => { const f = porId.get(id); return !!f && puedeRestaurar(f.eliminado_en); };
  // Lo que cada acción puede tomar de la selección: restaurar solo dentro del plazo; borrar por lote nunca respaldos de correo.
  const paraRestaurar = resumen.elegidas.filter((f) => vigente(f.id));
  const paraEliminar = resumen.elegidas.filter((f) => !esRespaldo(f.id));
  const enAccion = accion ? resumenLote(filasLote, new Set(accion.ids)) : null;
  const refrescar = () => { qc.invalidateQueries({ queryKey: ["documentos-papelera"] }); qc.invalidateQueries({ queryKey: ["documentos"] }); qc.invalidateQueries({ queryKey: ["auditoria"] }); };

  const ejecutar = async () => {
    if (!accion || !enAccion) return;
    setOcupado(true);
    const hechos: FilaLote[] = []; const fallidos: FilaLote[] = []; let error: string | null = null; const rutas: string[] = [];
    for (const f of enAccion.elegidas) {
      try {
        if (accion.tipo === "restaurar") {
          const r = await supabase.rpc("documento_restaurar_papelera", { _papelera_id: f.id });
          if (r.error) throw r.error;
        } else {
          const r = await supabase.rpc("documento_purgar_papelera", { _papelera_id: f.id });
          if (r.error) throw r.error;
          rutas.push(...((r.data ?? []) as string[]));
        }
        hechos.push(f);
      } catch (e) { fallidos.push(f); error = mensaje(e); }
    }
    for (const lote of enLotesPapelera(rutas)) {
      const { error: se } = await supabase.storage.from("documentos").remove(lote);
      if (se) toast.warning(`Los documentos se borraron, pero no se pudo quitar algún archivo: ${se.message}`, { duration: 10000 });
    }
    if (hechos.length) {
      const linea = auditoriaLote({ accion: accion.tipo, pestana: "Documentos", hechos, fallidos, error });
      const { error: ea } = await supabase.from("auditoria").insert(linea);
      if (ea) toast.warning(`El lote se aplicó, pero no se pudo anotar su línea de Auditoría: ${ea.message}`, { duration: 10000 });
      toast.success(`${hechos.length} documento(s) ${accion.tipo === "restaurar" ? "restaurados" : "borrados definitivamente"}.`);
    }
    if (fallidos.length) toast.error(`${fallidos.length} documento(s) no se pudieron ${accion.tipo === "restaurar" ? "restaurar" : "borrar"}: ${error ?? ""}`, { duration: 10000 });
    setOcupado(false); setAccion(null); setSel(new Set()); refrescar();
  };

  if (isLoading) return <div className="py-6 text-center text-sm text-muted-foreground">Cargando…</div>;
  if (!filas.length) return <div className="py-6 text-center text-sm text-muted-foreground">No hay documentos en la Papelera.</div>;
  const respaldosElegidos = resumen.elegidas.length - paraEliminar.length;
  return (
    <>
      <TarjetaTabla>
        <BarraTabla>
          <span className="text-[13px] font-medium">Documentos eliminados: {filas.length}</span>
          <span className="text-[11px] text-muted-foreground">Restaurables durante {DIAS_RESTAURACION} días; solo el Administrador los borra definitivamente.</span>
          <BarraSeleccionLote cantidad={resumen.cantidad} suma={null} ocupado={ocupado}
            restaurarBloqueado={paraRestaurar.length ? null : `Pasaron más de ${DIAS_RESTAURACION} días: ya no se pueden restaurar`}
            eliminarBloqueado={!esAdmin ? "Solo el Administrador borra definitivamente" : paraEliminar.length ? null : "Los respaldos de correo se borran uno por uno, con su aviso"}
            onRestaurar={() => setAccion({ tipo: "restaurar", ids: paraRestaurar.map((f) => f.id) })}
            onEliminar={() => setAccion({ tipo: "eliminar", ids: paraEliminar.map((f) => f.id) })}
            onCancelar={() => setSel(new Set())} />
          <div className="ml-auto"><ColumnasTablaMenu {...columnas} /></div>
        </BarraTabla>
        <ContenidoTabla className="p-0">
          <ZonaTabla aria-label="Documentos en la Papelera">
            <table className="w-full min-w-[48rem] text-[12px]">
              <thead className="text-[11px] text-muted-foreground">
                <tr>
                  <th className="w-8 px-2 py-1.5"><CasillaSeleccionarTodo visibles={visibles} seleccion={sel} onCambio={setSel} /></th>
                  <th className="px-2 py-1.5 text-left">Documento</th>
                  {ve("expediente") && <th className="px-2 text-left">Expediente</th>}
                  {ve("eliminado") && <th className="px-2 text-left">Eliminado</th>}
                  {ve("motivo") && <th className="px-2 text-left">Motivo</th>}
                  {ve("restaurable") && <th className="px-2 text-left">Restaurable</th>}
                  <th data-tabla-acciones className="px-2 py-1.5 text-right">Acciones</th>
                </tr>
              </thead>
              <tbody>
                {filas.map((f) => {
                  const ok = puedeRestaurar(f.eliminado_en);
                  const dias = diasParaRestaurar(f.eliminado_en);
                  const nVers = Array.isArray(f.versiones) ? f.versiones.length : 0;
                  return (
                    <tr key={f.id} className="align-top">
                      <td className="px-2 py-1.5"><Checkbox checked={sel.has(f.id)} onCheckedChange={() => setSel((p) => alternarFila(p, f.id))} aria-label={`Seleccionar ${etiquetaDoc(f)}`} /></td>
                      <td className="max-w-[26rem] px-2 py-1.5">
                        <div className="font-medium">{f.tipo}{f.codigo_siga ? <span className="ml-1 font-mono text-[11px] text-primary">{f.codigo_siga}</span> : null}</div>
                        <div className="break-all text-muted-foreground">{f.storage_path ? nombreArchivo(f.storage_path) : "(sin archivo)"}</div>
                        {respaldoDeCorreo(f.documento?.observaciones) && (
                          <div className="text-[11px] text-amber-700" title="Su archivo es el mismo del correo de origen: borrarlo definitivamente lo elimina también del correo.">Respaldo de correo · {f.documento?.observaciones}</div>
                        )}
                        {nVers > 0 && <div className="text-[11px] text-muted-foreground">{nVers} versión(es) anterior(es) incluidas</div>}
                      </td>
                      {ve("expediente") && (
                        <td className="whitespace-nowrap px-2 py-1.5">
                          <Link to="/expedientes/$id" params={{ id: f.expediente_id }} className="expediente-numero hover:underline">{f.expedientes?.numero ?? "—"}</Link>
                        </td>
                      )}
                      {ve("eliminado") && (
                        <td className="whitespace-nowrap px-2 py-1.5">
                          <div>{fmtFechaHora(f.eliminado_en)}</div>
                          <div className="text-[11px] text-muted-foreground">{f.eliminado_por ? nombres[f.eliminado_por] ?? "Usuario" : "—"}</div>
                        </td>
                      )}
                      {ve("motivo") && <td className="max-w-[16rem] whitespace-normal break-words px-2 py-1.5">{f.motivo || <span className="text-muted-foreground">—</span>}</td>}
                      {ve("restaurable") && (
                        <td className="whitespace-nowrap px-2 py-1.5">
                          {ok
                            ? <span title={`Hasta ${fmtFechaHora(restaurableHasta(f.eliminado_en).toISOString())}`}>{dias > 1 ? `${dias} días` : "Último día"}</span>
                            : <span className="text-destructive">Vencido</span>}
                        </td>
                      )}
                      <td data-tabla-acciones className="px-2 py-1.5 text-right">
                        {f.storage_path && <DocumentoPreviewButton path={f.storage_path} variant="ghost" size="sm" label="Ver" />}
                        <Button variant="ghost" size="sm" className="h-7 px-2 text-[12px]" disabled={!ok || ocupado} onClick={() => setAccion({ tipo: "restaurar", ids: [f.id] })}
                          title={ok ? "Volver a ponerlo en su casilla" : `Pasaron más de ${DIAS_RESTAURACION} días: solo el Administrador puede borrarlo`}>
                          <RotateCcw className="mr-1 h-3.5 w-3.5" />Restaurar
                        </Button>
                        {esAdmin && (
                          <Button variant="ghost" size="sm" className="h-7 px-2 text-[12px] text-destructive hover:text-destructive" disabled={ocupado} onClick={() => setABorrar(f)}>
                            <Trash2 className="mr-1 h-3.5 w-3.5" />Eliminar
                          </Button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </ZonaTabla>
        </ContenidoTabla>
      </TarjetaTabla>
      <ConfirmarLoteDialog accion={accion?.tipo ?? null} pestana="Documentos" cantidad={enAccion?.cantidad ?? 0} suma={null}
        ejemplos={(enAccion?.elegidas ?? []).slice(0, 5).map((f) => f.etiqueta)} ocupado={ocupado}
        nota={accion && resumen.cantidad > (enAccion?.cantidad ?? 0)
          ? accion.tipo === "eliminar" && respaldosElegidos
            ? `${respaldosElegidos} respaldo(s) de correo de la selección no entran en este lote: se borran uno por uno, con su aviso.`
            : `${resumen.cantidad - (enAccion?.cantidad ?? 0)} documento(s) de la selección ya no se pueden restaurar y no entran en este lote.`
          : null}
        onConfirmar={ejecutar} onCerrar={() => setAccion(null)} />
      <BorrarDocumentoPapeleraDialog fila={aBorrar} onCerrar={() => setABorrar(null)} onBorrado={refrescar} />
    </>
  );
}
