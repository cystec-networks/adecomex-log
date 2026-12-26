import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { FileStack, Loader2, Send } from "lucide-react";
import { toast } from "@/lib/avisos";
import { Button } from "@/components/ui/button";
import { DropdownMenuItem } from "@/components/ui/dropdown-menu";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { supabase } from "@/integrations/supabase/client";
import { conConsignatarioEfectivo } from "@/lib/consignatario-efectivo";
import { generarPaqueteExclusivo } from "@/lib/paquete-rectificacion";
import { describirPaqueteAnterior, guardarPaqueteRevisado } from "@/lib/paquete-guardado";
import { PaqueteVistaPreviaDialog, usePaqueteVistaPrevia, type PaqueteArmado, type ProgresoPaquete } from "@/components/paquete-vista-previa";
import { PAQUETE_FACTURA_CLIENTE, CORREO_CONTABILIDAD, FACTURA_PDF_OBLIGATORIA, fuentesFacturaCliente, combinarFacturaCliente, correoFacturaCliente, cambiosCorreoCliente } from "@/lib/paquete-factura-cliente";
import { ACCION_CORREO_CLIENTE } from "@/lib/paquete-envio";

import { nombreArchivoStorage } from "@/lib/nombre-archivo-storage";
import { serviciosFacturaCliente } from "@/lib/paquete-factura-cliente";
import { descargarFuentePaquete } from "@/lib/paquete-descarga-storage";
import { mapearDescargasLimitadas } from "@/lib/paquete-descarga";
async function facturaVinculada(expedienteId: string, facturaEcfId: string | null) {
  let fid = facturaEcfId;
  if (!fid) {
    const { data, error } = await supabase.from("facturas").select("factura_ecf_id").eq("expediente_id", expedienteId).is("deleted_at", null).neq("estado", "anulada").order("created_at", { ascending: false });
    if (error) throw error;
    fid = data?.find((f) => f.factura_ecf_id)?.factura_ecf_id ?? null;
  }
  if (!fid) return null;
  const { data, error } = await supabase.from("facturas_ecf").select("pdf_url, encf").eq("id", fid).is("eliminado_en", null).maybeSingle();
  if (error) throw error;
  return data;
}

