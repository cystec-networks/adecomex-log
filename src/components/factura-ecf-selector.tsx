import { useState, useMemo, useEffect } from "react";
import { importeLineaDestino } from "@/lib/factura-lineas-destino";
import { optimizarArchivo } from "@/lib/documento-optimizacion";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import {
  Dialog, DialogBody, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { AlertTriangle, Plus, Trash2 } from "lucide-react";
import { toast } from "@/lib/avisos";
import { TarjetaCampos, CampoTarjeta, ValorCalculado } from "@/components/tarjeta-campos";
import {
  TIPOS_COMPROBANTE, type LineaInput, calcLinea, calcTotales, fmtRD,
} from "@/lib/facturas-ecf";
import { EscanearFacturaVentaButton } from "@/components/escanear-factura-venta-button";
import type { FacturaVentaExtraction } from "@/lib/ai-ocr-factura-venta.functions";
import { DocumentoPreviewButton } from "@/components/documento-preview-dialog";
import { coincideFacturaExpediente, guardarDescripcionesOcr, descripcionesOcrGuardadas } from "@/lib/factura-venta-referencias";
import { guardarVinculacionFactura } from "@/lib/factura-ecf-vinculacion";
import { detectarContenedoresFactura, guardarContenedoresOcr, guardarTransportesOcr } from "@/lib/factura-venta-contenedores";
import { estadoInicialVinculacion, esTransporte, idDestino, tipoConceptoSugerido, validarAsignaciones, type Candidato, type TipoConcepto } from "@/lib/factura-ecf-asignacion";
import { useConfirmarIngresoTransporte } from "@/components/confirmar-ingreso-transporte";
import { VinculacionFacturaEcf, ESTADO_VINCULACION_VACIO, CLAVES_VINCULOS_FACTURA, cargarVinculacionGuardada, cargosParaGuardar, faltanCargosAdicionales, faltanConfirmaciones, pistasFactura, type EstadoVinculacion } from "@/components/factura-ecf-vinculacion";

import { nombreArchivoStorage } from "@/lib/nombre-archivo-storage";
const TERMINOS_PAGO = [
  { value: "0", label: "Contado" },
  { value: "15", label: "15 días" },
  { value: "30", label: "30 días" },
  { value: "60", label: "60 días" },
  { value: "90", label: "90 días" },
];

export type FacturaEcfFormPreload = {
  cliente_id?: string | null;
  encf?: string;
  monto_total?: number;
  tipo_comprobante?: string;
  pdf_url?: string | null;
  /** Expediente desde cuya ficha se registra la factura: queda propuesto en «Vinculación». */
  expediente_id?: string | null;
};

/**
 * Diálogo de creación de Factura e-CF.
 * Registra un comprobante que YA fue timbrado en la Oficina Virtual de la DGII.
 */
export function FacturaEcfFormDialog({
  open,
  onOpenChange,
  onCreated,
  preload,
  editId,
  title,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  onCreated?: (id: string) => void;
  preload?: FacturaEcfFormPreload;
  editId?: string;
  title?: string;
}) {
  const qc = useQueryClient();
  const dialogTitle = title ?? (editId ? "Editar Factura e-CF" : "Registrar Factura e-CF");
  const { data: clientes } = useQuery({
    queryKey: ["clientes-lite-ecf"],
    queryFn: async () => (await supabase.from("clientes").select("id,nombre,rnc").order("nombre")).data ?? [],
  });


  const [encf, setEncf] = useState(preload?.encf ?? "");
  const [tipo, setTipo] = useState(preload?.tipo_comprobante ?? "31");
  const [fechaEmision, setFechaEmision] = useState<string>(new Date().toISOString().slice(0, 10));
  const [fechaVenc, setFechaVenc] = useState<string>("");
  const [terminoPago, setTerminoPago] = useState<string>("30");
  const [fechaVencPago, setFechaVencPago] = useState<string>("");
  const [codigoSeguridad, setCodigoSeguridad] = useState("");
  const [fechaFirma, setFechaFirma] = useState<string>("");
  const [clienteId, setClienteId] = useState<string>(preload?.cliente_id ?? "");
  const [notas, setNotas] = useState("");
  const [pdfFile, setPdfFile] = useState<File | null>(null);
  const [itbisRetenidoTerceros, setItbisRetenidoTerceros] = useState<string>("");
  const [itbisPercibidoVenta, setItbisPercibidoVenta] = useState<string>("");
  const [retencionRentaTerceros, setRetencionRentaTerceros] = useState<string>("");
  const [isrPercibidoVenta, setIsrPercibidoVenta] = useState<string>("");

  const [lineas, setLineas] = useState<LineaInput[]>(() => {
    if (preload?.monto_total && preload.monto_total > 0) {
      const bruto = preload.monto_total / 1.18;
      const itbis = preload.monto_total - bruto;
      return [{
        cantidad: 1, descripcion: "Servicios de gestión aduanal",
        unidad: "UND", precio: +bruto.toFixed(2), itbis: +itbis.toFixed(2),
        descuento: 0, recargo: 0, gravado: true,
      }];
    }
    return [{ cantidad: 1, descripcion: "", unidad: "UND", precio: 0, itbis: 0, descuento: 0, recargo: 0, gravado: true }];
  });

  const [fechaVencPagoManual, setFechaVencPagoManual] = useState(false);
  const [tiposLinea, setTiposLinea] = useState<Record<number, TipoConcepto>>({});
  const [vinc, setVinc] = useState<EstadoVinculacion>(ESTADO_VINCULACION_VACIO);
  const [infoDestinos, setInfoDestinos] = useState<Map<string, Candidato>>(new Map());
  const ingreso = useConfirmarIngresoTransporte();
  const renglones = useMemo(() => lineas.map((l, i) => ({
    importe: importeLineaDestino(l),
    base: Math.round((importeLineaDestino(l) - (Number(l.itbis) || 0)) * 100) / 100,
    tipo: tiposLinea[i] ?? tipoConceptoSugerido(l.descripcion),
    descripcion: l.descripcion,
  })), [lineas, tiposLinea]);
  const pistas = useMemo(() => pistasFactura(lineas.map((l) => l.descripcion), notas), [lineas, notas]);
  useEffect(() => {
    if (fechaVencPagoManual || !fechaEmision) return;
    const d = new Date(fechaEmision + "T00:00:00");
    d.setDate(d.getDate() + Number(terminoPago));
    setFechaVencPago(d.toISOString().slice(0, 10));
  }, [fechaEmision, terminoPago]);

  const [existingPdfUrl, setExistingPdfUrl] = useState<string | null>(null);

  useEffect(() => {
    if (!open || editId) return;
    setEncf(preload?.encf ?? "");
    setTipo(preload?.tipo_comprobante ?? "31");
    setFechaEmision(new Date().toISOString().slice(0, 10));
    setFechaVenc("");
    setTerminoPago("30");
    setFechaVencPago("");
    setCodigoSeguridad("");
    setFechaFirma("");
    setClienteId(preload?.cliente_id ?? "");
    setNotas("");
    setTiposLinea({});
    setVinc(preload?.expediente_id ? { destinos: [`exp:${preload.expediente_id}`], filas: [], confirmados: {} } : ESTADO_VINCULACION_VACIO);
    setPdfFile(null);
    setExistingPdfUrl(null);
    setItbisRetenidoTerceros("");
    setItbisPercibidoVenta("");
    setRetencionRentaTerceros("");
    setIsrPercibidoVenta("");
    setFechaVencPagoManual(false);
    setLineas(() => {
      if (preload?.monto_total && preload.monto_total > 0) {
        const bruto = preload.monto_total / 1.18;
        const itbis = preload.monto_total - bruto;
        return [{
          cantidad: 1, descripcion: "Servicios de gestión aduanal",
          unidad: "UND", precio: +bruto.toFixed(2), itbis: +itbis.toFixed(2),
          descuento: 0, recargo: 0, gravado: true,
        }];
      }
      return [{ cantidad: 1, descripcion: "", unidad: "UND", precio: 0, itbis: 0, descuento: 0, recargo: 0, gravado: true }];
    });
  }, [open, editId]);

  const { data: editData } = useQuery({
    queryKey: ["factura-ecf-edit", editId],
    enabled: !!editId && open,
    queryFn: async () => {
      if (!editId) throw new Error("Factura no seleccionada");
      const { data: f, error } = await supabase.from("facturas_ecf").select("*").eq("id", editId).single();
      if (error) throw error;
      const { data: ls } = await supabase
        .from("facturas_ecf_lineas").select("*").eq("factura_id", editId).order("orden");
      return { f, ls: ls ?? [], vinculacion: await cargarVinculacionGuardada(editId) };
    },
  });

  useEffect(() => {
    if (!editData || !open) return;
    const f: any = editData.f;
    setFechaVencPagoManual(true);
    setEncf(f.encf ?? "");
    setTipo(f.tipo_comprobante ?? "31");
    setFechaEmision(f.fecha_emision ?? "");
    setFechaVenc(f.fecha_vencimiento_ncf ?? "");
    setTerminoPago("30");
    setFechaVencPago(f.fecha_vencimiento_pago ?? "");
    setCodigoSeguridad(f.codigo_seguridad ?? "");
    setFechaFirma(f.fecha_firma ? String(f.fecha_firma).slice(0, 16).replace(" ", "T") : "");
    setClienteId(f.cliente_id ?? "");
    setNotas(f.notas ?? "");
    setItbisRetenidoTerceros(f.itbis_retenido_terceros ? String(f.itbis_retenido_terceros) : "");
    setItbisPercibidoVenta(f.itbis_percibido_venta ? String(f.itbis_percibido_venta) : "");
    setRetencionRentaTerceros(f.retencion_renta_terceros ? String(f.retencion_renta_terceros) : "");
    setIsrPercibidoVenta(f.isr_percibido_venta ? String(f.isr_percibido_venta) : "");
    setExistingPdfUrl(f.pdf_url ?? null);
    {
      const v = editData.vinculacion;
      const tipos = v.lineas.map((l: any) => (l.tipo_concepto as TipoConcepto | null) ?? tipoConceptoSugerido(l.descripcion));
      setTiposLinea(Object.fromEntries(tipos.map((t, i) => [i, t])));
      const base = v.lineas.map((l: any, i: number) => ({ id: l.id, expediente_id: l.expediente_id, transporte_id: l.transporte_id, importe: Math.round((Number(l.valor || 0) + Number(l.itbis || 0)) * 100) / 100, tipo: tipos[i] }));
      setVinc({ ...estadoInicialVinculacion(base, v.asignaciones, v.legado), confirmados: {} });
    }
    if (editData.ls.length) {
      setLineas(editData.ls.map((l: any) => ({
        cantidad: Number(l.cantidad) || 0,
        descripcion: l.descripcion ?? "",
        unidad: l.unidad ?? "UND",
        precio: Number(l.precio) || 0,
        itbis: Number(l.itbis) || 0,
        descuento: Number(l.descuento) || 0,
        recargo: Number(l.recargo) || 0,
        gravado: !!l.gravado,
      })));
    }
  }, [editData, open]);


  const totales = useMemo(() => calcTotales(lineas), [lineas]);

  const cliente = (clientes ?? []).find((c) => c.id === clienteId);

  const [duplicado, setDuplicado] = useState<{ id: string; fecha: string } | null>(null);
  const buscarDuplicado = async (codigo: string) => {
    const { data: ex, error: exErr } = await supabase.from("facturas_ecf")
      .select("id,created_at,fecha_emision").eq("encf", codigo).is("eliminado_en", null).maybeSingle();
    if (exErr) throw exErr;
    return ex;
  };
  const save = useMutation({
    mutationFn: async (sobrescribirId?: string) => {
      if (!encf.trim()) throw new Error("El e-NCF es obligatorio");
      if (!clienteId) throw new Error("Selecciona el cliente");
      // La vinculación se valida antes de escribir nada: montos exactos, tipos y confirmaciones.
      const validacion = validarAsignaciones(renglones, vinc.filas, totales.monto_total);
      if (!validacion.valida) throw new Error(`Vinculación: ${validacion.errores[0]}`);
      if (faltanConfirmaciones(vinc, infoDestinos).length) throw new Error("Vinculación: confirma los destinos que ya tienen otra factura vinculada.");
      if (faltanCargosAdicionales(vinc, infoDestinos, renglones).length) throw new Error("Vinculación: la suma supera el total del pedido; confirma el cargo adicional y elige su motivo.");
      const { data: u } = await supabase.auth.getUser();
      const campos = {
        encf: encf.trim().toUpperCase(),
        tipo_comprobante: tipo,
        fecha_emision: fechaEmision,
        fecha_vencimiento_ncf: fechaVenc || null,
        fecha_vencimiento_pago: fechaVencPago || null,
        codigo_seguridad: codigoSeguridad || null,
        fecha_firma: fechaFirma ? new Date(fechaFirma).toISOString() : null,
        cliente_id: clienteId,
        cliente_razon_social: cliente?.nombre ?? null,
        cliente_rnc: cliente?.rnc ?? null,
        subtotal_gravado: totales.subtotal_gravado,
        subtotal_exento: totales.subtotal_exento,
        total_itbis: totales.total_itbis,
        monto_total: totales.monto_total,
        notas: notas || null,
        itbis_retenido_terceros: Number(itbisRetenidoTerceros) || 0,
        itbis_percibido_venta: Number(itbisPercibidoVenta) || 0,
        retencion_renta_terceros: Number(retencionRentaTerceros) || 0,
        isr_percibido_venta: Number(isrPercibidoVenta) || 0,
      };

      const destinoId = editId ?? sobrescribirId;
      if (!destinoId) {
        const ex = await buscarDuplicado(campos.encf);
        if (ex) { setDuplicado({ id: ex.id, fecha: ex.created_at }); throw new Error("__DUPLICADO__"); }
      }
      let data: any;
      if (destinoId) {
        const { data: upd, error } = await supabase.from("facturas_ecf")
          .update(campos).eq("id", destinoId).is("eliminado_en", null).select().single();
        if (error) throw error;
        data = upd;

      } else {
        const { data: ins, error } = await supabase.from("facturas_ecf")
          .insert({ ...campos, pdf_url: null, created_by: u.user?.id ?? null })
          .select().single();
        if (error) {
          if ((error as any).code === "23505") {
            const ex = await buscarDuplicado(campos.encf);
            if (ex) { setDuplicado({ id: ex.id, fecha: ex.created_at }); throw new Error("__DUPLICADO__"); }
          }
          throw error;
        }
        data = ins;
      }

      if (pdfFile) {
        const path = `facturas-ecf/${data.id}/${nombreArchivoStorage(pdfFile.name)}`;
        const { error: upErr } = await supabase.storage.from("documentos").upload(path, await optimizarArchivo(pdfFile), { upsert: true });
        if (!upErr) {
          await supabase.from("facturas_ecf").update({ pdf_url: path }).eq("id", data.id);
        }
      }

      const destinoUnico = (i: number) => {
        const propias = vinc.filas.filter((f) => f.linea === i && f.destino);
        return propias.length === 1 ? propias[0].destino : "";
      };
      const lineasPayload = lineas.map((l, i) => ({
        expediente_id: destinoUnico(i) && !esTransporte(destinoUnico(i)) ? idDestino(destinoUnico(i)) : null,
        transporte_id: destinoUnico(i) && esTransporte(destinoUnico(i)) ? idDestino(destinoUnico(i)) : null,
        factura_id: data.id,
        orden: i + 1,
        cantidad: l.cantidad,
        descripcion: l.descripcion || "—",
        unidad: l.unidad || null,
        precio: l.precio,
        itbis: l.itbis,
        descuento: l.descuento,
        recargo: l.recargo,
        valor: calcLinea(l),
        gravado: l.gravado,
      }));
      // Los destinos y montos los fija «guardar_vinculos_factura_ecf» (con Auditoría), no este guardado de renglones.
      const { error: lErr } = await supabase.rpc("guardar_lineas_ecf", {p_factura:data.id,p_lineas:lineasPayload,p_por_linea:false});
      if (lErr) throw lErr;
      try {
        const { data: ids, error: idsErr } = await supabase.from("facturas_ecf_lineas").select("id").eq("factura_id", data.id).order("orden");
        if (idsErr) throw idsErr;
        const r = await guardarVinculacionFactura(data.id, (ids ?? []).map((x) => x.id), renglones.map((x) => x.tipo), vinc.filas, cargosParaGuardar(vinc, infoDestinos, renglones));
        for (const a of r.avisos) toast.warning(a);
      } catch (e: any) {
        toast.error(`Factura guardada, pero la vinculación no se guardó: ${e?.message ?? "error desconocido"}`);
      }
      return data;

    },
    onSuccess: (row, sobrescribirId) => {
      setDuplicado(null);
      toast.success(editId || sobrescribirId ? "Factura e-CF actualizada" : "Factura e-CF registrada");
      qc.invalidateQueries({ queryKey: ["facturas-ecf"] });
      qc.invalidateQueries({ queryKey: ["facturas-ecf-lite"] });
      qc.invalidateQueries({ queryKey: ["ecf-pendientes"] });
      for (const key of [...CLAVES_VINCULOS_FACTURA, "expedientes-referencia-ecf"]) qc.invalidateQueries({ queryKey: [key] });
      qc.invalidateQueries({ queryKey: ["cxc-facturas"] });
      for (const key of ["costos_producto", "costos-producto-liq", "ecf-vinculada"]) qc.invalidateQueries({ queryKey: [key] });
      for (const key of ["transportes", "transporte", "transportes-por-expediente", "transportes-referencia-ecf", "transporte-facturas", "transporte-facturas-detalle", "dash-tr-rows", "transporte-facturas-ecf-todos"]) qc.invalidateQueries({ queryKey: [key] });
      if (editId) qc.invalidateQueries({ queryKey: ["factura-ecf-edit", editId] });
      onOpenChange(false);
      onCreated?.(row.id);
    },

    onError: (e: any) => e?.message === "__DUPLICADO__" ? undefined : toast.error(e.message ?? "No se pudo registrar la factura"),
  });

  const setLinea = (i: number, patch: Partial<LineaInput>) =>
    setLineas((prev) => prev.map((l, idx) => (idx === i ? { ...l, ...patch } : l)));
  const addLinea = () =>
    setLineas((prev) => [...prev, { cantidad: 1, descripcion: "", unidad: "UND", precio: 0, itbis: 0, descuento: 0, recargo: 0, gravado: true }]);
  const removeLinea = (i: number) => {
    setLineas((prev) => prev.filter((_, idx) => idx !== i));
    setTiposLinea(prev => Object.fromEntries(Object.entries(prev).filter(([k])=>Number(k)!==i).map(([k,v])=>[Number(k)>i?Number(k)-1:Number(k),v])));
    setVinc(prev => ({ ...prev, filas: prev.filas.filter((f) => f.linea !== i).map((f) => (f.linea > i ? { ...f, linea: f.linea - 1 } : f)) }));
  };

  const isLineasDefault = () =>
    lineas.length === 1 &&
    !lineas[0].descripcion &&
    !lineas[0].precio &&
    !lineas[0].itbis;

  const toDatetimeLocal = (v: string | null) => {
    if (!v) return "";
    // "YYYY-MM-DD HH:MM:SS" -> "YYYY-MM-DDTHH:MM"
    const m = v.match(/^(\d{4}-\d{2}-\d{2})[ T](\d{2}:\d{2})/);
    return m ? `${m[1]}T${m[2]}` : "";
  };

  const applyExtracted = (d: FacturaVentaExtraction) => {
    setTiposLinea({});
    setNotas(prev => guardarContenedoresOcr(prev, detectarContenedoresFactura([...(d.contenedores ?? []), ...(d.descripciones ?? [])])));
    setNotas(prev => guardarTransportesOcr(prev, [...(d.transportes ?? []), ...(d.descripciones ?? [])]));
    if (d.descripciones?.length) setNotas(prev => guardarDescripcionesOcr(prev, d.descripciones));
    if (d.encf && !encf) setEncf(d.encf);
    if (d.tipo_comprobante && tipo === "31") setTipo(d.tipo_comprobante);
    if (d.fecha_emision) setFechaEmision(d.fecha_emision);
    if (d.fecha_vencimiento_ncf && !fechaVenc) setFechaVenc(d.fecha_vencimiento_ncf);
    if (d.codigo_seguridad && !codigoSeguridad) setCodigoSeguridad(d.codigo_seguridad);
    if (d.fecha_firma && !fechaFirma) {
      const dt = toDatetimeLocal(d.fecha_firma);
      if (dt) setFechaFirma(dt);
    }

    if (!clienteId && d.cliente_rnc) {
      const match = (clientes ?? []).find(
        (c: any) => (c.rnc ?? "").replace(/\D/g, "") === d.cliente_rnc,
      );
      if (match) setClienteId(match.id);
      else toast.info(`Cliente "${d.cliente_razon_social ?? d.cliente_rnc}" no está registrado. Selecciónalo o créalo manualmente.`);
    }

    if (isLineasDefault()) {
      const nuevas: LineaInput[] = [];
      const grav = d.subtotal_gravado ?? 0;
      const itbis = d.total_itbis ?? 0;
      const exento = d.subtotal_exento ?? 0;
      if (grav > 0 || itbis > 0) {
        nuevas.push({
          cantidad: 1, descripcion: "Servicios de gestión aduanal (gravado)",
          unidad: "UND", precio: +grav.toFixed(2), itbis: +itbis.toFixed(2),
          descuento: 0, recargo: 0, gravado: true,
        });
      }
      if (exento > 0) {
        nuevas.push({
          cantidad: 1, descripcion: "Servicios de Transportes (exentos)",
          unidad: "UND", precio: +exento.toFixed(2), itbis: 0,
          descuento: 0, recargo: 0, gravado: false,
        });
      }
      if (d.lineas?.length) setLineas(d.lineas);
      else if (nuevas.length) setLineas(nuevas);
    }
  };


  /** Antes de guardar, avisa del cambio de ingreso de los Transportes afectados por la vinculación. */
  const intentarGuardar = (facturaActual: string | undefined, sobrescribirId: string | undefined) => {
    const repartoValido = validarAsignaciones(renglones, vinc.filas, totales.monto_total).valida && !faltanConfirmaciones(vinc, infoDestinos).length && !faltanCargosAdicionales(vinc, infoDestinos, renglones).length;
    if (!repartoValido || !encf.trim() || !clienteId) return save.mutate(sobrescribirId);
    void ingreso.pedirPorVinculacion(facturaActual, vinc, () => save.mutate(sobrescribirId));
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent fijo className="w-[95vw] max-w-4xl">
        <DialogHeader>
          <DialogTitle>{dialogTitle}</DialogTitle>
          <DialogDescription>
            Este registro es solo para control interno. El e-NCF, la firma digital y el código de seguridad deben provenir de un comprobante ya validado por la Oficina Virtual de la DGII.
          </DialogDescription>
        </DialogHeader>

        <DialogBody className="grid content-start gap-4 overflow-x-hidden [&>*]:min-w-0">
        <div className="rounded-md bg-amber-50 border border-amber-200 p-3 text-sm text-amber-800 flex gap-2">
          <AlertTriangle className="h-4 w-4 mt-0.5 flex-shrink-0" />
          <span>
            En caso de discrepancia con el comprobante emitido por la DGII, el documento oficial prevalece.
          </span>
        </div>

        <div className="flex justify-end">
          <EscanearFacturaVentaButton onExtracted={applyExtracted} />
        </div>

        <TarjetaCampos titulo="Datos del comprobante" columnas={4}>
          <CampoTarjeta etiqueta="e-NCF *" className="tc-campo-texto">
            <Input aria-label="e-NCF" value={encf} onChange={(e) => setEncf(e.target.value)} placeholder="E310000000001" />
          </CampoTarjeta>
          <CampoTarjeta etiqueta="Tipo de Comprobante *" className="tc-campo-texto">
            <Select value={tipo} onValueChange={setTipo}>
              <SelectTrigger aria-label="Tipo de Comprobante" className="min-w-0 overflow-hidden [&>span]:min-w-0 [&>span]:truncate"><SelectValue /></SelectTrigger>
              <SelectContent>
                {TIPOS_COMPROBANTE.map((t) => (
                  <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </CampoTarjeta>
          <CampoTarjeta etiqueta="Fecha de Emisión *" className="tc-campo-texto">
            <Input aria-label="Fecha de Emisión" type="date" value={fechaEmision} onChange={(e) => setFechaEmision(e.target.value)} />
          </CampoTarjeta>
          <CampoTarjeta etiqueta="Vencimiento del NCF" className="tc-campo-texto">
            <Input aria-label="Vencimiento del NCF" type="date" value={fechaVenc} onChange={(e) => setFechaVenc(e.target.value)} />
          </CampoTarjeta>
          <CampoTarjeta etiqueta="Término de Pago" className="tc-campo-texto">
            <Select value={terminoPago} onValueChange={(v) => setTerminoPago(v)}>
              <SelectTrigger aria-label="Término de Pago" className="min-w-0 overflow-hidden [&>span]:min-w-0 [&>span]:truncate"><SelectValue /></SelectTrigger>
              <SelectContent>
                {TERMINOS_PAGO.map((t) => (
                  <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </CampoTarjeta>
          <CampoTarjeta etiqueta="Vencimiento de Pago" className="tc-campo-texto">
            <Input aria-label="Vencimiento de Pago" type="date" value={fechaVencPago} onChange={(e) => { setFechaVencPagoManual(true); setFechaVencPago(e.target.value); }} />
          </CampoTarjeta>
          <CampoTarjeta etiqueta="Código de Seguridad" className="tc-campo-texto">
            <Input aria-label="Código de Seguridad" value={codigoSeguridad} onChange={(e) => setCodigoSeguridad(e.target.value)} />
          </CampoTarjeta>
          <CampoTarjeta etiqueta="Fecha/Hora de Firma Digital" className="tc-campo-texto">
            <Input aria-label="Fecha/Hora de Firma Digital" type="datetime-local" value={fechaFirma} onChange={(e) => setFechaFirma(e.target.value)} />
          </CampoTarjeta>
          <CampoTarjeta etiqueta="Cliente *" className="tc-campo-texto tc-doble">
            <Select value={clienteId} onValueChange={setClienteId}>
              <SelectTrigger aria-label="Cliente" className="min-w-0 overflow-hidden [&>span]:min-w-0 [&>span]:truncate"><SelectValue placeholder="Selecciona un cliente" /></SelectTrigger>
              <SelectContent>
                {(clientes ?? []).map((c: any) => (
                  <SelectItem key={c.id} value={c.id}>
                    {c.nombre} {c.rnc ? `— RNC ${c.rnc}` : ""}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </CampoTarjeta>
          <CampoTarjeta etiqueta="PDF (opcional)" className="tc-campo-texto tc-doble">
            <div className="tc-fila">
              <Input aria-label="PDF de la factura" type="file" accept="application/pdf" onChange={(e) => setPdfFile(e.target.files?.[0] ?? null)} />
              {(existingPdfUrl ?? preload?.pdf_url) && (
                <DocumentoPreviewButton path={(existingPdfUrl ?? preload?.pdf_url) as string} tipoDocumento="Factura e-CF" referencia={encf} label="Ver actual" />
              )}
            </div>
          </CampoTarjeta>
        </TarjetaCampos>

        <div className="mt-2">
          <div className="flex items-center justify-between mb-2">
            <h3 className="font-semibold text-sm">Líneas de Factura</h3>
            <Button size="sm" variant="outline" onClick={addLinea}><Plus className="h-3.5 w-3.5" /> Agregar</Button>
          </div>
          <div className="overflow-auto max-h-[70vh] border rounded-md">
            <table className="w-full text-xs">
              <thead className="sticky-table-header bg-muted/50 text-muted-foreground">
                <tr>
                  <th className="text-left px-2 py-1.5">Cant.</th>
                  <th className="text-left px-2">Descripción</th>
                  <th className="text-left px-2">Unidad</th>
                  <th className="text-right px-2">Precio</th>
                  <th className="text-right px-2">ITBIS</th>
                  <th className="text-right px-2">Desc.</th>
                  <th className="text-right px-2">Recargo</th>
                  <th className="text-center px-2">Grav.</th>
                  <th className="text-right px-2">Valor</th>
                  <th className="px-2"></th>
                </tr>
              </thead>
              <tbody>
                {lineas.map((l, i) => (
                  <tr key={i} className="border-t">
                    <td className="p-1"><Input className="h-8 w-16" type="number" value={l.cantidad} onChange={(e) => setLinea(i, { cantidad: +e.target.value || 0 })} /></td>
                    <td className="p-1"><Input className="h-8" value={l.descripcion} onChange={(e) => setLinea(i, { descripcion: e.target.value })} /></td>
                    <td className="p-1"><Input className="h-8 w-20" value={l.unidad} onChange={(e) => setLinea(i, { unidad: e.target.value })} /></td>
                    <td className="p-1"><Input className="h-8 w-24 text-right" type="number" value={l.precio} onChange={(e) => setLinea(i, { precio: +e.target.value || 0 })} /></td>
                    <td className="p-1"><Input className="h-8 w-24 text-right" type="number" value={l.itbis} onChange={(e) => setLinea(i, { itbis: +e.target.value || 0 })} /></td>
                    <td className="p-1"><Input className="h-8 w-20 text-right" type="number" value={l.descuento} onChange={(e) => setLinea(i, { descuento: +e.target.value || 0 })} /></td>
                    <td className="p-1"><Input className="h-8 w-20 text-right" type="number" value={l.recargo} onChange={(e) => setLinea(i, { recargo: +e.target.value || 0 })} /></td>
                    <td className="p-1 text-center">
                      <input type="checkbox" checked={l.gravado} onChange={(e) => setLinea(i, { gravado: e.target.checked })} />
                    </td>
                    <td className="p-1 text-right font-medium">{fmtRD(calcLinea(l))}</td>
                    <td className="p-1">
                      <button className="text-muted-foreground hover:text-destructive" onClick={() => removeLinea(i)}>
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <TarjetaCampos titulo="Totales" nota="Calculados desde las líneas" columnas={4} data-ecf-totales>
          <CampoTarjeta etiqueta="Subtotal gravado" numerico><ValorCalculado>{fmtRD(totales.subtotal_gravado)}</ValorCalculado></CampoTarjeta>
          <CampoTarjeta etiqueta="Subtotal exento" numerico><ValorCalculado>{fmtRD(totales.subtotal_exento)}</ValorCalculado></CampoTarjeta>
          <CampoTarjeta etiqueta="ITBIS" numerico><ValorCalculado>{fmtRD(totales.total_itbis)}</ValorCalculado></CampoTarjeta>
          <CampoTarjeta etiqueta="Monto total" numerico total><ValorCalculado total>{fmtRD(totales.monto_total)}</ValorCalculado></CampoTarjeta>
        </TarjetaCampos>

        <VinculacionFacturaEcf
          facturaId={editId}
          clienteId={clienteId || null}
          fechaEmision={fechaEmision || null}
          total={totales.monto_total}
          renglones={renglones}
          onTipo={(i, t) => setTiposLinea((prev) => ({ ...prev, [i]: t }))}
          pistas={pistas}
          value={vinc}
          onChange={setVinc}
          autoPreseleccionar={!editId || !!editData}
          onInfo={setInfoDestinos}
        />

        <details className="tarjeta-campos rounded-xl border bg-card text-card-foreground shadow-sm">
          <summary className="tc-encabezado cursor-pointer select-none">
            <span className="tc-titulo">Retenciones aplicadas por el cliente</span>
            <span className="tc-nota">Opcional</span>
          </summary>
          <div className="tc-contenido border-t">
            <div className="tc-cuadricula" data-columnas="4">
              <CampoTarjeta etiqueta="ITBIS retenido (terceros)" numerico>
                <Input aria-label="ITBIS Retenido por Terceros" type="number" step="0.01" value={itbisRetenidoTerceros} onChange={(e) => setItbisRetenidoTerceros(e.target.value)} />
              </CampoTarjeta>
              <CampoTarjeta etiqueta="ITBIS percibido (venta)" numerico>
                <Input aria-label="ITBIS Percibido en Venta" type="number" step="0.01" value={itbisPercibidoVenta} onChange={(e) => setItbisPercibidoVenta(e.target.value)} />
              </CampoTarjeta>
              <CampoTarjeta etiqueta="Retención renta (terceros)" numerico>
                <Input aria-label="Retención Renta por Terceros" type="number" step="0.01" value={retencionRentaTerceros} onChange={(e) => setRetencionRentaTerceros(e.target.value)} />
              </CampoTarjeta>
              <CampoTarjeta etiqueta="ISR percibido (venta)" numerico>
                <Input aria-label="ISR Percibido en Venta" type="number" step="0.01" value={isrPercibidoVenta} onChange={(e) => setIsrPercibidoVenta(e.target.value)} />
              </CampoTarjeta>
            </div>
          </div>
        </details>

        <div className="space-y-1.5">
          <Label>Notas</Label>
          <Textarea value={notas} onChange={(e) => setNotas(e.target.value)} rows={2} />
        </div>
        </DialogBody>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancelar</Button>
          <Button onClick={() => intentarGuardar(editId, undefined)} disabled={save.isPending || ingreso.calculando}>
            {save.isPending ? "Guardando…" : ingreso.calculando ? "Revisando…" : editId ? "Guardar cambios" : "Registrar factura"}
          </Button>
        </DialogFooter>
      </DialogContent>
      <AlertDialog open={!!duplicado} onOpenChange={(v) => { if (!v) setDuplicado(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Factura ya registrada</AlertDialogTitle>
            <AlertDialogDescription>
              Esta factura ya existe (registrada el {duplicado ? new Date(duplicado.fecha).toLocaleDateString("es-DO", { timeZone: "America/Santo_Domingo", day: "2-digit", month: "2-digit", year: "numeric" }) : ""}). ¿Desea actualizar el registro existente con los nuevos datos/vinculación detectados?
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={save.isPending}>Cancelar</AlertDialogCancel>
            <AlertDialogAction disabled={save.isPending} onClick={(e) => { e.preventDefault(); if (!duplicado) return; const id = duplicado.id; setDuplicado(null); intentarGuardar(id, id); }}>
              {save.isPending ? "Actualizando…" : "Actualizar"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      {ingreso.dialogo}
    </Dialog>
  );
}

/**
 * Selector de e-CF con opción de crear una nueva al vuelo.
 */
export function FacturaEcfSelector({
  value,
  onChange,
  preload,
  className,
  expedienteNumero,
}: {
  value: string | null | undefined;
  onChange: (id: string | null, factura?: any) => void;
  preload?: FacturaEcfFormPreload;
  className?: string;
  expedienteNumero?: string | null;
}) {
  const [open, setOpen] = useState(false);
  const { data: facturas } = useQuery({
    queryKey: ["facturas-ecf-lite"],
    queryFn: async () => (await supabase
      .from("facturas_ecf")
      .select("id,encf,cliente_razon_social,monto_total,fecha_emision,tipo_comprobante,cliente_id,notas,facturas_ecf_lineas(descripcion)")
      .is("eliminado_en", null)
      .order("fecha_emision", { ascending: false })
      .limit(500)
    ).data ?? [],
  });

  const selected = (facturas ?? []).find((f) => f.id === value);
  const esCoincidencia = (f: NonNullable<typeof facturas>[number]) =>
    coincideFacturaExpediente([...f.facturas_ecf_lineas.map(l => l.descripcion ?? ""), ...descripcionesOcrGuardadas(f.notas)], expedienteNumero);
  const ordenadas = [...(facturas ?? [])].sort((a, b) => Number(esCoincidencia(b)) - Number(esCoincidencia(a)));

  return (
    <div className={`flex gap-1 items-center ${className ?? ""}`}>
      <Select
        value={value ?? "__none__"}
        onValueChange={(v) => {
          if (v === "__none__") return onChange(null);
          const f = (facturas ?? []).find((x) => x.id === v);
          onChange(v, f);
        }}
      >
        <SelectTrigger className="flex-1">
          <SelectValue placeholder="Vincular factura e-CF…">
            {selected
              ? `${selected.encf} · ${selected.cliente_razon_social ?? ""} · ${fmtRD(selected.monto_total)}`
              : "Vincular factura e-CF…"}
          </SelectValue>
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="__none__">— Sin vincular —</SelectItem>
          {ordenadas.map((f) => (
            <SelectItem key={f.id} value={f.id}>
              <span className={esCoincidencia(f) ? "font-semibold text-primary" : undefined}>{esCoincidencia(f) ? `✓ EXP. ${expedienteNumero} · ` : ""}{f.encf} · {f.cliente_razon_social ?? "—"} · {fmtRD(f.monto_total)}</span>
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <Button size="sm" variant="outline" onClick={() => setOpen(true)}>
        <Plus className="h-3.5 w-3.5" /> Nueva
      </Button>
      <FacturaEcfFormDialog
        open={open}
        onOpenChange={setOpen}
        preload={preload}
        onCreated={(id) => { if (!preload?.expediente_id) onChange(id); }}
      />
      {selected && (
        <Badge variant="outline" className="text-[10px]">{selected.tipo_comprobante}</Badge>
      )}
    </div>
  );
}