export function PaqueteFacturaCliente({ expedienteId, menu = false, acciones = "todas" }: { expedienteId: string; menu?: boolean; acciones?: "todas" | "generar" | "correo" }) {
  const qc = useQueryClient();
  const vista = usePaqueteVistaPrevia(expedienteId);
  const cargando = vista.generando;
  const [correoCargando, setCorreoCargando] = useState(false);
  const [avisoCorreo, setAvisoCorreo] = useState(false);

  /** Arma el paquete en memoria; solo `guardar` sube el archivo y reemplaza el anterior. */
  const armar = async (progreso: ProgresoPaquete): Promise<PaqueteArmado> => {
    const [expRes, docsRes, costosRes, gastosRes] = await Promise.all([
      supabase.from("expedientes").select("numero, factura_ecf_id, pin_contenedor, pin_contenedor_monto, pin_almacenaje, pin_almacenaje_monto").eq("id", expedienteId).single(),
      supabase.from("documentos").select("tipo, storage_path").eq("expediente_id", expedienteId).order("created_at", { ascending: false }),
      supabase.from("costos_producto").select("concepto").eq("expediente_id", expedienteId),
      supabase.from("gastos").select("concepto").eq("expediente_id", expedienteId).is("deleted_at", null),
    ]);
    if (expRes.error) throw expRes.error;
    if (docsRes.error) throw docsRes.error;
    if (costosRes.error) throw costosRes.error;
    if (gastosRes.error) throw gastosRes.error;
    const titulo = `${PAQUETE_FACTURA_CLIENTE} · ${expRes.data.numero}`;
    const factura = await facturaVinculada(expedienteId, expRes.data.factura_ecf_id);
    const aplica = serviciosFacturaCliente([...(costosRes.data ?? []), ...(gastosRes.data ?? [])], expRes.data);
    const fuentes = fuentesFacturaCliente(docsRes.data ?? [], factura?.pdf_url?.trim() || null, aplica);
    const noAplica = fuentes.filter((f) => !f.ruta && f.noAplica).map((f) => f.etiqueta);
    if (!factura?.pdf_url?.trim()) {
      return { titulo, nombre: "", bytes: null, incluidos: fuentes.filter((f) => f.ruta).map((f) => f.etiqueta), faltantes: fuentes.filter((f) => !f.ruta && !f.noAplica).map((f) => f.etiqueta), noAplica, bloqueo: FACTURA_PDF_OBLIGATORIA };
    }
    const conRuta = fuentes.filter((f) => f.ruta);
    let n = 0;
    const descargas = await mapearDescargasLimitadas(conRuta, async (f) => {
      progreso(n + 1, conRuta.length, f.etiqueta);
      try {
        const bytes = await descargarFuentePaquete(f.etiqueta, f.ruta ?? "");
        return { ruta: f.ruta, bytes, error: null };
      } catch (error) { return { ruta: f.ruta, bytes: null, error }; }
      finally { progreso(++n, conRuta.length, f.etiqueta); }
    });
    const combinado = await combinarFacturaCliente(fuentes, async (ruta) => {
      const d = descargas.find((f) => f.ruta === ruta);
      if (!d?.bytes) throw d?.error ?? new Error("Archivo no disponible");
      return d.bytes.buffer as ArrayBuffer;
    });
    const avisosDescargas = descargas.filter((d) => d.error).map((d) => d.error instanceof Error ? d.error.message : "No se pudo descargar un documento");
    if (!combinado.bytes) {
      return { titulo, nombre: "", bytes: null, incluidos: [], faltantes: combinado.faltantes, bloqueo: "No hay documentos disponibles: carga al menos un PDF para generar el paquete." };
    }
    const bytes = combinado.bytes;
    const nombre = `Paquete_Envio_Factura_Cliente_${expRes.data.numero}.pdf`;
    const avisos = await describirPaqueteAnterior(expedienteId, PAQUETE_FACTURA_CLIENTE);
    return {
      titulo, nombre, bytes, incluidos: combinado.incluidos.map(String), faltantes: combinado.faltantes, noAplica, avisos: [...avisos, ...avisosDescargas],
      guardar: async () => {
        let res: { avisoPapelera: string | null } = { avisoPapelera: null };
        const ok = await generarPaqueteExclusivo(`factura-cliente:${expedienteId}`, async () => {
          try {
            res = await guardarPaqueteRevisado({
              expedienteId, tipo: PAQUETE_FACTURA_CLIENTE, bytes,
              path: `${expedienteId}/${Date.now()}_${nombreArchivoStorage(nombre)}`,
              registro: {
                estado: "recibido",
                fecha_recepcion: new Date().toLocaleDateString("en-CA", { timeZone: "America/Santo_Domingo" }),
                observaciones: `${combinado.incluidos.length} documentos${combinado.faltantes.length ? ` · Pendientes: ${combinado.faltantes.join(", ")}` : ""}`,
              },
            });
          } finally {
            qc.invalidateQueries({ queryKey: ["documentos", expedienteId] });
          }
        });
        if (!ok) throw new Error("Ya se está guardando otro paquete de este Expediente; espera a que termine.");
        return res;
      },
    };
  };
  const generar = () => void vista.generar(armar);

  const preparar = async () => {
    const win = window.open("about:blank", "_blank");
    setCorreoCargando(true);
    try {
      const [authRes, expRes, paqueteRes] = await Promise.all([
        supabase.auth.getUser(),
        supabase.from("expedientes").select("id, numero, factura_ecf_id, clientes(*)").eq("id", expedienteId).single(),
        supabase.from("documentos").select("storage_path").eq("expediente_id", expedienteId).eq("tipo", PAQUETE_FACTURA_CLIENTE).order("created_at", { ascending: false }).limit(1).maybeSingle(),
      ]);
      if (authRes.error) throw authRes.error;
      if (!authRes.data.user) throw new Error("Inicia sesión para preparar el correo.");
      if (expRes.error) throw expRes.error;
      if (paqueteRes.error) throw paqueteRes.error;
      if (!paqueteRes.data?.storage_path) throw new Error("Primero genera el paquete de Factura Cliente.");
      const exp = await conConsignatarioEfectivo(expRes.data);
      const factura = await facturaVinculada(expedienteId, expRes.data.factura_ecf_id);
      const url = correoFacturaCliente(exp.numero, exp.clientes ?? {}, factura?.encf ?? "");
      const archivo = paqueteRes.data.storage_path.split("/").pop() ?? PAQUETE_FACTURA_CLIENTE;
      const auditoria = await supabase.from("auditoria").insert({
        entidad: "expedientes",
        entidad_id: expedienteId,
        accion: ACCION_CORREO_CLIENTE,
        usuario_id: authRes.data.user.id,
        cambios: cambiosCorreoCliente(exp.numero, exp.clientes?.email?.trim() || CORREO_CONTABILIDAD, archivo, factura?.encf ?? ""),
      });
      if (auditoria.error) throw auditoria.error;
      qc.invalidateQueries({ queryKey: ["auditoria"] });
      if (win) win.location.href = url;
      else window.open(url, "_blank");
      setAvisoCorreo(true);
    } catch (error: unknown) {
      win?.close();
      toast.error(error instanceof Error ? error.message : "No se pudo preparar el correo");
    } finally { setCorreoCargando(false); }
  };

  return (
    <>
      {menu ? (
        <>
          {acciones !== "correo" && <DropdownMenuItem disabled={cargando} onSelect={(event) => { event.preventDefault(); generar(); }}>
            {cargando ? <Loader2 className="h-4 w-4 shrink-0 animate-spin" /> : <FileStack className="h-4 w-4 shrink-0" />}
            <span>Generar Paquete Completo Factura Cliente (PDF)</span>
          </DropdownMenuItem>}
          {acciones !== "generar" && <DropdownMenuItem disabled={correoCargando || cargando} onSelect={(event) => { event.preventDefault(); void preparar(); }}>
            {correoCargando ? <Loader2 className="h-4 w-4 shrink-0 animate-spin" /> : <Send className="h-4 w-4 shrink-0" />}
            <span>Preparar Correo Factura Cliente</span>
          </DropdownMenuItem>}
        </>
      ) : <div className="flex flex-wrap items-center justify-between gap-2 border-b py-2">
        <span className="text-sm font-medium">{PAQUETE_FACTURA_CLIENTE}</span>
        <div className="flex flex-wrap gap-2">
          <Button type="button" variant="outline" size="sm" disabled={cargando} onClick={generar}>
            {cargando ? <Loader2 className="mr-1 h-4 w-4 animate-spin" /> : <FileStack className="mr-1 h-4 w-4" />}Generar paquete completo
          </Button>
          <Button type="button" variant="outline" size="sm" disabled={correoCargando || cargando} onClick={preparar}>
            {correoCargando ? <Loader2 className="mr-1 h-4 w-4 animate-spin" /> : <Send className="mr-1 h-4 w-4" />}Preparar para enviar
          </Button>
        </div>
      </div>}
      <PaqueteVistaPreviaDialog estado={vista} titulo={PAQUETE_FACTURA_CLIENTE} expedienteId={expedienteId} onReintentar={generar} />
      <Dialog open={avisoCorreo} onOpenChange={setAvisoCorreo}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Adjunta el paquete descargado</DialogTitle>
            <DialogDescription>Se solicitó abrir Gmail con {CORREO_CONTABILIDAD}. Esa cuenta debe estar iniciada o autorizada como remitente en Gmail; comprueba el campo De antes de enviar. Adjunta manualmente el paquete que ya descargaste.</DialogDescription>
          </DialogHeader>
          <DialogFooter><Button onClick={() => setAvisoCorreo(false)}>Entendido</Button></DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}