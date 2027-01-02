import { AvisoViajeSinFacturar } from "@/components/aviso-viaje-sin-facturar";
import { leerPaginado } from "@/lib/lectura-completa";
import { usePresentacionVistas } from "@/components/use-presentacion-vistas";
import { useMarcoComun } from "@/components/marco-comun";
import { PdfGeneradoPreviewButton } from "@/components/pdf-generado-preview-button";
import { documentoPdfGenerado } from "@/lib/pdf-generado";
import { camposAplicadosParaFormulario, EVENTO_AUTOCOMPLETADO_APLICADO, type DetalleAutocompletadoAplicado } from "@/lib/autocompletar-operativo-formulario";
import { fmtRD } from "@/lib/facturas-ecf";
import { razonEstadoOrdinario, razonCompletarMenu, razonReabrirMenu, AVISO_GUARDADO_MS } from "@/lib/expediente-estado-menu";
import { RequisitosCierrePanel } from "@/components/cierre-expediente";
import { payloadGuardadoCompletado, puedeCompletar } from "@/lib/expediente-cierre";
import { hayCambiosValoresCif } from "@/lib/expediente-guardado";
import { optimizarArchivo, optimizarDocumento } from "@/lib/documento-optimizacion";
import { ExpedienteGuardadoProvider, useGuardadoExpediente, useEditorExpediente, useBorradorExpediente } from "@/components/expediente-guardado";
import { TransporteForm } from "@/components/transporte-form";
import { PermisoForm } from "@/components/permiso-form";
import { construirObservaciones, contenedoresValidos, contenedoresDesdeTabla, descripcionBorrador, tipoCargaPorDefecto, estructuraVacia, normalizarRemarkSiga, sincronizarDescripcionObservaciones, TIPOS_CARGA_OBS, type ObservacionesEstructura } from "@/lib/observaciones-expediente";
import { calcularResultadosLiquidacion, valorRealInicial, costoUnitarioReal, precioVentaPorGanancia, margenSobreVenta, aplicarGananciaTodos, gananciaComunGuardada } from "@/lib/liquidacion-final";
import { costosAutomaticosLiquidacion } from "@/lib/costos-automaticos-liquidacion";
import { leerCostosMercancia } from "@/lib/costos-mercancia-queries";
import { impuestoPantallaRd, impuestoEditadoUsd } from "@/lib/liquidacion-moneda";
import { resumenImportacion } from "@/lib/resumen-importacion";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { sha256File, prefijoSiga, prefijosAceptados, siguienteCodigoSiga, validarNombreSiga, nombreArchivo, nombreDocumentoSiga } from "@/lib/codigo-siga";
import { zodValidator, fallback } from "@tanstack/zod-adapter";
import { z } from "zod";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { cn } from "@/lib/utils";
import { TablaInterior } from "@/components/tabla-interior";
import { supabase } from "@/integrations/supabase/client";
import { etiquetaTransporteVia, notasTransporteCompartido, puedeVerRentabilidad, transportesCompartidos, transportesVia } from "@/lib/rentabilidad-transporte";
import { autoguardaProductoCorrecto, cambioProductoCorrecto } from "@/lib/producto-correcto-rectificacion";
import { causaGuardadoExpediente, mensajeDuplicadoExpediente } from "@/lib/expediente-duplicados";
import { ordenEstadoLabel } from "@/lib/estados-orden";
import { decidirNumeroDeOrden, VINCULO_ORDEN_CANCELADO, type DecisionNumeroOrden } from "@/lib/expediente-numero-orden";
import { AVISO_NUMERO_RESPALDO, esFalloNumeracionAutomatica, sugerirNumeroExpediente } from "@/lib/numero-expediente-respaldo";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { AyudaCampo, CampoTarjeta, CandadoCampo, CLASE_CAMPO_TEXTO, TarjetaCampos, ValorCalculado, ValorLectura, fechaLectura, useTarjetaCampos } from "@/components/tarjeta-campos";
import { GestorHonorariosSelect } from "@/components/gestor-honorarios-select";
import { Button } from "@/components/ui/button";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Input } from "@/components/ui/input";
import { ImporteLiquidacionInput } from "@/components/importe-liquidacion-input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { BadgeAeropuerto } from "@/components/badge-aeropuerto";
import { EndosoSection, useEndosoActivo } from "@/components/expediente-endoso";
import { CamposFacturaComercial, DetalleFacturaComercial, FACTURA_FORMULARIO_VACIA, PedidosSuplidoresObservaciones, SuplidorLectura, camposFacturaParaGuardar, formularioFacturaDesdeDocumento, useFacturasComerciales, type DatosFacturaFormulario } from "@/components/facturas-comerciales";
import { admiteVariosDocumentos, TIPO_FACTURA_COMERCIAL } from "@/lib/facturas-comerciales";
import { CorregirClienteDialog } from "@/components/expediente-corregir-cliente";
import { VincularOrdenExpedienteDialog, VincularOrdenExpedienteMenuItem, useOrdenVinculableExpediente } from "@/components/vincular-orden-expediente";
import { puedeCorregirCliente } from "@/lib/corregir-cliente";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { CuadreFacturas, pedirDetalleCuadre, usePublicarValoresCuadre } from "@/components/cuadre-facturas";
import { MODOS_SEGURO, modoSeguro, modoSeguroVisible, seguroDefinido, seguroEfectivo } from "@/lib/seguro-expediente";
import { useTasaSeguroDefecto } from "@/lib/seguro-tasa-config";
import { Switch } from "@/components/ui/switch";
import { DialogBody, Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogTrigger, DialogFooter } from "@/components/ui/dialog";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { ActualizadoBadge, HistorialDocumentoButton, useNombresUsuarios } from "@/components/documento-historial";
import { describirAuditoria, fmtFechaHora, fueReemplazado } from "@/lib/documento-versiones";
import { combinarAuditoriasExpediente, etiquetaPruebaAuditoria } from "@/lib/auditoria-expediente";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import {
  DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel,
  DropdownMenuSeparator, DropdownMenuSub, DropdownMenuSubContent, DropdownMenuSubTrigger,
} from "@/components/ui/dropdown-menu";
import { ArrowLeft, UserCog, CheckCircle2, Circle, Upload, Plus, FileText, AlertTriangle, DollarSign, Pencil, Trash2, Copy, ExternalLink, Search, Scale, ShieldCheck, LayoutGrid, FileCheck, Download, Check, FileOutput, ChevronDown, ChevronRight, RefreshCw, Globe, Ship, Container, MoreVertical, Printer, Repeat2, Mail, Undo2 } from "lucide-react";
import { Dispatch, Fragment, SetStateAction, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { CLAVE_CUENTA_SOLICITUD_ORIGINAL, claveLocalSolicitudOriginal, etiquetasFilaEstado, etiquetasDatos, campoParaAviso, fichaParaAviso, normalizarPreferenciaSolicitudOriginal, tonoAlertas, type PreferenciaSolicitudOriginal } from "@/lib/panel-expediente-dos-niveles";
import { elegirPreferenciaSincronizada, guardarPreferenciaCuenta, leerPreferenciaCuenta } from "@/lib/preferencias-cuenta";
import { createPortal } from "react-dom";
import { toast } from "@/lib/avisos";
import { fmtLocalDate, parseLocalDate, daysFromToday, hoyRD, hoyRDISO } from "@/lib/dates";
import { resumenPagoPuerto, esConceptoPagoPuerto } from "@/lib/pago-puerto";
import { TIPO_DOCUMENTO_PAGO, costoDelPermiso } from "@/lib/pago-vuce";
import { calcImpuestosLinea } from "@/lib/impuestos";
import { buildPreLiquidacionPdf } from "@/lib/pdf-preliquidacion";
import { conConsignatarioEfectivo, fetchConsignatarioEfectivo } from "@/lib/consignatario-efectivo";
import { ImpuestosSuspCtx, useImpuestosSusp, useEstadoSuspensivo, esRegimenSuspensivo } from "@/lib/impuestos";
import { SolicitudReembolsoPdfButton } from "@/components/solicitud-reembolso-pdf-button";
import { ReembolsoEstadoControl } from "@/components/reembolso-estado-control";
import { useTasaCambioForExpediente, debeCongelar } from "@/lib/tasa-cambio";
import { AutoField } from "@/components/auto-field";
import { BadgeVigenciaPinDga } from "@/components/badge-vigencia";
import { AplicarCertificadoPartidas } from "@/components/aplicar-certificado-partidas";
import { PaqueteRectificacionButton } from "@/components/paquete-rectificacion-button";
import { OficioRectificacionButton } from "@/components/oficio-rectificacion-button";
import { CorreoDgaButton } from "@/components/correo-dga-button";
import { PaqueteFacturaCliente } from "@/components/paquete-factura-cliente";
import { EstadoEnvioPaquete, esTipoPaquete } from "@/components/estado-envio-paquete";
import { EscanearPagoPuerto, type DocumentoPagoSubido } from "@/components/escanear-pago-puerto";
import { esDocumentoResultadoDga, camposDesdeDocumentoDga, completarResultadoDga } from "@/lib/resultado-dga-documentos";
import { TIPO_CARTA_RUTA, TIPO_SOLICITUD_DESPACHO, decidirDespachoCartaRuta, guardarReferenciaCartaRuta, leerReferenciaCartaRuta, guardarReferenciaSolicitudDespacho, leerReferenciaSolicitudDespacho, compararSolicitudDespacho, type CartaRuta } from "@/lib/carta-ruta";
import { extractSolicitudFromDocument } from "@/lib/ai-ocr.functions";
import { DeclaracionOrigenProvider, useDeclaracionOrigen } from "@/components/declaracion-origen-context";
import { LiquidacionDgaProvider, useLiquidacionDga } from "@/components/liquidacion-dga-context";
import { prepararGuardadoLiquidacion, type CambiosLiquidacion } from "@/lib/liquidacion-dga-documento";
import { EtiquetaAutoDua, LecturaDuaDocumento, avisarLecturaDua, useProcesarLecturaDua } from "@/components/lectura-dua";
import { TIPO_DUA, TIPO_LIQUIDACION, esTipoLecturaDua } from "@/lib/declaracion-dua";
import { TIPO_SEGUIMIENTO_SIGA, type SeguimientoSiga } from "@/lib/seguimiento-siga";
import { EtiquetaAutoOperativo, LecturaOperativaDocumento, RevisionAutocompletado, tipoOperativo, type LecturaOperativaPendiente } from "@/components/autocompletar-operativo";
import { esExpedienteNuevoOperativo } from "@/lib/autocompletar-operativo";
import { leerDocumentoOperativo } from "@/lib/autocompletar-operativo.functions";
import { aplicarSeguimientoSiga, evaluarSeguimientoSiga, type EvaluacionSiga } from "@/lib/seguimiento-siga-evaluar";
import { AvisosSeguimientoSiga, DatosSigaBlock, EtiquetaAutoSiga, HistorialProcesosSiga, LecturaSigaDocumento, RevisionSeguimientoSiga, guardarLecturaSigaFallida, useLeerSeguimientoSiga, type LecturaSigaPendiente } from "@/components/seguimiento-siga";
import { LecturaReciboDocumento, avisarLecturaRecibo, useProcesarLecturaRecibo } from "@/components/recibo-dga-lectura";
import { TIPO_RECIBO_DGA } from "@/lib/recibo-dga";
import { TIPO_CERTIFICADO_DGA, decidirCertificadoDga, guardarReferenciaCertificado, leerReferenciaCertificado, type CertificadoDga } from "@/lib/certificado-origen-dga";

import { CatalogCombobox } from "@/components/catalog-combobox";
import { CatalogoAutocomplete } from "@/components/catalogo-autocomplete";
import { DepositoDestinoField } from "@/components/deposito-destino-field";
import { DgaCombobox } from "@/components/dga-combobox";
import { DgaProductoSearch } from "@/components/dga-producto-search";
import { datosProductoHistorico } from "@/lib/dga-productos";
import { buscarSugerenciasProducto } from "@/lib/catalogo-arancelario-queries";
import { ArancelProductoAviso } from "@/components/arancel-producto-aviso";
import { normalizarNombre, patronSinTildes } from "@/lib/search-filter";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";

import { GenerarXmlSigaButton } from "@/components/generar-xml-siga";
import { GenerarXmlCertificadoOrigenButton } from "@/components/generar-xml-certificado-origen";
import { WhatsAppButton } from "@/components/whatsapp-button";
import { EmailButton } from "@/components/email-button";
import { SearchEmailButton } from "@/components/search-email-button";
import { ChecklistHitos } from "@/components/checklist-hitos";
import { FacturaEcfSelector } from "@/components/factura-ecf-selector";
import { VincularFacturaDialog } from "@/components/vincular-factura-dialog";
import { parteAsignada } from "@/lib/factura-ecf-asignacion";
import { EscanearFacturaButton } from "@/components/escanear-factura-button";
import { TIPOS_BIENES_SERVICIOS, TIPOS_RETENCION_ISR } from "@/lib/fiscal-606";
import { REEMBOLSO_INICIAL_NUEVO, reembolsoPorConcepto, tieneDatosFiscales, type ConceptoGastoCatalogo } from "@/lib/gasto-formulario";
import { PortadaExpedienteButton } from "@/components/portada-expediente-button";
import { ESTADO_LABEL, ESTADO_ORDEN, estadoIndex, validarAvanceEstado, fechasDespachoFaltantes, checksForzables, calcularEtapa, pendientesSiguienteEstado, faltantesEtapa } from "@/lib/estados-expediente";
import { usePlazosRegimen, plazoEfectivo } from "@/lib/plazo-presentacion";
import { unitFob, loadBrokerConfig } from "@/lib/siga-xml";
import { useMyRoles, useCurrentUser } from "@/lib/auth-hooks";
import { duplicarExpediente } from "@/lib/duplicar-expediente";
import { alertasExpedienteCompartidas } from "@/lib/alertas-expediente-compartidas";
import { useDatosAlertasExpediente } from "@/lib/use-alertas-expediente";
import { DocumentoPreviewButton } from "@/components/documento-preview-dialog";
import { programarPrecargaVisorPdf } from "@/components/normativa/visor-pdf";
import { EnviarPapeleraDialog, PapeleraDocumentosButton } from "@/components/documentos-papelera";
import { CambiarTipoDocumentoDialog } from "@/components/cambiar-tipo-documento";
import { DocumentoTamano } from "@/components/documento-tamano";
import { SubirJuegoDocumentos } from "@/components/subir-juego-documentos";
import { DescargarDocumentosZip } from "@/components/descargar-documentos-zip";
import { GenerarDocumentoButton } from "@/components/generar-documento-dialog";
import { TerceroExtranjeroPicker } from "@/components/terceros-extranjeros";
import type { TerceroExtranjero } from "@/components/terceros-extranjeros";
import { camposProveedorCatalogo, resolverExportadorFactura } from "@/lib/exportador-factura-catalogo";
import { resolverPaisDocumento } from "@/lib/pais-documento";
import { coincidenciasClienteDocumento } from '@/lib/cliente-documento';
import { TabRecepcion } from "@/components/tab-recepcion";
import { EscanearBlButton, EscanearFacturaButton as EscanearFacturaExpButton } from "@/components/escanear-documento-expediente-buttons";
import { NuevoDesdeXmlButton } from "@/components/nuevo-desde-xml-button";
import { type OcrExtraction } from "@/lib/ai-ocr.functions";
import { AvisoDocumentosCombinados, useDocumentosCombinados } from "@/components/documentos-combinados-aviso";
import { datosDocumentalesCorreo, deduplicarAdjuntosCorreo, type AdjuntoGuardadoCorreo } from "@/lib/correo-adjuntos";
import { agruparAdjuntosCorreo, etiquetaOriginalIncluido, nombreUnido, unirArchivosPdf } from "@/lib/correo-adjuntos-union";
import { ConfirmarClienteCorreo, useDecisionClienteCorreo } from "@/components/correos/confirmar-cliente";
import type { ClienteConRnc } from "@/lib/correo-cliente-partes";
import { CARGA_ESTRICTA_CORREO_KEY, adjuntosACargar, cargaEstrictaActiva, esDocumentoUnidoCorreo } from "@/lib/correo-carga-estricta";
import { VerPartesDocumento } from "@/components/correos/ver-partes-documento";
import { prepararFacturasCorreo } from "@/lib/factura-expediente-escaneo";
import { agregarProductosFactura } from "@/lib/factura-expediente-arancel";
import { acumularValoresFactura } from "@/lib/factura-comercial-cif";
import { sumarOtrosDocumentos, mismoImporteOcr } from '@/lib/bl-collect-charges';
import { classifyArancelLote } from "@/lib/ai-arancel.functions";
import { confirmacionPendienteSolicitud, correoConfirmacionSolicitud, faltantesConfirmacion, cuerpoHtmlConfirmacion } from "@/lib/correo-confirmacion";
import { nombreArchivoStorage } from "@/lib/nombre-archivo-storage";
import {
  HerramientasDgaVuceItems,
  HerramientasDgaVuceMenu,
  RastreosEnvioItems,
  RastreosEnvioMenu,
} from "@/components/accesos-rapidos-expediente";
import {
  FORMULARIO_DUA_RD,
  ServicioAduaneroFields,
  servicioAduaneroDeExpediente,
  useServicioAduaneroTotales,
  useFilasServicioAduanero,
  useTarifasServicioAduanero,
  totalServicioUsd,
  totalCostoMercanciaRd,
  filaReemplazadaPorServicio,
  guardarFilasServicioAduanero,
  type FilaServicio,
} from "@/lib/servicio-aduanero";


const SUG_MEDIO = ["Marítimo", "Aéreo", "Terrestre", "Courier", "Multimodal"];
async function avisoDuplicadoExpediente(error: unknown, valores: Record<string, unknown>, excluirId?: string) {
  return mensajeDuplicadoExpediente(error, valores, async (campo, valor) => {
    // lectura-acotada: termina en `.limit(1).maybeSingle()`; solo busca la referencia duplicada.
    let consulta = supabase.from("expedientes").select("numero").eq(campo, valor);
    if (excluirId) consulta = consulta.neq("id", excluirId);
    const { data, error: errorConsulta } = await consulta.limit(1).maybeSingle();
    return errorConsulta ? null : data?.numero ?? null;
  }, async (numero) => {
    // lectura-acotada: una sola fila por módulo, solo para nombrar a quién pertenece el número.
    const { data: orden } = await supabase.from("ordenes").select("numero, estado").eq("numero", numero).limit(1).maybeSingle();
    if (orden) return `la Orden ${orden.numero} (${ordenEstadoLabel(orden.estado).toLowerCase()})`;
    const { data: cot } = await supabase.from("cotizaciones").select("numero").eq("numero", numero).limit(1).maybeSingle();
    return cot ? `la Cotización de Compra ${cot.numero}` : null;
  });
}
const SUG_NAVIERA = ["Maersk", "MSC", "CMA CGM", "Hapag-Lloyd", "Evergreen", "ONE", "Cosco", "Seaboard Marine", "King Ocean", "ZIM", "Copa Cargo", "DHL", "FedEx", "UPS"];
const SUG_PAIS = ["China", "Estados Unidos", "España", "México", "Colombia", "Panamá", "Brasil", "Alemania", "Italia", "Turquía", "India", "Corea del Sur", "Japón", "Vietnam", "Chile", "Argentina", "Perú", "Guatemala", "Costa Rica", "Países Bajos"];
const SUG_INCOTERM = ["EXW", "FCA", "FAS", "FOB", "CFR", "CIF", "CPT", "CIP", "DAP", "DPU", "DDP"];
const SUG_PUERTO_SALIDA = ["Shanghai", "Ningbo", "Shenzhen", "Hong Kong", "Busan", "Kaohsiung", "Miami", "Port Everglades", "Jacksonville", "Houston", "New York", "Valencia", "Barcelona", "Algeciras", "Rotterdam", "Hamburgo", "Amberes", "Cartagena", "Manzanillo (PA)", "Balboa"];
const SUG_PUERTO_ARRIBO = ["Puerto Multimodal Caucedo", "Puerto de Haina Oriental", "Puerto de Haina Occidental", "Puerto de Río Haina", "Puerto de Boca Chica", "Puerto de Manzanillo", "Puerto Plata", "AILA (Las Américas)", "AIC (Cibao)", "AIP (Punta Cana)", "Aeropuerto La Isabela"];
const SUG_PREFERENCIA = ["DR-CAFTA", "EPA", "Ninguna"];
const TIPOS_INSPECCION = ["Despacho Expreso", "Verificación Visual", "Verificación Full", "Verificación Nevera", "Verificación Depósito", "Descarga en Puerto"];

function TipoInspeccionSelector({ value, onChange, disabled, header = false }: { value: string; onChange: (value: string) => void; disabled: boolean; header?: boolean }) {
  return (
    <Select value={value ?? ""} onValueChange={onChange} disabled={disabled}>
      <SelectTrigger aria-label={header ? "Tipo de Inspección en encabezado" : "Tipo de Inspección"} className={header ? "h-8 w-auto min-w-0 gap-1.5 px-2 font-medium text-foreground disabled:opacity-100 [&>span]:line-clamp-none [&>span]:whitespace-normal [&>span]:break-normal" : undefined}>
        <SelectValue placeholder={header ? "—" : "Selecciona tipo de inspección"} />
      </SelectTrigger>
      <SelectContent>
        {TIPOS_INSPECCION.map((tipo) => <SelectItem key={tipo} value={tipo}>{tipo}</SelectItem>)}
      </SelectContent>
    </Select>
  );
}

const searchSchema = z.object({
  nuevo: fallback(z.string(), "").default(""),
  solicitud: fallback(z.string(), "").default(""),
  correo: fallback(z.string(), "").default(""),
  tipo: fallback(z.string(), "").default(""),
  ficha: fallback(z.string(), "").default(""),
});

export const Route = createFileRoute("/_authenticated/expedientes/$id")({
  head: () => ({
    meta: [
      { title: "Detalle de Expediente | ADECOMEX" },
      { name: "description", content: "Consulta y gestión del expediente de importación en ADECOMEX." },
      { property: "og:title", content: "Detalle de Expediente | ADECOMEX" },
      { property: "og:description", content: "Consulta y gestión del expediente de importación en ADECOMEX." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  validateSearch: zodValidator(searchSchema),
  component: ExpedienteConGuardado,
});

function ExpedienteConGuardado() {
  const { id } = Route.useParams();
  return <ExpedienteGuardadoProvider key={id}><DeclaracionOrigenProvider><LiquidacionDgaProvider><DetalleExpediente /></LiquidacionDgaProvider></DeclaracionOrigenProvider></ExpedienteGuardadoProvider>;
}

// Helpers para inputs `datetime-local` (vigencia del PIN de pago DGA).
function isoToLocalInput(iso: string | null | undefined): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (isNaN(d.getTime())) return "";
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
}
function localInputToIso(v: string | null | undefined): string | null {
  if (!v) return null;
  const d = new Date(v);
  return isNaN(d.getTime()) ? null : d.toISOString();
}
// Fecha de Término = Fecha de registro + 96 horas exactas.
function terminoPin(registroLocal: string): string {
  const d = new Date(registroLocal);
  if (isNaN(d.getTime())) return "";
  return isoToLocalInput(new Date(d.getTime() + 96 * 3600000).toISOString());
}

// PIN de pago Almacenaje / Contenedor (Resultado oficial DGA).
const OPCIONES_PIN_ALMACENAJE = ["DPW", "HIT", "RODEMSA", "GLOBAL STORE", "DIF", "TD BONDED", "ALMADELA", "HAINA BONDED"];
const OPCIONES_PIN_CONTENEDOR = ["DPH", "FDA", "PORTCOLLECT", "VECONINTER"];
function normalizarPinesPago(payload: any) {
  for (const k of [
    "pin_almacenaje", "pin_almacenaje_fecha_registro", "pin_almacenaje_fecha_pago",
    "pin_contenedor", "pin_contenedor_fecha_registro", "pin_contenedor_fecha_pago",
    "valores_enviados_at",
  ]) {
    if (!payload[k]) payload[k] = null;
  }
  for (const k of ["pin_almacenaje_monto", "pin_contenedor_monto"]) {
    payload[k] = payload[k] === "" || payload[k] == null ? null : Number(payload[k]);
  }
  payload.valores_enviados = !!payload.valores_enviados;
  // Fechas vacías → NULL (Postgres no acepta '' en columnas date/timestamp).
  for (const k of CAMPOS_FECHA_EXPEDIENTE) {
    if (k in payload && (payload[k] === "" || (typeof payload[k] === "string" && !payload[k].trim()))) payload[k] = null;
  }
}
const CAMPOS_FECHA_EXPEDIENTE = [
  "certificado_periodo_desde", "certificado_periodo_hasta", "fecha_aprobacion_despacho", "fecha_cargado",
  "fecha_cierre", "fecha_compromiso", "fecha_despachado", "fecha_en_transito", "fecha_entregado",
  "fecha_facturado", "fecha_llegada_real", "fecha_presentado", "fecha_presentacion_real", "fecha_recibido", "fecha_tasa_manual",
  "fecha_verificado", "impuestos_override_at", "liq_siga_fecha_pago", "liq_siga_fecha_registro",
  "liq_siga_registro_at", "liq_siga_termino_at", "reembolso_fecha_pago", "reembolso_generado_at",
  "eliminado_en",
];


const TIPOS_DOC = [
  "Factura proforma","Factura comercial","Bill of Lading","Guía aérea","Lista de empaque",
  "Certificado de origen",TIPO_CERTIFICADO_DGA,"Certificado Sanitario/Fitosanitario","Certificado de análisis",
  TIPO_SEGUIMIENTO_SIGA,"Declaración Única Aduanera (DUA)","Reporte de Liquidación de Impuestos",
  "Recibo Pago de Impuestos","PIN de Pago de Impuestos",TIPO_SOLICITUD_DESPACHO,TIPO_CARTA_RUTA,"Recibo Pago de Contenedor","Factura Pago de Almacenaje","Factura Pago Cargos Locales","PIN de Pago Permiso VUCE","Recibo Pago Permiso VUCE",
  "Permiso VUCE previo","Orden de compra",
  "Carta de instrucción","Póliza de seguro","DUA","Evidencia de entrega","Otro (Liquidación)","Otro",
];

const CHECKLIST_DOCUMENTOS_BASE = [
  "Declaración Única Aduanera (DUA)","Reporte de Liquidación de Impuestos",
  "Factura comercial","Bill of Lading","Lista de empaque",
  "Certificado de origen","Certificado Sanitario/Fitosanitario","Certificado de análisis",
];

const DOC_ESTADO_STYLE: Record<string, { dot: string; text: string; label: string }> = {
  pendiente: { dot: "bg-muted-foreground/40", text: "text-muted-foreground", label: "Pendiente" },
  recibido: { dot: "bg-emerald-500", text: "text-emerald-600", label: "Recibido" },
  observado: { dot: "bg-amber-500", text: "text-amber-600", label: "Observado" },
  aprobado: { dot: "bg-emerald-700", text: "text-emerald-700", label: "Aprobado" },
  vencido: { dot: "bg-destructive", text: "text-destructive", label: "Vencido" },
};

// Bloques fijos de la ficha Documentos (Declaración / Liquidación), en el orden solicitado.
const BLOQUE_DECLARACION: { tipo: string; label: string; obligatorio?: boolean }[] = [
  { tipo: "Factura comercial", label: "Factura Comercial", obligatorio: true },
  { tipo: "Bill of Lading", label: "Bill of Lading", obligatorio: true },
  { tipo: "Lista de empaque", label: "Lista de Empaque" },
  { tipo: "Certificado de origen", label: "Certificado de Origen" },
  { tipo: TIPO_CERTIFICADO_DGA, label: TIPO_CERTIFICADO_DGA },
  { tipo: "Certificado Sanitario/Fitosanitario", label: "Certificado Sanitario/Fitosanitario" },
  { tipo: "Certificado de análisis", label: "Certificado de Análisis" },
];

const BLOQUE_LIQUIDACION: { tipo: string; label: string }[] = [
  { tipo: TIPO_SEGUIMIENTO_SIGA, label: TIPO_SEGUIMIENTO_SIGA },
  { tipo: "Declaración Única Aduanera (DUA)", label: "Declaración Única Aduanera (DUA)" },
  { tipo: "Reporte de Liquidación de Impuestos", label: "Liquidación de Impuestos" },
  { tipo: "Recibo Pago de Impuestos", label: "Recibo Pago de Impuestos" },
  { tipo: "PIN de Pago de Impuestos", label: "PIN de Pago de Impuestos" },
  { tipo: TIPO_SOLICITUD_DESPACHO, label: TIPO_SOLICITUD_DESPACHO },
  { tipo: TIPO_CARTA_RUTA, label: TIPO_CARTA_RUTA },
  { tipo: "Recibo Pago de Contenedor", label: "Recibo Pago de Contenedor" },
  { tipo: "Factura Pago de Almacenaje", label: "Factura Pago de Almacenaje" },
  { tipo: "Factura Pago Cargos Locales", label: "Factura Pago Cargos Locales" },
  { tipo: "PIN de Pago Permiso VUCE", label: "PIN de Pago Permiso VUCE" },
  { tipo: "Recibo Pago Permiso VUCE", label: "Recibo Pago Permiso VUCE" },
];

const TIPO_OTROS_DECLARACION = "Otro";
const TIPO_OTROS_LIQUIDACION = "Otro (Liquidación)";

function FilaDocumento({ label, obligatorio, doc, nombres = {}, onUpload, onMarcarRecibido, onEstado, onEliminar, onCambiarTipo, extra }: {
  label: string; obligatorio?: boolean; doc?: any; nombres?: Record<string, string>; extra?: ReactNode;
  onUpload: () => void; onMarcarRecibido?: () => void; onEstado: (v: string) => void; onEliminar: () => void; onCambiarTipo?: () => void;
}) {
  const st = DOC_ESTADO_STYLE[doc?.estado ?? "pendiente"] ?? DOC_ESTADO_STYLE.pendiente;
  const vd = doc?.fecha_vencimiento ? daysFromToday(doc.fecha_vencimiento) : NaN;
  const vencido = !isNaN(vd) && vd < 0;
  return (
    <div className="border-b border-border/40 last:border-0">
    <div className="flex items-center gap-2 py-[3px] text-[12px]">
      <span className={`h-2 w-2 rounded-full shrink-0 ${st.dot}`} />
      <span className="w-52 shrink-0 truncate font-medium" title={label}>
        {obligatorio && <span className="text-destructive mr-0.5" title="Obligatorio para pasar a Presentado">*</span>}
        {label}
      </span>
      {/* Ancho mínimo propio: el nombre se recorta con «…» pero nunca queda en cero, así el tamaño no se monta encima. */}
      <div className="flex-1 min-w-[10rem] overflow-hidden text-muted-foreground">
        <div className="flex items-center gap-1 min-w-0" title={[doc?.storage_path ? nombreArchivo(doc.storage_path) : "", doc?.tipo === TIPO_CARTA_RUTA ? leerReferenciaCartaRuta(doc.observaciones) : doc?.tipo === TIPO_SOLICITUD_DESPACHO ? leerReferenciaSolicitudDespacho(doc.observaciones) : ""].filter(Boolean).join("\n")}>
          <span className="truncate min-w-0">{doc?.storage_path ? nombreArchivo(doc.storage_path) : doc ? <span className="text-[10px]">(sin archivo)</span> : ""}</span>
          {doc?.storage_path && <DocumentoTamano path={doc.storage_path} />}
        </div>
        {doc && fueReemplazado(doc) && (
          <div className="flex flex-wrap items-center gap-x-1 gap-y-0.5">
            <ActualizadoBadge doc={doc} nombres={nombres} />
            <HistorialDocumentoButton doc={doc} nombres={nombres} visorInterno />
          </div>
        )}
        {doc?.tipo === TIPO_CARTA_RUTA && leerReferenciaCartaRuta(doc.observaciones) && <div className="text-[11px] whitespace-normal break-words">{leerReferenciaCartaRuta(doc.observaciones)}</div>}
        {doc?.tipo === TIPO_SOLICITUD_DESPACHO && leerReferenciaSolicitudDespacho(doc.observaciones) && <div className="text-[11px] whitespace-normal break-words">No. de Solicitud: {leerReferenciaSolicitudDespacho(doc.observaciones)}</div>}
      </div>
      <span className="w-16 shrink-0 font-mono text-[11px] text-primary">{doc?.storage_path && doc?.codigo_siga ? doc.codigo_siga : ""}</span>
      {doc ? (
        <Select value={doc.estado ?? "pendiente"} onValueChange={onEstado}>
          <SelectTrigger className="w-[6.5rem] shrink-0 h-6 text-[11px] px-2"><SelectValue /></SelectTrigger>
          <SelectContent>{["pendiente", "recibido", "observado", "aprobado", "vencido"].map((s) => <SelectItem key={s} value={s}>{s}</SelectItem>)}</SelectContent>
        </Select>
      ) : (
        <span className="w-[6.5rem] shrink-0 text-[11px] text-muted-foreground">Pendiente</span>
      )}
      <span className="shrink-0 whitespace-nowrap text-[11px] text-muted-foreground inline-flex items-center gap-1">
        <span title="Recibido (primera carga)">{doc?.fecha_recepcion ? fmtLocalDate(doc.fecha_recepcion) : "—"}</span>
        {doc?.fecha_vencimiento && (
          <span className={`ml-1 ${vencido ? "text-destructive font-medium" : "text-[10px]"}`} title="Vencimiento">
            {fmtLocalDate(doc.fecha_vencimiento)}
          </span>
        )}
      </span>
      <div className="flex items-center gap-0.5 shrink-0">
        {doc?.tipo === TIPO_CERTIFICADO_DGA && leerReferenciaCertificado(doc.observaciones) && (
          <Popover><PopoverTrigger asChild><Button variant="ghost" size="icon" className="h-6 w-6" title="Datos oficiales de origen" aria-label="Datos oficiales de origen"><FileCheck className="h-3 w-3" /></Button></PopoverTrigger>
            <PopoverContent className="w-96 max-w-[calc(100vw-2rem)]"><p className="text-xs font-semibold mb-2">Constancia oficial SIGA</p><p className="whitespace-pre-wrap break-words text-xs max-h-80 overflow-y-auto">{leerReferenciaCertificado(doc.observaciones)}</p></PopoverContent>
          </Popover>
        )}
        {doc?.storage_path && <DocumentoPreviewButton path={doc.storage_path} tipoDocumento={label} variant="ghost" size="sm" label="Ver" visorInterno />}
        <Button variant="outline" size="sm" className="h-6 px-1.5 text-[11px]" onClick={onUpload}>
          <Upload className="h-3 w-3 mr-0.5" />{doc?.storage_path ? "Reemplazar" : "Subir"}
        </Button>
        {(!doc || doc.estado === "pendiente") && onMarcarRecibido && (
          <Button variant="ghost" size="sm" className="h-6 px-1.5 text-[11px]" onClick={onMarcarRecibido}>
            <Check className="h-3 w-3 mr-0.5" />Recibido
          </Button>
        )}
        {doc && (
          <>
            <Button variant="ghost" size="icon" className="h-6 w-6" onClick={onUpload} title="Editar datos"><Pencil className="h-3 w-3" /></Button>
            {onCambiarTipo && <Button variant="ghost" size="icon" className="h-6 w-6" onClick={onCambiarTipo} title="Cambiar tipo de documento" aria-label="Cambiar tipo de documento"><Repeat2 className="h-3 w-3" /></Button>}
            <Button variant="ghost" size="icon" className="h-6 w-6 text-destructive" onClick={onEliminar} title="Eliminar"><Trash2 className="h-3 w-3" /></Button>
          </>
        )}
      </div>
    </div>
    {extra && <div className="sticky left-0 max-w-[calc(100vw-5rem)] pb-1 pl-4 sm:max-w-none sm:pl-[14.5rem]">{extra}</div>}
    </div>
  );
}

function FilaOtros({ archivos, nombres = {}, onAgregar, onEditar, onEstado, onEliminar, onCambiarTipo }: {
  archivos: any[]; nombres?: Record<string, string>; onAgregar: () => void; onEditar: (d: any) => void; onEstado: (id: string, v: string) => void; onEliminar: (d: any) => void; onCambiarTipo?: (d: any) => void;
}) {
  return (
    <div className="flex items-start gap-2 py-[3px] text-[12px]">
      <span className={`h-2 w-2 rounded-full shrink-0 mt-[5px] ${archivos.length ? "bg-emerald-500" : "bg-muted-foreground/40"}`} />
      <div className="flex-1 min-w-0">
        <div className="font-medium">Otros <span className="text-[11px] text-muted-foreground">({archivos.length} archivo{archivos.length === 1 ? "" : "s"})</span></div>
        {archivos.map((o) => (
          <div key={o.id} className="flex items-center gap-2 py-[1px] text-[11px]">
            <span className="w-16 shrink-0 font-mono text-primary">{o.codigo_siga ?? ""}</span>
            <div className="flex items-center gap-1 flex-1 min-w-[8rem] overflow-hidden" title={o.storage_path ? nombreArchivo(o.storage_path) : undefined}>
              <span className="truncate min-w-0">{o.storage_path ? nombreArchivo(o.storage_path) : "(sin archivo)"}</span>
              {o.storage_path && <DocumentoTamano path={o.storage_path} />}
            </div>
            {o.storage_path && <DocumentoPreviewButton path={o.storage_path} tipoDocumento={o.tipo} variant="ghost" size="sm" label="Ver" visorInterno />}
            <HistorialDocumentoButton doc={o} nombres={nombres} visorInterno />
            <Select value={o.estado ?? "pendiente"} onValueChange={(v) => onEstado(o.id, v)}>
              <SelectTrigger className="w-[6.5rem] shrink-0 h-5 text-[10px] px-1.5"><SelectValue /></SelectTrigger>
              <SelectContent>{["pendiente", "recibido", "observado", "aprobado", "vencido"].map((s) => <SelectItem key={s} value={s}>{s}</SelectItem>)}</SelectContent>
            </Select>
            <span className="shrink-0 whitespace-nowrap text-muted-foreground inline-flex items-center gap-1"><span title="Recibido (primera carga)">{o.fecha_recepcion ? fmtLocalDate(o.fecha_recepcion) : "—"}</span><ActualizadoBadge doc={o} nombres={nombres} /></span>
            <Button variant="ghost" size="icon" className="h-5 w-5" onClick={() => onEditar(o)} title="Editar datos"><Pencil className="h-3 w-3" /></Button>
            {onCambiarTipo && <Button variant="ghost" size="icon" className="h-5 w-5" onClick={() => onCambiarTipo(o)} title="Cambiar tipo de documento" aria-label="Cambiar tipo de documento"><Repeat2 className="h-3 w-3" /></Button>}
            <Button variant="ghost" size="icon" className="h-5 w-5 text-destructive" onClick={() => onEliminar(o)} title="Eliminar"><Trash2 className="h-3 w-3" /></Button>
          </div>
        ))}
      </div>
      <Button variant="outline" size="sm" className="h-6 px-1.5 text-[11px] shrink-0" onClick={onAgregar}>
        <Upload className="h-3 w-3 mr-0.5" />Agregar
      </Button>
    </div>
  );
}

const TIPOS_INCIDENCIA = [
  "Documento faltante","Inconsistencia en factura","Diferencia de peso/cantidad",
  "Retención en aduana","Inspección física","Retraso de naviera","Cargo adicional","Dirección incorrecta","Otro",
];

// Costo de mercancía (Liquidación): cargos físicos del contenedor/mercancía.
// Servicio Aduanero (pago a la DGA) sí va aquí: fila automática + concepto manual de respaldo.
const CONCEPTOS_COSTO_ADICIONALES = [
  "Gestión Aduanal", "Tasa Servicio Aduanero", "Almacenaje", "Demora de contenedor", "Uso de Chasis", "Flete Terrestre", "Cargos Locales",
  "Cargos THC", "Gastos en Puerto", "Comisiones Bancarias", "Transporte local", "Permiso VUCE", "Otros",
];
/** Conceptos de Costo de mercancía que abren en US$ al crear una fila nueva. */
const CONCEPTOS_COSTO_USD_DEFAULT = ["Cargos THC", "Cargos Locales"];

const CONCEPTOS_FACTURA = [
  "Honorarios","Transporte","Gestión aduanal","Reembolso de gastos","Servicios adicionales","Otros",
];
const ESTADOS_FACTURA = ["pendiente","cobrada","anulada"];

function ReadOnlyField({ label, value }: { label: string; value?: string | null }) {
  const tarjeta = useTarjetaCampos();
  // Referencia no editable: texto normal en lectura; gris con candado mientras se edita.
  if (tarjeta) return (
    <CampoTarjeta etiqueta={label} className="tc-campo-texto" iconos={tarjeta.lectura ? undefined : <CandadoCampo texto="Referencia conservada; no editable" />}>
      {tarjeta.lectura ? <ValorLectura>{value || "—"}</ValorLectura> : <ValorCalculado>{value || "—"}</ValorCalculado>}
    </CampoTarjeta>
  );
  return (
    <div className="grid gap-1.5">
      <Label className="text-muted-foreground">{label}</Label>
      <div className="h-9 px-3 rounded-md border bg-background/50 flex items-center text-sm">{value || <span className="text-muted-foreground">—</span>}</div>
    </div>
  );
}

const TAB_ORDER_KEY = "exp-tab-order-v1";
const TAB_LABELS: Record<string, string> = {
  info: "Generales",
  checklist: "Seguimientos",
  liqfinal: "Liquidación",
  docs: "Documentos",
  permisos: "Permisos",
  transportes: "Transportes",
  recepcion: "Recepción",
  inc: "Incidencias",
  cost: "Finanzas",
  costprod: "Costos",
  aud: "Auditoría",
};
const DEFAULT_TAB_ORDER = Object.keys(TAB_LABELS);

// Timestamp del último guardado propio por expediente, para no auto-avisar por Realtime.
const ultimoGuardadoPropio = new Map<string, number>();

type EstadoGuardadoHeader = { hayCambios: boolean; editable: boolean; puedeEditar: boolean; pendiente: boolean; estado: "ok" | "error" | null } | null;
function publicarEstadoGuardado(e: EstadoGuardadoHeader) {
  if (typeof window === "undefined") return;
  (window as any).__expGuardado = e;
  window.dispatchEvent(new CustomEvent("exp-guardado-estado", { detail: e }));
}

function ControlesGuardadoHeader({ expedienteId, compacto = false, soloGuardar = false, editarSecundario = false, avisoTemporal = false }: { expedienteId: string; compacto?: boolean; soloGuardar?: boolean; editarSecundario?: boolean; avisoTemporal?: boolean }) {
  const qc = useQueryClient();
  const registro = useGuardadoExpediente();
  const [st, setSt] = useState<EstadoGuardadoHeader>(null);
  useEffect(() => {
    setSt((window as any).__expGuardado ?? null);
    const h = (ev: Event) => setSt((ev as CustomEvent).detail ?? null);
    window.addEventListener("exp-guardado-estado", h);
    return () => window.removeEventListener("exp-guardado-estado", h);
  }, []);
  const [guardadoReciente, setGuardadoReciente] = useState(false);
  const ultimoAnuncio = useRef(registro?.guardados ?? 0);
  useEffect(() => {
    const numero = registro?.guardados ?? 0;
    if (numero === ultimoAnuncio.current) return;
    ultimoAnuncio.current = numero;
    setGuardadoReciente(true);
    const timer = window.setTimeout(() => setGuardadoReciente(false), AVISO_GUARDADO_MS);
    return () => window.clearTimeout(timer);
  }, [registro?.guardados]);
  const [refrescando, setRefrescando] = useState(false);
  const refrescar = async () => {
    setRefrescando(true);
    try { await refrescarExpediente(qc, expedienteId); await qc.invalidateQueries(); } finally { setRefrescando(false); }
  };
  return (
    <div className={compacto ? "flex items-center gap-1" : "flex items-center gap-1.5 border-l pl-1.5"}>
      {(!avisoTemporal || registro?.estado === "error") && <span className="flex shrink-0 items-center justify-center gap-1 text-xs" role="status" title={registro?.estado === "error" ? "No se pudo guardar, intenta de nuevo" : registro?.hayCambios ? "Cambios sin guardar" : undefined}>
        {registro?.estado === "error" ? <span className="text-destructive">✗<span className="sr-only">No se pudo guardar, intenta de nuevo</span></span> : registro?.hayCambios ? <span className="h-2 w-2 rounded-full bg-warning"><span className="sr-only">Cambios sin guardar</span></span> : (avisoTemporal ? guardadoReciente : true) && registro?.estado === "ok" ? <span className="text-success">{avisoTemporal ? "✓ Cambios guardados" : "✓"}<span className="sr-only">{!avisoTemporal && "Cambios guardados"}</span></span> : null}
      </span>}
      {st?.puedeEditar && !registro?.hayCambios ? (
        <Button size={compacto ? "sm" : "default"} variant={editarSecundario ? "outline" : "default"} className={cn(compacto ? "w-24 shrink-0" : "w-32 shrink-0", editarSecundario && "editar-secundario")} onClick={() => window.dispatchEvent(new Event("exp-editar"))} aria-label="Editar">
          {avisoTemporal && guardadoReciente ? "Guardado ✓" : <><Pencil className="h-4 w-4 mr-1" /> Editar</>}
        </Button>
      ) : (
        <Button
          size={compacto ? "sm" : "default"}
          className={compacto ? "relative w-24 shrink-0 px-3" : "relative w-32 shrink-0 px-3"}
          disabled={!registro?.hayCambios || registro?.pendiente}
          onClick={() => { void registro?.guardar().catch(() => toast.error("No se pudieron guardar todos los cambios; revisa los datos pendientes.", { critico: true })); }}
          title={!registro?.hayCambios ? "Sin cambios" : "Guardar cambios de todas las fichas"}
          aria-label="Guardar cambios"
        >
          {registro?.hayCambios && <span className="absolute -right-1 -top-1 h-3 w-3 rounded-full border-2 border-background bg-warning" />}
          {registro?.pendiente ? "Guardando…" : avisoTemporal && guardadoReciente && !registro?.hayCambios ? "Guardado ✓" : !registro?.hayCambios ? "Sin cambios" : avisoTemporal ? "Guardar cambios" : compacto ? "Guardar" : "Guardar cambios"}
        </Button>
      )}
      {st?.editable && <Button type="button" size="sm" variant="outline" disabled={registro?.pendiente} onClick={() => {
        if (registro?.hayCambios && !confirm("¿Cancelar edición y descartar todos los cambios sin guardar? Los datos ya guardados no se modifican.")) return;
        if (registro && !registro.cancelarEdicion()) { toast.error("No se pudo cancelar mientras hay un guardado pendiente o un formulario sin salida de cancelación."); return; }
        window.dispatchEvent(new Event("exp-cancelar-edicion"));
      }}>Cancelar edición</Button>}
      {!soloGuardar && registro?.hayDescartables && (
        <Button
          variant="outline" size="icon" className="h-8 w-8 shrink-0"
          disabled={registro.pendiente}
          onClick={() => { if (confirm("¿Descartar los formularios sin guardar (documento, costo, factura, gasto, incidencia, ítem o pago escaneado)? Los cambios de las fichas no se tocan.")) registro.descartar(); }}
          title="Descartar formularios sin guardar"
          aria-label="Descartar formularios sin guardar"
        >
          <Undo2 className="h-4 w-4" />
        </Button>
      )}
      {!soloGuardar && <Button variant="outline" size="icon" className="h-8 w-8 shrink-0" onClick={refrescar} disabled={refrescando} title="Refrescar datos del Expediente">
        <RefreshCw className={"h-4 w-4" + (refrescando ? " animate-spin" : "")} />
      </Button>}
    </div>
  );
}

function refrescarExpediente(qc: ReturnType<typeof useQueryClient>, id: string) {
  qc.invalidateQueries({ queryKey: ["expediente", id] });
  qc.invalidateQueries({ queryKey: ["expedientes"] });
  qc.invalidateQueries({ queryKey: ["expedientes-hist"] });
  qc.invalidateQueries({ queryKey: ["mercancia-items", id] });
  qc.invalidateQueries({ queryKey: ["documentos", id] });
  qc.invalidateQueries({ queryKey: ["incidencias", id] });
  qc.invalidateQueries({ queryKey: ["costos", id] });
  qc.invalidateQueries({ queryKey: ["costos_producto", id] });
  qc.invalidateQueries({ queryKey: ["costos-producto-liq", id] });
  qc.invalidateQueries({ queryKey: ["facturas", id] });
  qc.invalidateQueries({ queryKey: ["gastos", id] });
  qc.invalidateQueries({ queryKey: ["rentabilidad", id] });
  toast.success("Actualizado");
}

// Expediente en blanco usado cuando la pantalla funciona en modo creación (id === "nuevo").
const EXPEDIENTE_VACIO: any = {
  id: "nuevo",
  numero: "",
  estado: "digitar",
  cliente_id: null,
  clientes: null,
  solicitudes: null,
  bl_awb: "",
  tipo_operacion: "Importación",
  sla_dias: 5,
};

function pickOcr<K extends keyof OcrExtraction>(
  a: OcrExtraction | null,
  b: OcrExtraction | null,
  k: K,
): OcrExtraction[K] | null {
  const va = a ? a[k] : null;
  if (va !== null && va !== undefined && (va as any) !== "") return va;
  const vb = b ? b[k] : null;
  if (vb !== null && vb !== undefined && (vb as any) !== "") return vb;
  return null;
}

function combinarOcr(bl: OcrExtraction | null, fac: OcrExtraction | null): OcrExtraction {
  const fromBl = <K extends keyof OcrExtraction>(k: K) => pickOcr(bl, fac, k);
  const fromFac = <K extends keyof OcrExtraction>(k: K) => pickOcr(fac, bl, k);
  const fuenteCarga = bl?.tipo_carga ? bl : fac;
  return {
    bl: fromBl("bl"),
    medio_transporte: fromBl("medio_transporte"),
    puerto_salida: fromBl("puerto_salida"),
    puerto_arribo: fromBl("puerto_arribo"),
    naviera: fromBl("naviera"),
    buque: fromBl("buque"),
    peso_bruto_kg: fromBl("peso_bruto_kg"),
    peso_neto_kg: fromBl("peso_neto_kg"),
    contenedores: fromBl("contenedores"),
    fecha_cargado: fromBl("fecha_cargado"),
    eta: fromBl("eta"),
    pais_procedencia: fromBl("pais_procedencia"),
    cliente: fromFac("cliente"),
    suplidor: fromFac("suplidor"),
    numero_documento: fromFac("numero_documento"),
    productos: fromFac("productos"),
    pais_origen: fromFac("pais_origen"),
    incoterm: fromFac("incoterm"),
    factura_comercial: fromFac("factura_comercial"),
    descripcion_mercancia: fromFac("descripcion_mercancia"),
    fob_total: fromFac("fob_total"),
    seguro: fromFac("seguro"),
    flete: fromFac("flete"),
    otros_gastos: sumarOtrosDocumentos(bl?.otros_gastos, fac?.otros_gastos),
    notify_party: fromBl("notify_party"),
    agente_entrega: fromBl("agente_entrega"),
    tipo_carga: fuenteCarga?.tipo_carga ?? null,
    tipo_carga_confianza: fuenteCarga?.tipo_carga_confianza ?? null,
    tipo_carga_evidencia: fuenteCarga?.tipo_carga_evidencia ?? null,
  };
}

async function resolverContraCatalogo(
  tabla: "dga_paises" | "dga_puertos",
  campoNombre: "pais" | "puerto",
  valorTexto: string | null,
): Promise<{ nombre: string | null; codigo: string | null }> {
  if (!valorTexto) return { nombre: null, codigo: null };
  if (tabla === "dga_paises") {
    const { data, error } = await supabase.from("dga_paises").select("codigo, pais");
    if (error) return { nombre: valorTexto, codigo: null };
    return resolverPaisDocumento(valorTexto, data ?? []);
  }
  const { data } = await (supabase.from(tabla) as any)
    .select(`codigo, ${campoNombre}`)
    .ilike(campoNombre, `%${valorTexto}%`)
    .limit(1)
    .maybeSingle();
  return data ? { nombre: data[campoNombre], codigo: data.codigo } : { nombre: valorTexto, codigo: null };
}

export type OcrAplicado = {
  seq: number;
  campos: Record<string, any>;
  contenedores: OcrExtraction["contenedores"];
  cliente: string | null;
  /** Líneas desde XML o factura escaneada; solo XML reemplaza todos los campos. */
  productos?: any[];
  clienteId?: string | null;
  /** Solicitud de correo: adjuntos con el nombre leído por documento, para «Confirmar cliente». */
  adjuntosCliente?: unknown;
  desdeXml?: boolean;
  tipoCargaConfianza?: "alta" | "media" | null;
  /** Factura adicional: suma filas de mercancía y solo completa campos vacíos. */
  agregar?: boolean;
};

function ActualizarDatosItem({ expedienteId }: { expedienteId: string }) {
  const qc = useQueryClient();
  const [refrescando, setRefrescando] = useState(false);
  return <DropdownMenuItem disabled={refrescando} onSelect={() => {
    setRefrescando(true);
    void (async () => {
      try { await refrescarExpediente(qc, expedienteId); await qc.invalidateQueries(); }
      finally { setRefrescando(false); }
    })();
  }}><RefreshCw className="h-4 w-4" />{refrescando ? "Actualizando…" : "Actualizar datos"}</DropdownMenuItem>;
}

function DescripcionDetalle({ texto, panelDos, expandida, onAlternar }: { texto: string; panelDos: boolean; expandida: boolean; onAlternar: () => void }) {
  const textoRef = useRef<HTMLSpanElement>(null);
  const contenedorRef = useRef<HTMLDivElement>(null);
  const [cortada, setCortada] = useState(false);
  useLayoutEffect(() => {
    const contenedor = contenedorRef.current;
    const span = textoRef.current;
    if (!contenedor || !span || !panelDos || expandida) return;
    const medir = () => {
      const rango = document.createRange();
      rango.selectNodeContents(span);
      setCortada(texto.includes("\n") || rango.getBoundingClientRect().width > contenedor.getBoundingClientRect().width);
    };
    medir();
    const observer = new ResizeObserver(medir);
    observer.observe(contenedor);
    void document.fonts.ready.then(medir);
    return () => observer.disconnect();
  }, [texto, panelDos, expandida]);
  return <div className={cn("grid min-w-0 grid-cols-[auto_minmax(0,1fr)] gap-1.5", panelDos && !expandida ? "h-6 items-center" : "mt-1 items-start")}>
    <Label className="mb-0 whitespace-nowrap text-xs leading-5 text-muted-foreground md:text-sm">Descripción:</Label>
    <div ref={contenedorRef} className={cn("flex min-w-0 gap-2", panelDos && !expandida ? "items-center" : "items-start")}>
      <span ref={textoRef} className={cn(panelDos ? (expandida ? "whitespace-pre-wrap" : "truncate") : "line-clamp-3", "min-w-0 break-words text-xs font-medium leading-5 md:text-sm")} title={texto || "—"}>{texto || "—"}</span>
      {panelDos && (cortada || expandida) && <Button type="button" variant="link" className="h-auto shrink-0 p-0 text-xs font-medium text-primary underline underline-offset-2" onClick={onAlternar} aria-expanded={expandida}>{expandida ? "ver menos" : "ver más"}</Button>}
    </div>
  </div>;
}

function useSolicitudOriginalPreference(activa: boolean, usuarioId: string | undefined, general = false) {
  const claveCuenta = general ? "expediente-informacion-general-v1" : CLAVE_CUENTA_SOLICITUD_ORIGINAL;
  const claveLocal = (uid: string) => general ? `adecomex:expediente-informacion-general:${uid}` : claveLocalSolicitudOriginal(uid);
  const normalizar = (valor: unknown) => normalizarPreferenciaSolicitudOriginal(valor, general);
  const [preferencia, setPreferencia] = useState<PreferenciaSolicitudOriginal>({ abierto: general });
  const revision = useRef(0);

  useEffect(() => {
    revision.current += 1;
    const propia = revision.current;
    if (!activa || !usuarioId) {
      setPreferencia({ abierto: general });
      return;
    }
    let local: PreferenciaSolicitudOriginal = { abierto: general };
    try {
      const guardada = localStorage.getItem(claveLocal(usuarioId));
      if (guardada) local = normalizar(JSON.parse(guardada));
    } catch { /* La preferencia plegada es el respaldo seguro. */ }
    setPreferencia(local);
    void leerPreferenciaCuenta(supabase, usuarioId, claveCuenta).then(remota => {
      if (revision.current !== propia) return;
      const eleccion = elegirPreferenciaSincronizada(local, remota, normalizar);
      setPreferencia(eleccion.valor);
      try { localStorage.setItem(claveLocal(usuarioId), JSON.stringify(eleccion.valor)); } catch { /* Cuenta principal. */ }
    }).catch(() => { /* La copia local sigue disponible sin conexión. */ });
  }, [activa, usuarioId, general]);

  const alternar = useCallback(() => {
    if (!activa || !usuarioId) return;
    revision.current += 1;
    const siguiente: PreferenciaSolicitudOriginal = { abierto: !preferencia.abierto, actualizadoEn: new Date().toISOString() };
    setPreferencia(siguiente);
    try { localStorage.setItem(claveLocal(usuarioId), JSON.stringify(siguiente)); } catch { /* Cuenta principal. */ }
    void guardarPreferenciaCuenta(supabase, usuarioId, claveCuenta, siguiente).catch(() => {
      toast.info("La apertura se recordará en este navegador; no se pudo sincronizar con tu cuenta");
    });
  }, [activa, preferencia.abierto, usuarioId, general]);

  return { abierto: preferencia.abierto, alternar };
}

function DetalleExpediente() {
  const marco = useMarcoComun();
  const { id } = Route.useParams();
  const { nuevo, tipo: tipoParam } = Route.useSearch();
  const isNuevo = id === "nuevo";
  const { user: usuarioBarra } = useCurrentUser();
  const presentacion = usePresentacionVistas();
  const [accionEtapaHost, setAccionEtapaHost] = useState<HTMLDivElement | null>(null);
  const [solicitudReabrir, setSolicitudReabrir] = useState(0);
  const [solicitudCompletar, setSolicitudCompletar] = useState(0);
  const [solicitudRegresar, setSolicitudRegresar] = useState(0);
  const [listoCierre, setListoCierre] = useState(false);
  const [dosFilas, setDosFilas] = useState(false);
  const barraPrevia = presentacion.barra;
  const panelDos = barraPrevia && !isNuevo && presentacion.panel;
  const solicitudOriginal = useSolicitudOriginalPreference(!isNuevo, usuarioBarra?.id);
  const informacionGeneral = useSolicitudOriginalPreference(panelDos, usuarioBarra?.id, true);
  const [descripcionExpandida, setDescripcionExpandida] = useState(false);
  useEffect(() => setDescripcionExpandida(false), [id]);
  const [nivelDatos, setNivelDatos] = useState(0);
  const [anchoDatos, setAnchoDatos] = useState(0);
  const lineaDatosRef = useRef<HTMLDivElement | null>(null);
  const observarLineaDatos = useCallback((el: HTMLDivElement | null) => {
    lineaDatosRef.current = el;
    if (!el) return;
    const ro = new ResizeObserver(() => { setAnchoDatos(el.clientWidth); setNivelDatos(0); });
    ro.observe(el);
  }, []);
  useLayoutEffect(() => {
    const el = lineaDatosRef.current;
    if (!el || nivelDatos >= 2) return;
    const hijos = Array.from(el.children) as HTMLElement[];
    hijos.forEach(h => { h.style.flexShrink = "0"; h.style.maxWidth = "none"; });
    const necesario = el.scrollWidth;
    hijos.forEach(h => { h.style.flexShrink = ""; h.style.maxWidth = ""; });
    if (necesario > el.clientWidth + 1) setNivelDatos(n => n + 1);
  }, [nivelDatos, anchoDatos]);
  const [nivelEstado, setNivelEstado] = useState(0);
  const [anchoEstado, setAnchoEstado] = useState(0);
  const filaEstadoRef = useRef<HTMLDivElement | null>(null);
  const observarFilaEstado = useCallback((el: HTMLDivElement | null) => {
    filaEstadoRef.current = el;
    if (!el) return;
    const ro = new ResizeObserver(() => { setAnchoEstado(el.clientWidth); setNivelEstado(0); });
    ro.observe(el);
  }, []);
  useLayoutEffect(() => {
    const el = filaEstadoRef.current;
    if (!el || nivelEstado >= 3) return;
    if (el.scrollWidth > el.clientWidth + 1) setNivelEstado(n => n + 1);
  }, [nivelEstado, anchoEstado]);
  const [tabsOcultas, setTabsOcultas] = useState<string[]>([]);
  const anchosTabs = useRef<Record<string, number>>({});
  const tabsListRef = useRef<HTMLDivElement | null>(null);
  const [anchoTabs, setAnchoTabs] = useState(0);
  const observarTabs = useCallback((el: HTMLDivElement | null) => {
    tabsListRef.current = el;
    if (!el) return;
    new ResizeObserver(() => setAnchoTabs(el.clientWidth)).observe(el);
  }, []);
  const [avisosAbiertos, setAvisosAbiertos] = useState(false);
  const [resumenAvisosAbierto, setResumenAvisosAbierto] = useState(false);
  const navExp = useNavigate();
  const qc = useQueryClient();
  const [tabOrder, setTabOrder] = useState<string[]>(DEFAULT_TAB_ORDER);
  const [tabActiva, setTabActiva] = useState("info");
  const [fichasVisitadas, setFichasVisitadas] = useState<string[]>(["info"]);
  const activarFicha = (value: string) => { setTabActiva(value); setFichasVisitadas((prev) => prev.includes(value) ? prev : [...prev, value]); };
  useLayoutEffect(() => {
    const el = tabsListRef.current;
    if (!panelDos || !el) { setTabsOcultas(prev => prev.length ? [] : prev); return; }
    el.querySelectorAll<HTMLElement>("[data-tab-key]").forEach(t => { if (t.offsetWidth) anchosTabs.current[t.dataset["tabKey"] ?? ""] = t.offsetWidth + 4; });
    const disponible = el.clientWidth;
    const visibles = tabOrder.filter(k => TAB_LABELS[k]);
    const total = visibles.reduce((a, k) => a + (anchosTabs.current[k] ?? 90), 0);
    if (total <= disponible) { setTabsOcultas(prev => prev.length ? [] : prev); return; }
    const limite = disponible - 130;
    let usado = 0; const ocultas: string[] = [];
    for (const k of visibles) { usado += anchosTabs.current[k] ?? 90; if (usado > limite) ocultas.push(k); }
    setTabsOcultas(prev => prev.join() === ocultas.join() ? prev : ocultas);
  }, [panelDos, anchoTabs, tabOrder]);
  const [cargaDesdePaquete, setCargaDesdePaquete] = useState<{ tipo: string; seq: number } | null>(null);
  useEffect(() => {
    const recibir = (event: Event) => {
      const detail = (event as CustomEvent<{ expedienteId: string; tipo: string }>).detail;
      if (detail?.expedienteId !== id || !detail.tipo) return;
      activarFicha("docs");
      setCargaDesdePaquete({ tipo: detail.tipo, seq: Date.now() });
    };
    window.addEventListener("paquete-cargar-documento", recibir);
    return () => window.removeEventListener("paquete-cargar-documento", recibir);
  }, [id]);
  // Enlaces del Panel (p. ej. documentos nuevos por correo) abren directamente una ficha.
  const { ficha: fichaParam } = Route.useSearch();
  useEffect(() => { if (fichaParam && fichaParam in TAB_LABELS) activarFicha(fichaParam); }, [fichaParam]);
  useEffect(() => { programarPrecargaVisorPdf(); }, []);
  const [nuevoAccionesHost, setNuevoAccionesHost] = useState<HTMLDivElement | null>(null);
  const [inspeccionHost, setInspeccionHost] = useState<HTMLDivElement | null>(null);
  const [solicitudEndoso, setSolicitudEndoso] = useState(0);
  const [corregirClienteAbierto, setCorregirClienteAbierto] = useState(false);
  const [vincularOrdenExistenteAbierto, setVincularOrdenExistenteAbierto] = useState(false);
  const [despachoDialog, setDespachoDialog] = useState<{ faltantes: string[]; puedeForzar: boolean; titulo?: string } | null>(null);
  const [justificacionDespacho, setJustificacionDespacho] = useState("");
  const resolverDespacho = useRef<((motivo: string | null) => void) | null>(null);
  const cerrarDespachoDialog = (motivo: string | null) => {
    const resolver = resolverDespacho.current;
    resolverDespacho.current = null;
    setDespachoDialog(null);
    setJustificacionDespacho("");
    resolver?.(motivo);
  };
  useEffect(() => () => { resolverDespacho.current?.(null); }, []);
  const abrirEndoso = () => {
    setTabActiva("info");
    setSolicitudEndoso((v) => v + 1);
  };
  const imprimirFichaGenerales = () => {
    setTabActiva("info");
    const limpiar = () => {
      document.documentElement.classList.remove("print-ficha-generales");
      window.dispatchEvent(new CustomEvent("ficha-print-mode", { detail: false }));
    };
    window.addEventListener("afterprint", limpiar, { once: true });
    setTimeout(() => {
      window.dispatchEvent(new CustomEvent("ficha-print-mode", { detail: true }));
      setTimeout(() => {
        document.documentElement.classList.add("print-ficha-generales");
        window.print();
        setTimeout(limpiar, 500);
      }, 250);
    }, 150);
  };
  const dragTab = useRef<string | null>(null);
  const [modoEdicion, setModoEdicion] = useState(!!nuevo || isNuevo);
  const { data: roles } = useMyRoles();
  const { data: plazosReg } = usePlazosRegimen();
  const canEditExpediente = (roles ?? []).some((r) =>
    ["admin", "finanzas", "operaciones", "agente_aduanal", "contabilidad"].includes(r),
  );

  // OCR (solo modo creación): BL y Factura se combinan y se aplican al formulario.
  const blRes = useRef<OcrExtraction | null>(null);
  const facRes = useRef<OcrExtraction | null>(null);
  const ocrSeq = useRef(0);
  const [ocrAplicado, setOcrAplicado] = useState<OcrAplicado | null>(null);
  const [productosCargados, setProductosCargados] = useState(0);
  const [facturaPendiente, setFacturaPendiente] = useState<OcrExtraction | null>(null);
  const [adjuntosDelCorreo, setAdjuntosDelCorreo] = useState<AdjuntoGuardadoCorreo[]>([]);
  const [avisosDelCorreo, setAvisosDelCorreo] = useState<string[]>([]);
  const extraerFacturaCorreo = useServerFn(extractSolicitudFromDocument);
  const clasificarFacturaCorreo = useServerFn(classifyArancelLote);

  // Borrador recibido por correo: prellena el formulario de creación (se confirma al crear).
  const { correo: correoParam } = Route.useSearch();
  const { data: solicitudesVinculadas = [] } = useQuery({
    queryKey: ["solicitudes-de-expediente", id],
    enabled: !isNuevo,
    queryFn: async () => (await supabase.from("solicitudes_correo").select("id").eq("expediente_id", id)).data?.map((x) => x.id) ?? [],
  });
  const combinados = useDocumentosCombinados(isNuevo ? { solicitudIds: correoParam ? [correoParam] : [] } : { expedienteId: id, solicitudIds: solicitudesVinculadas });
  useEffect(() => {
    if (!isNuevo || !correoParam) return;
    let vivo = true;
    (async () => {
      const { data: s, error } = await supabase.from("solicitudes_correo").select("*").eq("id", correoParam).maybeSingle();
      if (error) { toast.error("No se pudo cargar la solicitud de correo: " + error.message); return; }
      if (!vivo || !s || s.estado !== "pendiente") return;
      const adjuntos = (Array.isArray(s.adjuntos) ? s.adjuntos : []) as AdjuntoGuardadoCorreo[];
      setAdjuntosDelCorreo(deduplicarAdjuntosCorreo(adjuntos));
      setAvisosDelCorreo(Array.isArray(s.advertencias) ? s.advertencias as string[] : []);
      const doc = datosDocumentalesCorreo(adjuntos);
      const [paisOrigenCorreo, paisProcedenciaCorreo] = await Promise.all([
        resolverContraCatalogo("dga_paises", "pais", typeof doc.pais_origen === "string" ? doc.pais_origen : null),
        resolverContraCatalogo("dga_paises", "pais", typeof doc.pais_procedencia === "string" ? doc.pais_procedencia : null),
      ]);
      let productosCorreo: OcrExtraction["productos_factura"];
      try {
        productosCorreo = await prepararFacturasCorreo(adjuntos, async (adjunto) => {
          const { data: archivo, error: errorArchivo } = await supabase.storage.from("documentos").download(adjunto.storage_path);
          if (errorArchivo || !archivo) throw new Error(`No se pudo abrir ${adjunto.nombre}`);
          const bytes = new Uint8Array(await archivo.arrayBuffer());
          let binary = "";
          for (const byte of bytes) binary += String.fromCharCode(byte);
          return { filename: adjunto.nombre, mime: archivo.type || "application/pdf", base64: btoa(binary) };
        }, {
          extraer: (data) => extraerFacturaCorreo({ data }),
          clasificar: (descripciones) => clasificarFacturaCorreo({ data: { descripciones } }),
          buscarTasas: (codigo, manual) => buscarSugerenciasProducto(qc, codigo, manual),
        });
      } catch (error) {
        if (vivo) toast.error(error instanceof Error ? error.message : "No se pudo leer la factura del correo");
      }
      if (!vivo) return;
      const desc = [s.cantidad, s.producto].filter(Boolean).join(" ").toUpperCase();
      ocrSeq.current += 1;
      setOcrAplicado({
        seq: ocrSeq.current,
        cliente: s.cliente_nombre ?? null,
        clienteId: s.cliente_id ?? null,
        adjuntosCliente: adjuntos,
        productos: productosCorreo,
        contenedores: Array.isArray(doc.contenedores) ? doc.contenedores as OcrExtraction["contenedores"] : null,
        tipoCargaConfianza: doc.tipo_carga_confianza === "media" ? "media" : doc.tipo_carga_confianza === "alta" ? "alta" : null,
        campos: {
          ...Object.fromEntries(["tipo_carga", "suplidor", "medio_transporte", "naviera", "puerto_arribo", "puerto_salida", "pais_origen", "pais_procedencia", "incoterm", "fecha_cargado", "flete", "seguro"].map((k) => [k, doc[k] ?? null])),
          pais_origen: paisOrigenCorreo.nombre,
          pais_origen_codigo: paisOrigenCorreo.codigo,
          pais_procedencia: paisProcedenciaCorreo.nombre,
          pais_procedencia_codigo: paisProcedenciaCorreo.codigo,
          ...(doc.otros_gastos != null ? { otros: doc.otros_gastos } : {}),
          ...(doc.peso_neto_kg != null ? { peso_neto: doc.peso_neto_kg } : {}),
          bl_awb: s.bl_awb,
          fecha_compromiso: s.eta,
          descripcion_mercancia: desc || null,
          descripcion_carga: desc || null,
          contacto_solicitud: s.remitente_correo ?? s.remitente,
          ...(s.peso_bruto_kg != null ? { peso_bruto: s.peso_bruto_kg } : {}),
          ...(s.factura_comercial ? { factura_comercial: s.factura_comercial } : {}),
        },
      });
    })();
    return () => { vivo = false; };
  }, [isNuevo, correoParam]);

  const aplicarFacturaAdicional = (res: OcrExtraction) => {
    ocrSeq.current += 1;
    setOcrAplicado({
      seq: ocrSeq.current,
      agregar: true,
      cliente: null,
      contenedores: res.contenedores ?? null,
      productos: res.productos_factura ?? [],
      campos: {
        factura_comercial: res.factura_comercial ?? res.numero_documento,
        total_fob: res.fob_total,
        seguro: res.seguro,
        flete: res.flete,
        otros: res.otros_gastos,
        suplidor: res.suplidor,
        incoterm: res.incoterm,
      },
    });
  };

  const aplicarCombinado = async (productosFactura?: OcrExtraction["productos_factura"]) => {
    const res = combinarOcr(blRes.current, facRes.current);
    const [pOrigen, pProced, ptSalida, ptArribo] = await Promise.all([
      resolverContraCatalogo("dga_paises", "pais", res.pais_origen),
      resolverContraCatalogo("dga_paises", "pais", res.pais_procedencia),
      resolverContraCatalogo("dga_puertos", "puerto", res.puerto_salida),
      resolverContraCatalogo("dga_puertos", "puerto", res.puerto_arribo),
    ]);
    const obs = [
      res.suplidor && `Suplidor: ${res.suplidor}`,
      res.numero_documento && `Nº Documento: ${res.numero_documento}`,
      res.productos && `Productos: ${res.productos}`,
    ].filter(Boolean).join("\n");

    ocrSeq.current += 1;
    setOcrAplicado({
      seq: ocrSeq.current,
      cliente: res.cliente ?? null,
      contenedores: res.contenedores ?? null,
      productos: productosFactura,
      campos: {
        bl_awb: res.bl,
        factura_comercial: res.factura_comercial ?? res.numero_documento,
        suplidor: res.suplidor,
        naviera: res.naviera,
        puerto_arribo: ptArribo.nombre,
        puerto_arribo_codigo: ptArribo.codigo,
        puerto_salida: ptSalida.nombre,
        puerto_salida_codigo: ptSalida.codigo,
        fecha_cargado: res.fecha_cargado,
        medio_transporte: res.medio_transporte
          ? (res.medio_transporte === "aereo" ? "Aéreo" : "Marítimo")
          : null,
        pais_origen: pOrigen.nombre,
        pais_origen_codigo: pOrigen.codigo,
        pais_procedencia: pProced.nombre,
        pais_procedencia_codigo: pProced.codigo,
        incoterm: res.incoterm,
        total_fob: res.fob_total,
        seguro: res.seguro,
        flete: res.flete,
        otros: res.otros_gastos,
        peso_bruto: res.peso_bruto_kg,
        peso_neto: res.peso_neto_kg,
        descripcion_mercancia: res.descripcion_mercancia || obs,
        observaciones: obs,
        tipo_carga: res.tipo_carga,
      },
      tipoCargaConfianza: res.tipo_carga_confianza ?? null,
    });
  };

  // Aviso en tiempo real cuando otro usuario actualiza este expediente.
  useEffect(() => {
    if (isNuevo) return;
    const channel = supabase
      .channel(`expediente-${id}`)
      .on(
        "postgres_changes",
        { event: "UPDATE", schema: "public", table: "expedientes", filter: `id=eq.${id}` },
        async (payload: any) => {
          // Solo avisar si el cambio lo hizo OTRA persona (el trigger fija updated_by).
          const autor = payload?.new?.updated_by as string | null | undefined;
          if (!autor) return;
          const { data: s } = await supabase.auth.getSession();
          if (autor === s.session?.user?.id) return;
          toast.info("Este expediente fue actualizado por otro usuario.", {
            action: { label: "Recargar", onClick: () => refrescarExpediente(qc, id) },
            duration: 15000,
          });
        },
      )
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [id, qc, isNuevo]);


  const normalizeOrder = (saved: string[]) => {
    const valid = saved.filter((k) => DEFAULT_TAB_ORDER.includes(k));
    return [...valid, ...DEFAULT_TAB_ORDER.filter((k) => !valid.includes(k))];
  };

  // Carga el orden guardado: primero el del navegador (instantáneo), luego el del usuario en la nube
  useEffect(() => {
    try {
      const raw = localStorage.getItem(TAB_ORDER_KEY);
      if (raw) setTabOrder(normalizeOrder(JSON.parse(raw) as string[]));
    } catch { /* noop */ }

    let cancelled = false;
    (async () => {
      const { data: auth } = await supabase.auth.getUser();
      const uid = auth.user?.id;
      if (!uid) return;
      const { data } = await supabase
        .from("preferencias_usuario")
        .select("valor")
        .eq("user_id", uid)
        .eq("clave", TAB_ORDER_KEY)
        .maybeSingle();
      const valor = data?.valor;
      if (!cancelled && Array.isArray(valor)) setTabOrder(normalizeOrder(valor as string[]));
    })();
    return () => { cancelled = true; };
  }, []);

  const persistTabOrder = async (next: string[]) => {
    try { localStorage.setItem(TAB_ORDER_KEY, JSON.stringify(next)); } catch { /* noop */ }
    const { data: auth } = await supabase.auth.getUser();
    const uid = auth.user?.id;
    if (!uid) return;
    const { error } = await supabase
      .from("preferencias_usuario")
      .upsert({ user_id: uid, clave: TAB_ORDER_KEY, valor: next }, { onConflict: "user_id,clave" });
    if (error) {
      console.error("No se pudo guardar el orden de pestañas:", error);
      toast.error("No se pudo guardar el orden de las pestañas");
    }
  };



  const { data: exp } = useQuery({
    queryKey: ["expediente", id],
    enabled: !isNuevo,
    queryFn: async () => (await supabase.from("expedientes").select("*, clientes(*), solicitudes(numero)").eq("id", id).maybeSingle()).data,
  });

  const { data: hitosHeader } = useQuery({
    queryKey: ["expediente-hitos-header", id],
    enabled: !isNuevo,
    queryFn: async () => {
      const { data } = await supabase.from("expediente_hitos")
        .select("estado, catalogo_hitos!inner(activo, nombre)")
        .eq("expediente_id", id)
        .eq("catalogo_hitos.activo", true);
      return data ?? [];
    },
  });

  const { data: permisosHeader } = useQuery({
    queryKey: ["permisos-por-expediente", id],
    enabled: !isNuevo,
    queryFn: async () => {
      const { data, error } = await supabase.from("permisos").select("*").eq("expediente_id", id).is("eliminado_en", null).order("created_at", { ascending: false });
      if (error) throw error;
      return data ?? [];
    },
  });

  const { data: documentosHeader } = useQuery({
    queryKey: ["documentos", id],
    enabled: !isNuevo,
    queryFn: async () => {
      const { data, error } = await supabase.from("documentos").select("*").eq("expediente_id", id).order("created_at", { ascending: false });
      if (error) throw error;
      return data ?? [];
    },
  });

  const { data: avanceHeader } = useQuery({
    queryKey: ["expediente-avance-header", id],
    enabled: !isNuevo,
    queryFn: async () => {
      const [{ count }, hitoRes] = await Promise.all([
        supabase.from("gastos").select("id", { count: "exact", head: true }).eq("expediente_id", id).is("deleted_at", null),
        supabase.from("expediente_hitos").select("estado").eq("expediente_id", id).eq("hito_codigo", "factura_venta_enviada"),
      ]);
      return { tieneGastos: (count ?? 0) > 0, facturaVentaEnviada: (hitoRes.data ?? []).some((h: any) => h.estado === "completado" || h.estado === "no_aplica") };
    },
  });

  const { data: confirmacionCorreo } = useQuery({
    queryKey: ["confirmacion-correo", id],
    enabled: !isNuevo,
    queryFn: async () => {
      const { data } = await supabase.from("confirmaciones_correo").select("id, estado, enviado_en, created_at, para, cc, asunto, cuerpo").eq("expediente_id", id).order("created_at", { ascending: false }).limit(1);
      return data?.[0] ?? null;
    },
  });

  // Solicitud por correo que originó el Expediente (si existe): de ahí salen el hilo y los destinatarios.
  const { data: correoOrigenExp } = useQuery({
    queryKey: ["solicitud-correo-origen", id],
    enabled: !isNuevo,
    queryFn: async () => {
      const { data } = await supabase.from("solicitudes_correo").select("id, id_hilo, remitente, remitente_correo, asunto, destinatarios, cc").eq("expediente_id", id).order("created_at", { ascending: false }).limit(1);
      return (data?.[0] ?? null) as any;
    },
  });

  const enviarConfirmacion = useMutation({
    mutationFn: async () => {
      const datosCorreo = {
        numero: exp?.numero ?? "", cliente: (exp as any)?.clientes?.nombre ?? null,
        eta: exp?.fecha_compromiso, descripcion: exp?.descripcion_mercancia,
        remitente: correoOrigenExp?.remitente_correo ?? correoOrigenExp?.remitente ?? (exp as any)?.clientes?.email ?? null,
        asunto: correoOrigenExp?.asunto ?? `Solicitud de servicio ${exp?.numero ?? ""}`,
        destinatarios: correoOrigenExp?.destinatarios, cc: correoOrigenExp?.cc,
      };
      const faltantes = faltantesConfirmacion(datosCorreo);
      if (correoOrigenExp?.id_hilo) {
        const contenido = confirmacionPendienteSolicitud(datosCorreo);
        const { error } = await supabase.from("confirmaciones_correo").insert({
          solicitud_correo_id: correoOrigenExp.id, expediente_id: id, id_hilo: correoOrigenExp.id_hilo,
          para: contenido.para, cc: contenido.cc || null, asunto: contenido.asunto, cuerpo: contenido.cuerpo, estado: "borrador",
        });
        if (error) throw error;
        return { encolada: true as const, faltantes };
      }
      return { encolada: false as const, url: correoConfirmacionSolicitud(datosCorreo), faltantes };
    },
    onSuccess: (r) => {
      if (r.faltantes.length) toast.warning(`La confirmación quedó con datos por completar: ${r.faltantes.join(", ")}`);
      if (r.encolada) {
        qc.invalidateQueries({ queryKey: ["confirmacion-correo", id] });
        toast.success("Borrador de confirmación listo para revisar — no se enviará hasta que presiones «Enviar ahora»");
      } else {
        const w = window.open(r.url, "_blank");
        if (!w) toast.info("Correo de confirmación listo para revisar y enviar", { duration: 15000, action: { label: "Abrir correo", onClick: () => window.open(r.url, "_blank") } });
      }
    },
    onError: (e: any) => toast.error(e.message),
  });

  const [borradorConf, setBorradorConf] = useState<{ para: string; cc: string; asunto: string; cuerpo: string } | null>(null);
  useEffect(() => {
    const c: any = confirmacionCorreo;
    setBorradorConf(c?.estado === "borrador" ? { para: c.para ?? "", cc: c.cc ?? "", asunto: c.asunto ?? "", cuerpo: c.cuerpo ?? "" } : null);
  }, [confirmacionCorreo]);
  const aprobarConfirmacion = useMutation({
    mutationFn: async () => {
      const c: any = confirmacionCorreo; if (!c || !borradorConf) throw new Error("No hay borrador para enviar");
      const { error } = await supabase.rpc("aprobar_confirmacion_correo", { p_id: c.id, p_para: borradorConf.para, p_cc: borradorConf.cc, p_asunto: borradorConf.asunto, p_cuerpo: borradorConf.cuerpo });
      if (error) throw error;
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["confirmacion-correo", id] }); toast.success("Confirmación pendiente de envío — se responderá en el hilo original del cliente"); },
    onError: (e: any) => toast.error(e.message),
  });
  const descartarConfirmacion = useMutation({
    mutationFn: async () => {
      const c: any = confirmacionCorreo; if (!c) return;
      const { data, error } = await supabase.from("confirmaciones_correo").update({ estado: "descartada" }).eq("id", c.id).eq("estado", "borrador").select("id");
      if (error) throw error; if (!data?.length) throw new Error("El borrador ya no está disponible");
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["confirmacion-correo", id] }); toast.success("Confirmación descartada — no se envió nada"); },
    onError: (e: any) => toast.error(e.message),
  });

  const etapa = calcularEtapa({ hitos: hitosHeader ?? [], documentos: documentosHeader ?? [], permisos: permisosHeader ?? [], checklist: CHECKLIST_DOCUMENTOS_BASE });
  const faltantesRequisitos = faltantesEtapa({ hitos: (hitosHeader ?? []).map((h: any) => ({ estado: h.estado, nombre: h.catalogo_hitos?.nombre })), documentos: documentosHeader ?? [], permisos: permisosHeader ?? [], checklist: CHECKLIST_DOCUMENTOS_BASE });
  const datosAlertas = useDatosAlertasExpediente(id, exp?.cliente_id ?? null, exp?.factura_ecf_id ?? null, !isNuevo && !!exp);
  const permisosNumeros = (permisosHeader ?? []).map((p: any) => p.numero).filter(Boolean).join(", ");


  const puedeForzarRegreso = (roles ?? []).some((r) => ["admin", "operaciones"].includes(r));
  const esAdminDespacho = (roles ?? []).includes("admin");
  const suspEstado = useEstadoSuspensivo((exp as any)?.regimen_aduanero, (exp as any)?.impuestos_override_manual);

  const updateEstado = useMutation({
    mutationFn: async (estado: string) => {
      const actual = (exp as any)?.estado as string;
      if (estadoIndex(estado) < estadoIndex(actual)) {
        throw new Error(
          puedeForzarRegreso
            ? "Para regresar a un estado anterior usa el botón \"Cambiar estado\"."
            : "No se puede regresar el expediente a un estado anterior.",
        );
      }
      const [{ count: gastos }, docsRes, hitoRes, permsRes] = await Promise.all([
        supabase.from("gastos").select("id", { count: "exact", head: true }).eq("expediente_id", id).is("deleted_at", null),
        supabase.from("documentos").select("tipo, estado, storage_path").eq("expediente_id", id),
        supabase.from("expediente_hitos").select("estado").eq("expediente_id", id).eq("hito_codigo", "factura_venta_enviada"),
        supabase.from("permisos").select("numero, tipo, estado").eq("expediente_id", id).is("eliminado_en", null).neq("estado", "aprobado"),
      ]);
      const docs = docsRes.data ?? [];
      const ctx = {
        exp,
        tieneGastos: (gastos ?? 0) > 0,
        tieneFactura: !!(exp as any)?.factura_ecf_id,
        documentos: docs,
        facturaVentaEnviada: (hitoRes.data ?? []).some((h: any) => h.estado === "completado" || h.estado === "no_aplica"),
        permisosPendientes: permsRes.data ?? [],
      };
      const msg = validarAvanceEstado(actual, estado, ctx);
      if (msg) throw new Error(msg);
      let forzarDespacho: string | null = null;
      const cruzaDespacho = estadoIndex(actual) < estadoIndex("despachado") && estadoIndex(estado) >= estadoIndex("despachado");
      const faltanFechas = cruzaDespacho ? fechasDespachoFaltantes(exp) : [];
      const faltantes = [...faltanFechas, ...checksForzables(actual, estado, ctx)];
      if (faltantes.length) {
        const bloqueo = "No se puede cambiar el estado:\n- " + faltantes.join("\n- ");
        const soloDespacho = faltantes.length === faltanFechas.length;
        const puedeForzar = esAdminDespacho || (puedeForzarRegreso && faltantes.every((f) => f.startsWith("Falta adjuntar ")));
        const motivo = await new Promise<string | null>((resolve) => {
          resolverDespacho.current = resolve;
          setJustificacionDespacho("");
          setDespachoDialog({ faltantes, puedeForzar, titulo: soloDespacho ? "No se puede despachar" : "No se puede cambiar el estado" });
        });
        if (!puedeForzar) throw new Error(bloqueo);
        if (!motivo || !motivo.trim()) throw new Error(bloqueo);
        forzarDespacho = motivo.trim();
      }
      const { error } = await supabase
        .from("expedientes")
        .update(
          (forzarDespacho
            ? { estado, forzar_regreso_estado: true, motivo_regreso_estado: forzarDespacho }
            : { estado }) as any,
        )
        .eq("id", id);
      if (error) throw error;
      await supabase.from("auditoria").insert({ entidad: "expedientes", entidad_id: id, accion: `cambio_estado:${estado}` });
    },
    onSuccess: () => { toast.success("Estado actualizado"); qc.invalidateQueries({ queryKey: ["expediente", id] }); },
    onError: (e: any) => toast.error(e.message),
  });

  const forzarRegreso = useMutation({
    mutationFn: async ({ estado, motivo }: { estado: string; motivo: string }) => {
      const { error } = await supabase
        .from("expedientes")
        .update({ estado: estado as any, forzar_regreso_estado: true, motivo_regreso_estado: motivo } as any)
        .eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => { toast.success("Estado corregido"); qc.invalidateQueries({ queryKey: ["expediente", id] }); },
    onError: (e: any) => toast.error(e.message),
  });

  const duplicarMut = useMutation({
    mutationFn: () => duplicarExpediente(id),
    onSuccess: (nuevoId) => {
      qc.invalidateQueries({ queryKey: ["expedientes"] });
      toast.success("Expediente duplicado — completa los datos del nuevo embarque (BL, fechas, contenedores).");
      navExp({ to: "/expedientes/$id", params: { id: nuevoId }, search: { nuevo: "1" } as any });
    },
    onError: (e: any) => toast.error(e.message ?? "No se pudo duplicar el expediente"),
  });

  // Consignatario efectivo del encabezado: endosado si hay endoso activo; si no, el cliente original.
  const { data: endosoHeader } = useEndosoActivo(isNuevo ? undefined : id);
  const clienteEfectivoHeader = endosoHeader?.endosado ?? null;
  // Borrador de la pestaña Liquidación, compartido con la pestaña Costos (Resumen de Importación).
  const [liqDraft, setLiqDraft] = useState<Record<string, Record<string, string>>>({});

  const { data: ordenVinculable } = useOrdenVinculableExpediente(isNuevo ? null : exp, roles);

  if (!isNuevo && !exp) return <div className="p-8 text-center text-muted-foreground">Cargando…</div>;

  const expData: any = isNuevo ? EXPEDIENTE_VACIO : exp;
  const clienteHeader = clienteEfectivoHeader ?? expData.clientes;
  const alertasHeader = isNuevo ? [] : alertasExpedienteCompartidas(expData, plazosReg, {
    ...datosAlertas, permisos: permisosHeader, documentos: documentosHeader,
  }).map(alerta => alerta.larga);
  const pendientesAvance = isNuevo || !avanceHeader ? [] : pendientesSiguienteEstado(expData.estado, {
    exp: expData, tieneGastos: avanceHeader.tieneGastos, tieneFactura: !!expData.factura_ecf_id,
    documentos: documentosHeader ?? [], facturaVentaEnviada: avanceHeader.facturaVentaEnviada,
    permisosPendientes: (permisosHeader ?? []).filter((p: any) => p.estado !== "aprobado"),
  }).pendientes;

  const generadoresBarra = () => <div className="[&_button]:w-full [&_button]:justify-start [&_button]:border-0 [&_button]:rounded-sm [&_button]:font-normal [&_button]:h-9 [&_button]:px-2 [&_button]:text-sm [&_button:hover]:bg-accent">
    <GenerarXmlSigaButton expedienteId={id} />
    <GenerarXmlCertificadoOrigenButton expedienteId={id} />
    <PreLiquidacionPdfButton exp={expData} />
    <SolicitudReembolsoPdfButton exp={expData} />
    <GenerarDocumentoButton exp={expData} />
    <CotizacionServiciosExpedienteButton exp={expData} />
    <PortadaExpedienteButton expedienteId={id} />
    <DropdownMenuItem onSelect={imprimirFichaGenerales}><Printer className="h-4 w-4" />Imprimir Ficha General (PDF)</DropdownMenuItem>
    <DropdownMenuSeparator />
    {expData.rectificacion_tecnica ? <>
      <OficioRectificacionButton expedienteId={id} disabled={!canEditExpediente} />
      <PaqueteRectificacionButton expedienteId={id} />
    </> : <>
      {canEditExpediente && <DropdownMenuItem disabled><FileText className="h-4 w-4" /><span>Oficio de Rectificación Técnica<small className="block text-xs">Requiere Rectificación técnica = Sí</small></span></DropdownMenuItem>}
      <DropdownMenuItem disabled><FileOutput className="h-4 w-4" /><span>Paquete de Rectificación Técnica<small className="block text-xs">Requiere Rectificación técnica = Sí</small></span></DropdownMenuItem>
    </>}
    <DropdownMenuSeparator />
    <PaqueteFacturaCliente expedienteId={id} menu acciones="generar" />
  </div>;

  const resolverAviso = (texto: string) => {
    const campo = campoParaAviso(texto);
    activarFicha(campo ? "info" : fichaParaAviso(texto));
    setAvisosAbiertos(false);
    setResumenAvisosAbierto(false);
    if (!campo) return;
    window.setTimeout(() => {
      window.dispatchEvent(new CustomEvent("expediente-resolver-campo", { detail: campo }));
      window.setTimeout(() => {
        const scope = campo.seccion === "resumen" ? document.querySelector(".panel-dos-bloque") : campo.seccion === "resultado-oficial-dga" ? document.querySelector("[data-resultado-oficial-dga]") : document.querySelector(`[data-section-id="${campo.seccion}"]`);
        const normal = (t: string) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/^[*\s]+/, "").toLowerCase();
        const label = Array.from(scope?.querySelectorAll("label") ?? []).find(l => normal(l.textContent ?? "").startsWith(normal(campo.etiqueta)));
        const target = label?.parentElement;
        if (!target) return;
        target.setAttribute("data-campo-resolver", "true");
        target.setAttribute("tabindex", "-1");
        target.scrollIntoView({ block: "center", behavior: "instant" });
        target.focus({ preventScroll: true }); // Never focus inputs: existing onFocus handlers may populate dates.
        window.setTimeout(() => { target.removeAttribute("data-campo-resolver"); target.removeAttribute("tabindex"); }, 5000);
      }, 80);
    }, 80);
  };
  const avisosPorFicha = new Map<string, { pendientes: string[]; avisos: string[] }>();
  for (const [textos, tipo] of [[Array.from(new Set([...pendientesAvance, ...faltantesRequisitos])), "pendientes"], [Array.from(new Set(alertasHeader)), "avisos"]] as const) {
    for (const texto of textos) {
      const ficha = fichaParaAviso(texto);
      const grupo = avisosPorFicha.get(ficha) ?? { pendientes: [], avisos: [] };
      grupo[tipo].push(texto);
      avisosPorFicha.set(ficha, grupo);
    }
  }
  const tooltipFicha = (ficha: string) => {
    const grupo = avisosPorFicha.get(ficha);
    if (!grupo) return "";
    const cantidades = [grupo.pendientes.length ? `${grupo.pendientes.length} ${grupo.pendientes.length === 1 ? "pendiente" : "pendientes"}` : "", grupo.avisos.length ? `${grupo.avisos.length} ${grupo.avisos.length === 1 ? "aviso" : "avisos"}` : ""].filter(Boolean).join(" · ");
    return `${TAB_LABELS[ficha]}: ${cantidades}\n${[...grupo.pendientes, ...grupo.avisos].join("\n")}`;
  };
  const fichasConAvisos = new Set(avisosPorFicha.keys());
  const datosEtiquetas = etiquetasDatos(nivelDatos);
  const clienteControl = (<>
          {clienteHeader ? (
            <Popover>
              <PopoverTrigger asChild>
                <Button type="button" variant="link" className="h-auto min-h-8 min-w-0 max-w-full justify-start p-0 text-left text-sm font-semibold text-foreground underline decoration-dotted underline-offset-2" title={panelDos ? `Cliente: ${clienteHeader.nombre}${expData.descripcion_mercancia ? `\n\nDescripción: ${expData.descripcion_mercancia}` : ""}` : clienteHeader.nombre}>
                  <span className={panelDos ? "truncate" : undefined}>{clienteHeader.nombre}</span>
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-[min(22rem,calc(100vw-2rem))] p-0 border-none bg-transparent shadow-none z-50" side="bottom" align="start" sideOffset={8}>
                <div className="rounded-md border bg-background shadow-lg px-3 py-2 text-xs space-y-0.5">
                  <div><span className="text-muted-foreground">RNC:</span> {clienteHeader.rnc ?? "—"}</div>
                  <div><span className="text-muted-foreground">Contacto:</span> {clienteHeader.contacto ?? "—"}</div>
                  <div><span className="text-muted-foreground">Email:</span> {(clienteHeader as any).email ?? "—"}</div>
                  <div><span className="text-muted-foreground">Teléfono:</span> {clienteHeader.telefono ?? "—"}</div>
                  <div><span className="text-muted-foreground">Dirección:</span> {(clienteHeader as any).direccion ?? "—"}</div>
                  <div className="mt-2 flex items-center gap-1 border-t pt-2">
                    <WhatsAppButton
                      phone={clienteHeader.telefono}
                      clientName={clienteHeader.nombre}
                      recordType="Expediente"
                      recordNumber={expData.numero}
                      variant="icon"
                    />
                    <EmailButton
                      email={(clienteHeader as any).email}
                      clientName={clienteHeader.nombre}
                      recordType="Expediente"
                      recordNumber={expData.numero}
                      variant="icon"
                    />
                    <SearchEmailButton
                      recordType="Expediente"
                      recordNumber={expData.numero}
                      variant="icon"
                    />
                  </div>
                </div>
              </PopoverContent>
            </Popover>
          ) : (
            <span className="flex h-8 items-center truncate text-sm text-muted-foreground">Sin cliente</span>
          )}
  </>);
  const llegadaControl = (
          <div className="expediente-header-arrival">
          {expData.fecha_llegada_real ? (
            <div className="grid h-8 shrink-0 grid-cols-[auto_auto] items-center gap-1.5 text-xs md:text-sm" title={`Fecha de Llegada Real: ${fmtLocalDate(expData.fecha_llegada_real)}`}>
              <span className={panelDos ? "text-[11px] text-muted-foreground" : "text-muted-foreground"}>Llegada:</span>
              <span className="min-w-0 whitespace-nowrap font-medium">
                {fmtLocalDate(expData.fecha_llegada_real)}
              </span>
            </div>
          ) : (
          <div className="grid h-8 shrink-0 grid-cols-[auto_auto] items-center gap-1.5 text-xs md:text-sm" title={`Fecha Estimada de Llegada (ETA): ${expData.fecha_compromiso ? fmtLocalDate(expData.fecha_compromiso) : "—"}`}>
              <span className={panelDos ? "text-[11px] text-muted-foreground" : "text-muted-foreground"}>ETA:</span>
              <span className="min-w-0 truncate font-medium">{expData.fecha_compromiso ? fmtLocalDate(expData.fecha_compromiso) : "—"}
              {(() => {
                if (["despachado", "entregado", "facturar", "completado"].includes(expData.estado) || !expData.fecha_compromiso) return null;
                const eta = parseLocalDate(expData.fecha_compromiso);
                if (!eta) return null;
                const today = hoyRD();
                eta.setHours(0, 0, 0, 0);
                const diff = Math.round((eta.getTime() - today.getTime()) / 86400000);
                const toneClass = diff > 5 ? "text-emerald-600 dark:text-emerald-400" : diff >= 0 ? "text-amber-600 dark:text-amber-400" : "text-destructive";
                const full = diff > 0 ? `${diff} días por llegar` : diff === 0 ? "Llega hoy" : `${Math.abs(diff)} días de atraso`;
                return (
                  <span title={full} aria-label={full} className={`font-medium tabular-nums ${toneClass}`}>
                    {` (${diff} ${Math.abs(diff) === 1 ? "día" : "días"})`}
                  </span>
                );
              })()}
              </span>
          </div>
          )}
          </div>
  );
  const requisitosControl = (
          <div className={cn("flex min-w-0 items-center gap-1.5", panelDos ? "h-6" : "h-8")}>
            <Label className="mb-0 whitespace-nowrap text-xs text-muted-foreground md:text-sm">Requisitos cumplidos:</Label>
            <span className="text-xs font-medium md:text-sm" title="Hitos del Checklist de Despacho + documentos del Checklist de Recepción recibidos + permisos aprobados (sin contar «No aplica»)">{etapa.cumplidos} de {etapa.total}</span>
          </div>
  );
  const tipoInspeccionControl = (
          <div className={cn("flex min-w-0 items-center gap-1.5", panelDos ? "min-h-6" : "min-h-8")}>
            <Label className="mb-0 whitespace-nowrap text-xs text-muted-foreground md:text-sm">Tipo de Inspección:</Label>
            {/* El selector de la ficha Generales se monta en este host; el texto de respaldo solo se ve mientras ese selector no esté montado, para no mostrar el valor dos veces. */}
            <div className="min-w-0 [&:has([role=combobox])>[data-inspeccion-respaldo]]:hidden">
              <div ref={setInspeccionHost} className="contents" />
              <span data-inspeccion-respaldo className="text-xs font-medium text-foreground md:text-sm">{expData.canal_riesgo || "—"}</span>
            </div>
          </div>
  );
  const permisoControl = <CampoHeader etiqueta="N.º de permiso" valor={permisosNumeros} largo />;
  const inspeccionControl = <>{tipoInspeccionControl}{permisoControl}</>;
  const descripcionMercancia = String(expData.descripcion_mercancia ?? "");
  const descripcionControl = !isNuevo && <DescripcionDetalle texto={descripcionMercancia} panelDos={panelDos} expandida={descripcionExpandida} onAlternar={() => setDescripcionExpandida(v => !v)} />;
  const avisosCombinadosControl = !isNuevo && <div className={panelDos ? undefined : "mt-1"}><AvisoDocumentosCombinados documentos={combinados} /></div>;
  const resumenAvisosTexto = `${pendientesAvance.length} ${pendientesAvance.length === 1 ? "pendiente" : "pendientes"} para avanzar · ${alertasHeader.length} ${alertasHeader.length === 1 ? "aviso" : "avisos"}`;
  const resumenPendientesAvisosControl = !isNuevo && (pendientesAvance.length + alertasHeader.length) > 0 && (
    <Collapsible open={resumenAvisosAbierto} onOpenChange={setResumenAvisosAbierto} className={cn("min-w-0", !panelDos && "mt-1")}>
      <CollapsibleTrigger asChild>
        <Button type="button" variant="ghost" data-tono={tonoAlertas(pendientesAvance.length, alertasHeader.length)} className="panel-dos-alertas group h-auto min-h-6 w-full min-w-0 justify-start gap-1.5 px-0 py-0.5 text-left text-xs font-semibold hover:bg-transparent md:text-sm" aria-label={`${resumenAvisosTexto}. Ver detalle`}>
          <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden />
          <span className="min-w-0 truncate">{resumenAvisosTexto}</span>
          <ChevronDown className="h-3.5 w-3.5 shrink-0 transition-transform motion-reduce:transition-none group-data-[state=open]:rotate-180" aria-hidden />
        </Button>
      </CollapsibleTrigger>
      <CollapsibleContent className="grid min-w-0 grid-cols-1 gap-x-6 gap-y-2 pt-1 text-[13px] text-destructive md:grid-cols-2">
        {([["Pendientes para avanzar", pendientesAvance], ["Avisos", alertasHeader]] as const).map(([titulo, lista]) => lista.length > 0 && <section key={titulo} aria-label={titulo} className="min-w-0">
          <h3 className="text-xs font-semibold">{titulo}</h3>
          <ul className="mt-0.5 space-y-1">{lista.map((texto) => {
            const campo = campoParaAviso(texto);
            const ficha = fichaParaAviso(texto);
            const visible = titulo === "Pendientes para avanzar" && panelDos && campo ? texto.replace(/\s*\([^)]*\)\s*$/, "") : texto;
            return <li key={texto} className="flex min-w-0 flex-wrap items-start gap-x-2 gap-y-0.5">
              <span className="min-w-0 flex-1 break-words" title={texto}>{visible}</span>
              <Button type="button" variant="link" className="h-auto shrink-0 p-0 text-xs text-primary underline underline-offset-2" onClick={() => resolverAviso(texto)}>{campo ? "Ir al campo" : `Ir a ${TAB_LABELS[ficha]}`}</Button>
            </li>;
          })}</ul>
        </section>)}
      </CollapsibleContent>
    </Collapsible>
  );
  const seguimientoControl = !isNuevo && <AvisosSeguimientoSiga exp={expData} onAvanzarManifestado={() => updateEstado.mutate("manifestado")} />;
  const confirmacionControl = !isNuevo && (
    <div className={cn("flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 text-xs md:text-sm", panelDos ? "min-h-6 flex-nowrap whitespace-nowrap" : "mt-1")} role="status" aria-label="Estado de la confirmación al cliente">
      <span className="text-muted-foreground">Confirmación al cliente:</span>
      {!confirmacionCorreo ? (
        <span className="font-medium text-muted-foreground">No enviada</span>
      ) : confirmacionCorreo.estado === "enviada" ? (
        <span className="font-medium text-emerald-600 dark:text-emerald-400">Enviada{confirmacionCorreo.enviado_en ? ` el ${fmtLocalDate(confirmacionCorreo.enviado_en)}` : ""}</span>
      ) : confirmacionCorreo.estado === "borrador" ? (
        <span className="font-medium text-primary">Borrador listo para revisar</span>
      ) : confirmacionCorreo.estado === "descartada" ? (
        <span className="font-medium text-muted-foreground">No enviada (descartada)</span>
      ) : (
        <span className="font-medium text-amber-600 dark:text-amber-400">Pendiente de envío</span>
      )}
      <Button size="sm" variant="outline" className={cn("px-2 text-xs", panelDos ? "h-5" : "h-6")} disabled={enviarConfirmacion.isPending} onClick={() => enviarConfirmacion.mutate()}>
        <Mail className="h-3.5 w-3.5 mr-1" />{enviarConfirmacion.isPending ? "Preparando…" : confirmacionCorreo ? "Reenviar confirmación" : panelDos ? "Enviar confirmación" : "Enviar confirmación por correo al cliente"}
      </Button>
    </div>
  );
  const borradorConfirmacionControl = !isNuevo && borradorConf && (
    <section className="mt-2 min-w-0 space-y-2 border-t pt-2 text-[13px]" aria-label="Revisar confirmación al cliente">
      <div className="flex flex-wrap items-center gap-2">
        <p className="text-xs text-muted-foreground">Revisa y edita la confirmación. No se enviará hasta presionar «Enviar ahora»; se responderá dentro del hilo original del cliente.</p>
        <div className="flex gap-2">
          <Button size="sm" disabled={aprobarConfirmacion.isPending || descartarConfirmacion.isPending} onClick={() => aprobarConfirmacion.mutate()}>{aprobarConfirmacion.isPending ? "Enviando…" : "Enviar ahora"}</Button>
          <Button size="sm" variant="outline" disabled={aprobarConfirmacion.isPending || descartarConfirmacion.isPending} onClick={() => { if (confirm("¿Descartar esta confirmación sin enviar nada?")) descartarConfirmacion.mutate(); }}>Descartar</Button>
        </div>
      </div>
      <div className="grid gap-2 md:grid-cols-2">
        <label className="min-w-0 space-y-1"><span className="text-xs text-muted-foreground">Para</span><Textarea rows={2} className="min-h-16 resize-none [field-sizing:content] break-words" value={borradorConf.para} onChange={(e) => setBorradorConf({ ...borradorConf, para: e.target.value })} /></label>
        <label className="min-w-0 space-y-1"><span className="text-xs text-muted-foreground">CC</span><Textarea rows={2} className="min-h-16 resize-none [field-sizing:content] break-words" value={borradorConf.cc} onChange={(e) => setBorradorConf({ ...borradorConf, cc: e.target.value })} /></label>
      </div>
      <label className="block space-y-1"><span className="text-xs text-muted-foreground">Asunto</span><Input value={borradorConf.asunto} onChange={(e) => setBorradorConf({ ...borradorConf, asunto: e.target.value })} /></label>
      <div className="grid min-w-0 gap-3 md:grid-cols-2">
        <label className="block min-w-0 space-y-1"><span className="text-xs text-muted-foreground">Cuerpo</span><Textarea rows={16} className="h-[26rem] resize-none" value={borradorConf.cuerpo} onChange={(e) => setBorradorConf({ ...borradorConf, cuerpo: e.target.value })} /></label>
        <div className="min-w-0 space-y-1"><span className="text-xs text-muted-foreground">Vista previa como la recibirá el cliente</span><div className="h-[26rem] overflow-auto break-words rounded-md border bg-card p-3" dangerouslySetInnerHTML={{ __html: cuerpoHtmlConfirmacion(borradorConf.cuerpo) }} /></div>
      </div>
    </section>
  );
  const bloqueAvisos = <>{descripcionControl}{avisosCombinadosControl}{resumenPendientesAvisosControl}{seguimientoControl}{confirmacionControl}{borradorConfirmacionControl}</>;
  return (
    <div className={cn("marco-expediente-pagina max-w-[1600px] mx-auto space-y-6", (isNuevo || modoEdicion) && (nuevo || isNuevo ? "bg-emerald-50/40" : "bg-amber-50/40"))}>
      <ImpuestosSuspCtx.Provider value={suspEstado}>
      <Tabs value={tabActiva} onValueChange={activarFicha}>
      <div
        ref={(el) => {
          if (!el || (el as any)._roSet) return;
          (el as any)._roSet = true;
          const upd = () => {
            document.documentElement.style.setProperty("--exp-header-h", `${el.offsetHeight}px`);
            const grid = el.querySelector(".expediente-header-grid");
            const toolbar = el.querySelector('[aria-label="Acciones del Expediente"]');
            if (!grid || !toolbar) return;
            const w = (selector: string) => el.querySelector(selector)?.getBoundingClientRect().width ?? 0;
            const numero = el.querySelector(".expediente-header-number h1");
            const rango = document.createRange();
            if (numero) rango.selectNodeContents(numero);
            const acciones = Array.from(toolbar.children).reduce((total, child) => total + child.getBoundingClientRect().width, 0) + Math.max(0, toolbar.children.length - 1) * 2;
            const necesario = w(".expediente-header-back") + (numero ? rango.getBoundingClientRect().width : 0) + w(".expediente-header-state") + acciones + 24;
            setDosFilas(necesario > grid.clientWidth);
          };
          upd();
          new ResizeObserver(upd).observe(el);
          new MutationObserver(upd).observe(el, { childList: true, subtree: true, characterData: true });
        }}
        className={cn("expediente-header-container sticky top-0 z-20 border-b bg-background px-3 md:px-6", panelDos ? "panel-dos-niveles pb-1 pt-1" : "pb-2 pt-2", isNuevo ? "expediente-nuevo-header" : "expediente-detalle-header", barraPrevia && "expediente-barra-previa")}
        data-dos-filas={dosFilas}
      >
        <div className={panelDos ? "space-y-0.5" : "space-y-1.5 md:space-y-2"}>
        <div data-marco-fila-titulo={!isNuevo || !marco.activa ? "" : undefined} className={isNuevo ? "expediente-nuevo-grid" : "expediente-header-grid"}>
          <Button variant="ghost" size="sm" asChild className="expediente-header-back shrink-0 px-2 md:px-3"><Link to="/expedientes"><ArrowLeft className="h-4 w-4 md:mr-1" /><span className="hidden md:inline exp-lbl-full">Volver</span></Link></Button>
          {isNuevo ? (
            <div className="expediente-nuevo-title min-w-0">
              <h1 data-marco-titulo className="font-display whitespace-nowrap text-lg font-bold md:text-xl">Nuevo Expediente</h1>
              {!marco.activa && <p className="expediente-nuevo-subtitle">
                Completa los campos a mano, o escanea el BL y/o la factura comercial para autollenarlos. El número se genera automáticamente.
              </p>}
            </div>
          ) : (
            <div className="expediente-header-number flex items-center">
              <h1 className="font-display whitespace-nowrap text-lg font-bold md:text-xl expediente-numero" title={panelDos ? `${expData.numero}${expData.descripcion_mercancia ? `\n\nDescripción: ${expData.descripcion_mercancia}` : ""}` : undefined}>{expData.numero}</h1>
            </div>
          )}
          {isNuevo && marco.activa && <div ref={setNuevoAccionesHost} className="expediente-nuevo-submit flex shrink-0 items-center gap-2 print:hidden" />}
          {!isNuevo && (
            <div ref={panelDos ? observarFilaEstado : undefined} data-nivel-estado={panelDos ? nivelEstado : undefined} className={panelDos ? "expediente-header-state panel-dos-fila-estado flex min-w-0 items-center gap-2 overflow-hidden" : "expediente-header-state grid min-w-0 grid-cols-[auto_minmax(0,1fr)_2rem] items-center gap-1.5"}>
              {!panelDos && <Label className="mb-0 whitespace-nowrap text-xs text-muted-foreground md:text-sm">Estado:</Label>}
              {barraPrevia ? <DropdownMenu modal={false}>
                {panelDos ? <DropdownMenuTrigger asChild><Button type="button" variant="outline" size="sm" aria-label={`Estado del expediente: ${ESTADO_LABEL[expData.estado]}. Pulsa para cambiarlo`} data-estado={expData.estado} className="panel-dos-estado h-7 min-w-0 shrink-0 gap-1 px-2 text-xs">{etiquetasFilaEstado(nivelEstado, 0, 0, 0).estadoConRotulo && <span className="text-[11px] font-normal text-muted-foreground">Estado:</span>}<span className="truncate font-bold">{ESTADO_LABEL[expData.estado]}</span><ChevronDown className="h-3.5 w-3.5 shrink-0" /></Button></DropdownMenuTrigger>
                : <DropdownMenuTrigger asChild><Button type="button" variant="outline" size="sm" aria-label="Estado del expediente" className="h-8 min-w-0 justify-between text-xs"><span className="truncate">{ESTADO_LABEL[expData.estado]}</span><ChevronDown className="ml-1 h-3.5 w-3.5 shrink-0" /></Button></DropdownMenuTrigger>}
                <DropdownMenuContent align="start" className="max-h-[70vh] w-72 max-w-[calc(100vw-1rem)] overflow-y-auto">
                  {(!modoEdicion || !canEditExpediente) && <DropdownMenuLabel className="whitespace-normal text-xs font-normal text-muted-foreground">{canEditExpediente ? "Pulsa Editar para cambiar el estado" : "No tienes permiso para cambiar el estado"}</DropdownMenuLabel>}
                  {ESTADO_ORDEN.map(e => {
                    const razon = razonEstadoOrdinario(modoEdicion, canEditExpediente, expData.estado, estadoIndex(e), estadoIndex(expData.estado));
                    return <DropdownMenuItem key={e} disabled={Boolean(razon) || updateEstado.isPending} title={razon ?? undefined} onSelect={() => updateEstado.mutate(e)}>{ESTADO_LABEL[e]}</DropdownMenuItem>;
                  })}
                  {listoCierre && <DropdownMenuItem onSelect={() => setSolicitudCompletar(v => v + 1)}><span className="h-2 w-2 shrink-0 rounded-full bg-success" />Listo para completar · Revisar</DropdownMenuItem>}
                  {puedeForzarRegreso && estadoIndex(expData.estado) > 0 && expData.estado !== "completado" && <><DropdownMenuSeparator /><DropdownMenuItem onSelect={() => setSolicitudRegresar(v => v + 1)}>Regresar a un estado anterior…</DropdownMenuItem></>}
                  {(puedeCompletar(roles) || roles?.includes("admin")) && <DropdownMenuSeparator />}
                  {puedeCompletar(roles) && <DropdownMenuItem disabled={Boolean(razonCompletarMenu(expData.estado))} onSelect={() => setSolicitudCompletar(v => v + 1)}><span>Completado…{razonCompletarMenu(expData.estado) && <small className="block text-xs">{razonCompletarMenu(expData.estado)}</small>}</span></DropdownMenuItem>}
                  {roles?.includes("admin") && <DropdownMenuItem disabled={Boolean(razonReabrirMenu(expData.estado))} onSelect={() => setSolicitudReabrir(v => v + 1)}><span>Reabrir{razonReabrirMenu(expData.estado) && <small className="block text-xs">{razonReabrirMenu(expData.estado)}</small>}</span></DropdownMenuItem>}
                </DropdownMenuContent>
              </DropdownMenu> : <Select value={expData.estado} onValueChange={(v) => updateEstado.mutate(v)} disabled={!(canEditExpediente && modoEdicion) || updateEstado.isPending || expData.estado === "completado"}>
                <SelectTrigger aria-label="Estado del expediente" className="h-8 w-full min-w-0 text-xs text-foreground disabled:opacity-100 [&>svg]:shrink-0 [&>svg]:opacity-100 md:text-sm"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {ESTADO_ORDEN.map((e) => (
                    <SelectItem key={e} value={e} disabled={estadoIndex(e) < estadoIndex(expData.estado)}>
                      {ESTADO_LABEL[e]}
                    </SelectItem>
                  ))}
                  {expData.estado === "completado" && <SelectItem value="completado" disabled>{ESTADO_LABEL.completado}</SelectItem>}
                </SelectContent>
              </Select>}
              <div className={barraPrevia ? "contents" : cn("w-8", !(puedeForzarRegreso && estadoIndex(expData.estado) > 0 && expData.estado !== "completado") && "invisible")}>
                <ForzarRegresoEstadoDialog
                  sinTrigger={barraPrevia}
                  solicitud={solicitudRegresar}
                  estadoActual={expData.estado}
                  pendiente={forzarRegreso.isPending}
                  onConfirm={(estado, motivo) => forzarRegreso.mutate({ estado, motivo })}
                />
              </div>
              {barraPrevia && <div ref={setAccionEtapaHost} className={cn("expediente-listo-host min-w-0", !listoCierre && "hidden")} />}
              {panelDos && <span aria-hidden className="h-4 w-px shrink-0 bg-border" />}
              {panelDos && <Tooltip><TooltipTrigger asChild><button type="button" className="panel-dos-indicador inline-flex h-7 shrink-0 items-center gap-1.5 whitespace-nowrap rounded border px-1.5 text-xs tabular-nums hover:bg-muted" onClick={() => activarFicha("checklist")} aria-label={`${etapa.cumplidos} de ${etapa.total} requisitos cumplidos. Ir al Checklist`}>
                <span className="font-semibold">{etiquetasFilaEstado(nivelEstado, etapa.cumplidos, etapa.total, 0).requisitos}</span>
                <span aria-hidden className="h-1 w-8 overflow-hidden rounded-full bg-muted"><span className="block h-full rounded-full bg-success" style={{ width: `${etapa.total ? Math.round(100 * etapa.cumplidos / etapa.total) : 0}%` }} /></span>
              </button></TooltipTrigger><TooltipContent className="max-w-xs text-xs"><p className="font-semibold">{etapa.cumplidos} de {etapa.total} requisitos cumplidos</p>{faltantesRequisitos.length > 0 && <><p className="mt-1">Faltan:</p><ul className="list-disc pl-4">{faltantesRequisitos.slice(0, 10).map(t => <li key={t}>{t}</li>)}</ul>{faltantesRequisitos.length > 10 && <p>y {faltantesRequisitos.length - 10} más</p>}</>}</TooltipContent></Tooltip>}
              {panelDos && (pendientesAvance.length + alertasHeader.length) > 0 && <span aria-hidden className="h-4 w-px shrink-0 bg-border" />}
              {panelDos && (pendientesAvance.length + alertasHeader.length) > 0 && <Popover open={avisosAbiertos} onOpenChange={setAvisosAbiertos}>
                <Tooltip><TooltipTrigger asChild><PopoverTrigger asChild><Button type="button" size="sm" variant="outline" data-tono={tonoAlertas(pendientesAvance.length, alertasHeader.length)} className="panel-dos-alertas h-7 shrink-0 gap-1 px-2 text-xs font-semibold" aria-label={`${pendientesAvance.length} pendientes para avanzar y ${alertasHeader.length} avisos. Ver detalle`}><AlertTriangle className="h-3.5 w-3.5" />{etiquetasFilaEstado(nivelEstado, 0, 0, pendientesAvance.length + alertasHeader.length).alertas}</Button></PopoverTrigger></TooltipTrigger><TooltipContent>{pendientesAvance.length} pendientes para avanzar y {alertasHeader.length} avisos</TooltipContent></Tooltip>
                <PopoverContent align="start" className="w-[26rem] max-w-[calc(100vw-2rem)] p-0">
                  <div className="max-h-[60vh] space-y-3 overflow-y-auto p-3 text-[13px] text-destructive">
                    {([["Pendientes para avanzar", pendientesAvance], ["Avisos", alertasHeader]] as const).map(([titulo, lista]) => lista.length > 0 && <section key={titulo} aria-label={titulo}>
                      <h3 className="mb-1 text-xs font-semibold uppercase tracking-wide">{titulo}</h3>
                      <ul className="space-y-1">{lista.map(t => { const ficha = fichaParaAviso(t); return <li key={t} className="flex items-start justify-between gap-2 border-b border-destructive/10 pb-1 last:border-0">
                        <span className="min-w-0 break-words">{t}</span>
                        <button type="button" className="shrink-0 whitespace-nowrap text-xs font-medium text-primary underline underline-offset-2" onClick={() => resolverAviso(t)}>Ir a {TAB_LABELS[ficha]}</button>
                      </li>; })}</ul>
                    </section>)}
                  </div>
                </PopoverContent>
              </Popover>}
            </div>
          )}
          {isNuevo && (
            <div className="expediente-nuevo-scan flex items-center gap-2">
              <Button variant="outline" size="icon" className="h-8 w-8 shrink-0" disabled={duplicarMut.isPending} onClick={() => duplicarMut.mutate()} title="Duplicar expediente" aria-label="Duplicar expediente">
                <Copy className="h-4 w-4" />
              </Button>
              <EscanearBlButton onExtracted={(res) => { blRes.current = res; void aplicarCombinado(); toast.success("BL procesado — revisa y ajusta los campos"); }} />
              <EscanearFacturaExpButton onExtracted={(res) => {
                if (productosCargados > 0 && res.productos_factura?.length) { setFacturaPendiente(res); return; }
                facRes.current = res; void aplicarCombinado(res.productos_factura); toast.success("Factura procesada — revisa y ajusta los campos");
              }} />
              <AlertDialog open={!!facturaPendiente} onOpenChange={(o) => { if (!o) setFacturaPendiente(null); }}>
                <AlertDialogContent>
                  <AlertDialogHeader>
                    <AlertDialogTitle>¿Agregar estos productos a la mercancía ya cargada?</AlertDialogTitle>
                    <AlertDialogDescription>
                      Ya hay {productosCargados} fila(s) en Detalle de mercancía. «Agregar» consolida los productos coincidentes, acumula FOB, seguro y flete y añade el número de factura. «Reemplazar» sustituye todo por esta factura.
                    </AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel>Cancelar</AlertDialogCancel>
                    <Button variant="outline" onClick={() => { const res = facturaPendiente; if (!res) return; setFacturaPendiente(null); facRes.current = res; void aplicarCombinado(res.productos_factura); toast.success("Factura procesada — mercancía reemplazada"); }}>Reemplazar</Button>
                    <AlertDialogAction onClick={() => { const res = facturaPendiente; if (!res) return; setFacturaPendiente(null); aplicarFacturaAdicional(res); toast.success("Productos agregados a la mercancía"); }}>Agregar</AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
              <NuevoDesdeXmlButton
                onAplicar={(d) => {
                  ocrSeq.current += 1;
                  setOcrAplicado({
                    seq: ocrSeq.current,
                    campos: d.campos,
                    contenedores: d.contenedores,
                    cliente: d.clienteNombre,
                    productos: d.productos,
                    clienteId: d.clienteId,
                    desdeXml: true,
                  });
                }}
              />
            </div>
          )}
          {(!barraPrevia || isNuevo) && (
            <div className={isNuevo ? "contents" : "hidden md:contents"}>
              {!isNuevo && <div className="expediente-header-save"><ControlesGuardadoHeader expedienteId={id} /></div>}
              <div className={isNuevo ? "expediente-nuevo-menus flex items-center gap-1.5" : "expediente-header-menus flex min-w-0 flex-wrap items-center gap-1.5"}>
              {!isNuevo && <Button
                variant="outline"
                size="icon"
                className="h-8 w-8 shrink-0"
                disabled={duplicarMut.isPending}
                onClick={() => duplicarMut.mutate()}
                title="Duplicar expediente"
              >
                <Copy className="h-4 w-4" />
              </Button>}
              <DropdownMenu modal={false}>
                <DropdownMenuTrigger asChild>
                  <Button variant="outline" size="sm" className="px-2" title="Documentos y Reportes">
                    <FileOutput className="h-4 w-4 mr-1" /> <span className="exp-lbl-full">Documentos y Reportes</span><span className="exp-lbl-short">Documentos</span>
                    <ChevronDown className="h-3.5 w-3.5 ml-1 opacity-60" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-[22rem] max-w-[calc(100vw-1rem)] p-1">
                  <div className="[&_button]:w-full [&_button]:justify-start [&_button]:border-0 [&_button]:rounded-sm [&_button]:font-normal [&_button]:h-9 [&_button]:px-2 [&_button]:text-sm [&_button:hover]:bg-accent">
                    <GenerarXmlSigaButton expedienteId={id} />
                    <GenerarXmlCertificadoOrigenButton expedienteId={id} />
                    <PreLiquidacionPdfButton exp={expData} />
                    <SolicitudReembolsoPdfButton exp={expData} />
                    <GenerarDocumentoButton exp={expData} />
                    {!isNuevo && <CotizacionServiciosExpedienteButton exp={expData} />}
{!isNuevo && <PortadaExpedienteButton expedienteId={id} />}
                    <DropdownMenuSeparator />
                    <DropdownMenuItem onSelect={imprimirFichaGenerales}>
                      <Printer className="h-4 w-4" /> Imprimir Ficha General (PDF)
                    </DropdownMenuItem>
                     {!isNuevo && expData.rectificacion_tecnica && (
                       <>
                         <DropdownMenuSeparator />
                         <OficioRectificacionButton expedienteId={id} disabled={!canEditExpediente} />
                         <PaqueteRectificacionButton expedienteId={id} />
                         <CorreoDgaButton expedienteId={id} menu />
                       </>
                     )}
                    {!isNuevo && <>
                      <DropdownMenuSeparator />
                      <PaqueteFacturaCliente expedienteId={id} menu />
                    </>}
                  </div>
                  {!isNuevo && canEditExpediente && <>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem onSelect={abrirEndoso}><Repeat2 className="h-4 w-4" /> Agregar endoso</DropdownMenuItem>
                  </>}
                  {!isNuevo && puedeCorregirCliente(roles) && <>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem onSelect={() => setCorregirClienteAbierto(true)}><UserCog className="h-4 w-4" />Corregir cliente…</DropdownMenuItem>
                  </>}
                </DropdownMenuContent>
              </DropdownMenu>
              <HerramientasDgaVuceMenu className="px-2" />
              <RastreosEnvioMenu className="px-2" />
              {isNuevo && !marco.activa && <div ref={setNuevoAccionesHost} className="expediente-nuevo-submit flex shrink-0 items-center gap-2 print:hidden" />}
              </div>
            </div>
          )}
          {!isNuevo && !barraPrevia && (
            <div className="expediente-header-save flex shrink-0 items-center md:hidden">
              <ControlesGuardadoHeader expedienteId={id} compacto />
            </div>
          )}
          {!isNuevo && !barraPrevia && (
            <DropdownMenu modal={false}>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" size="sm" className="expediente-header-more flex shrink-0 md:w-8 md:px-0" title="Más acciones" aria-label="Más acciones">
                  <MoreVertical className="h-4 w-4" /> <span className="md:hidden">Más acciones</span>
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-64">
                <DropdownMenuItem disabled={duplicarMut.isPending} onSelect={() => duplicarMut.mutate()}>
                  <Copy className="h-4 w-4" /> {duplicarMut.isPending ? "Duplicando…" : "Duplicar"}
                </DropdownMenuItem>
                <DropdownMenuSub>
                  <DropdownMenuSubTrigger><FileOutput className="h-4 w-4" /> Documentos y Reportes</DropdownMenuSubTrigger>
                  <DropdownMenuSubContent className="w-[22rem] max-w-[calc(100vw-1rem)] p-1">
                    <div className="[&_button]:w-full [&_button]:justify-start [&_button]:border-0 [&_button]:rounded-sm [&_button]:font-normal [&_button]:h-9 [&_button]:px-2 [&_button]:text-sm [&_button:hover]:bg-accent">
                      <GenerarXmlSigaButton expedienteId={id} />
                      <GenerarXmlCertificadoOrigenButton expedienteId={id} />
                      <PreLiquidacionPdfButton exp={expData} />
                      <SolicitudReembolsoPdfButton exp={expData} />
                        <GenerarDocumentoButton exp={expData} />
                        <CotizacionServiciosExpedienteButton exp={expData} />
{!isNuevo && <PortadaExpedienteButton expedienteId={id} />}
                        <DropdownMenuSeparator />
                        <DropdownMenuItem onSelect={imprimirFichaGenerales}>
                          <Printer className="h-4 w-4" /> Imprimir Ficha General (PDF)
                        </DropdownMenuItem>
                        {expData.rectificacion_tecnica && (
                         <>
                           <DropdownMenuSeparator />
                           <OficioRectificacionButton expedienteId={id} disabled={!canEditExpediente} />
                           <PaqueteRectificacionButton expedienteId={id} />
                           <CorreoDgaButton expedienteId={id} menu />
                         </>
                       )}
                      <DropdownMenuSeparator />
                      <PaqueteFacturaCliente expedienteId={id} menu />
                    </div>
                    {canEditExpediente && <>
                      <DropdownMenuSeparator />
                      <DropdownMenuItem onSelect={abrirEndoso}><Repeat2 className="h-4 w-4" /> Agregar endoso</DropdownMenuItem>
                    </>}
                    {puedeCorregirCliente(roles) && <>
                      <DropdownMenuSeparator />
                      <DropdownMenuItem onSelect={() => setCorregirClienteAbierto(true)}><UserCog className="h-4 w-4" />Corregir cliente…</DropdownMenuItem>
                    </>}
                  </DropdownMenuSubContent>
                </DropdownMenuSub>
                <DropdownMenuSub>
                  <DropdownMenuSubTrigger><ShieldCheck className="h-4 w-4" /> Herramientas DGA/VUCE</DropdownMenuSubTrigger>
                  <DropdownMenuSubContent className="w-64">
                    <HerramientasDgaVuceItems />
                  </DropdownMenuSubContent>
                </DropdownMenuSub>
                <DropdownMenuSub>
                  <DropdownMenuSubTrigger><Ship className="h-4 w-4" /> Rastreos de Envío</DropdownMenuSubTrigger>
                  <DropdownMenuSubContent className="max-h-80 w-64 overflow-y-auto">
                    <RastreosEnvioItems />
                  </DropdownMenuSubContent>
                </DropdownMenuSub>
              </DropdownMenuContent>
            </DropdownMenu>
          )}
          {!isNuevo && barraPrevia && <div className="expediente-barra-acciones flex min-w-0 flex-nowrap items-center justify-end gap-1.5" role="toolbar" aria-label="Acciones del Expediente">
            <ControlesGuardadoHeader expedienteId={id} compacto soloGuardar avisoTemporal />
            <DropdownMenu modal={false}>
              <DropdownMenuTrigger asChild><Button size="sm" variant="outline" className="h-8 shrink-0 gap-1 px-2" aria-label="Generar"><FileOutput className="h-4 w-4" aria-hidden />Generar<ChevronDown className="h-3.5 w-3.5 opacity-60" aria-hidden /></Button></DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="max-h-[70vh] w-[22rem] max-w-[calc(100vw-1rem)] overflow-y-auto">{generadoresBarra()}</DropdownMenuContent>
            </DropdownMenu>
            <DropdownMenu modal={false}>
              <DropdownMenuTrigger asChild><Button variant="outline" size="icon" className="h-8 w-8 shrink-0" aria-label="DGA/VUCE" title="DGA/VUCE"><ShieldCheck className="h-4 w-4" aria-hidden /></Button></DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="max-h-[70vh] w-64 overflow-y-auto"><HerramientasDgaVuceItems /></DropdownMenuContent>
            </DropdownMenu>
            <DropdownMenu modal={false}>
              <DropdownMenuTrigger asChild><Button variant="outline" size="icon" className="h-8 w-8 shrink-0" aria-label="Rastreos" title="Rastreos"><Ship className="h-4 w-4" aria-hidden /></Button></DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="max-h-[70vh] w-64 overflow-y-auto"><RastreosEnvioItems /></DropdownMenuContent>
            </DropdownMenu>
            <DropdownMenu modal={false}>
              <DropdownMenuTrigger asChild><Button variant="outline" size="icon" className="h-8 w-8 shrink-0" aria-label="Correos" title="Correos"><Mail className="h-4 w-4" aria-hidden /></Button></DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="max-h-[70vh] w-80 max-w-[calc(100vw-1rem)] overflow-y-auto">
                {expData.rectificacion_tecnica ? <CorreoDgaButton expedienteId={id} menu /> : <DropdownMenuItem disabled><Mail className="h-4 w-4" /><span>Preparar Correo a DGA<small className="block text-xs">Requiere Rectificación técnica = Sí</small></span></DropdownMenuItem>}
                <PaqueteFacturaCliente expedienteId={id} menu acciones="correo" />
                <DropdownMenuItem disabled={enviarConfirmacion.isPending} onSelect={() => enviarConfirmacion.mutate()}><Mail className="h-4 w-4" />{confirmacionCorreo ? "Reenviar confirmación" : "Enviar confirmación al cliente"}</DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
            <DropdownMenu modal={false}>
              <DropdownMenuTrigger asChild><Button size="sm" variant="outline" className="h-8 shrink-0 gap-1 px-2" aria-label="Más acciones">Más<ChevronDown className="h-3.5 w-3.5" aria-hidden /></Button></DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="max-h-[70vh] w-72 max-w-[calc(100vw-1rem)] overflow-y-auto">
                <DropdownMenuItem disabled={duplicarMut.isPending} onSelect={() => duplicarMut.mutate()}><Copy className="h-4 w-4" />{duplicarMut.isPending ? "Duplicando…" : "Duplicar"}</DropdownMenuItem>
                <ActualizarDatosItem expedienteId={id} />
                {canEditExpediente && <DropdownMenuItem onSelect={abrirEndoso}><Repeat2 className="h-4 w-4" />Agregar endoso</DropdownMenuItem>}
                {(puedeCorregirCliente(roles) || !!ordenVinculable) && <DropdownMenuSeparator />}
                <VincularOrdenExpedienteMenuItem orden={ordenVinculable ?? null} onAbrir={() => setVincularOrdenExistenteAbierto(true)} />
                {puedeCorregirCliente(roles) && <DropdownMenuItem onSelect={() => setCorregirClienteAbierto(true)}><UserCog className="h-4 w-4" />Corregir cliente…</DropdownMenuItem>}
              </DropdownMenuContent>
            </DropdownMenu>
          </div>}
        </div>

        {marco.activa && isNuevo && <p className="expediente-nuevo-subtitle">Completa los campos a mano, o escanea el BL y/o la factura comercial para autollenarlos. El número se genera automáticamente.</p>}
        {panelDos && <div ref={observarLineaDatos} data-nivel={nivelDatos} className="panel-dos-datos flex h-7 min-w-0 items-center gap-x-3 overflow-hidden whitespace-nowrap text-[13px]" aria-label="Datos básicos del expediente">
          <div className="flex min-w-0 max-w-[26%] shrink items-center gap-1">{datosEtiquetas.cliente && <span className="shrink-0 text-[11px] text-muted-foreground">Cliente</span>}<div className="min-w-0 [&_button]:min-h-0 [&_button]:text-[13px]">{clienteControl}</div></div>
          <DatoLinea etiqueta="BL/AWB" etiquetaCorta={datosEtiquetas.bl} valor={expData.bl_awb} rotulo />
          <div className="shrink-0 [&>div]:h-7 [&>div]:text-[13px]">{llegadaControl}</div>
          <DatoLinea etiqueta="Puerto" valor={expData.puerto_arribo} completo={expData.puerto_arribo} rotulo={datosEtiquetas.puerto} />
          <DatoLinea etiqueta="DUA" valor={expData.numero_dua} rotulo />
          <DatoLinea etiqueta="N.º de despacho" etiquetaCorta={datosEtiquetas.despacho} valor={expData.numero_igra} rotulo />
        </div>}
        {!isNuevo && !panelDos && (
        <div className="expediente-info-tabla">
        <div className="expediente-info-fila2">
          <div className="expediente-header-cliente flex min-w-0 items-center gap-1.5">
          <span className="whitespace-nowrap text-muted-foreground">Cliente:</span>
          <div className="flex min-w-0 flex-col items-start justify-center">
          {clienteControl}
          {clienteEfectivoHeader && (
            <span className="expediente-cliente-original max-w-full" title={`Consignatario original: ${endosoHeader?.original?.nombre ?? "—"}`}>
              Originalmente: {endosoHeader?.original?.nombre ?? "—"}
            </span>
          )}
          </div>
          </div>
          <CampoHeader etiqueta="BL/AWB" valor={expData.bl_awb} largo className="expediente-header-bl" />
          {llegadaControl}
           <CampoHeader etiqueta="Puerto" valor={expData.puerto_arribo} largo className="expediente-header-puerto" codigo={expData.puerto_arribo_codigo} />
        </div>
        <div className="expediente-info-fila3">
          {requisitosControl}
          <CampoHeader etiqueta="Declaración DUA" valor={expData.numero_dua} largo />
          <CampoHeader etiqueta="N.º de despacho" valor={expData.numero_igra} />
          {inspeccionControl}

        </div>
        </div>
        )}
        {!panelDos && bloqueAvisos}
      </div>
        {isNuevo && correoParam && <section className="px-3 py-2 border-b space-y-1" aria-label="Documentos recibidos por correo">
          <AvisoDocumentosCombinados documentos={combinados} />
          <Collapsible>
            <CollapsibleTrigger asChild>
              <Button type="button" variant="ghost" className="group -mx-1 h-auto justify-start px-1 py-1 text-sm font-semibold">
                <ChevronDown className="h-4 w-4 shrink-0 -rotate-90 transition-transform motion-reduce:transition-none group-data-[state=open]:rotate-0" />
                Documentos Declaración · recibidos por correo ({adjuntosDelCorreo.length})
              </Button>
            </CollapsibleTrigger>
            <CollapsibleContent className="space-y-1">
              {adjuntosDelCorreo.map((a, i) => <div key={a.storage_path || i} className="flex items-center gap-2 flex-wrap text-xs">
                <FileText className="h-3.5 w-3.5 text-muted-foreground" /><span>{a.tipo === "Otro" ? "Otros documentos" : a.tipo}: {a.nombre}</span>
                {a.storage_path && <DocumentoPreviewButton path={a.storage_path} label="Ver adjunto" />}
              </div>)}
            </CollapsibleContent>
          </Collapsible>
          {avisosDelCorreo.map((a, i) => <p key={i} className="text-xs text-warning-foreground">⚠ {a}</p>)}
        </section>}
        <div className={panelDos ? "flex min-w-0 items-center gap-1" : "contents"}>
        <TabsList ref={panelDos ? observarTabs : undefined} className={panelDos ? "panel-dos-tabs mt-0.5 flex h-auto min-w-0 flex-1 flex-nowrap justify-start overflow-hidden" : "mt-1.5 flex h-auto max-w-full flex-nowrap justify-start overflow-x-auto md:mt-1 md:flex-wrap"}>
          {tabOrder.map((key) => {
            const label = TAB_LABELS[key];
            if (!label) return null;
            return (
              <TabsTrigger
                key={key}
                value={key}
                data-tab-key={key}
                hidden={panelDos && tabsOcultas.includes(key)}
                disabled={isNuevo && key !== "info"}
                draggable={!isNuevo}
                onDragStart={(e) => {
                  dragTab.current = key;
                  e.dataTransfer.effectAllowed = "move";
                }}
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  const from = dragTab.current;
                  dragTab.current = null;
                  if (!from || from === key) return;
                  setTabOrder((prev) => {
                    const next = prev.filter((k) => k !== from);
                    next.splice(next.indexOf(key), 0, from);
                    void persistTabOrder(next);
                    return next;
                  });

                }}
                className="cursor-grab text-[13px] active:cursor-grabbing"
                title={isNuevo && key !== "info" ? "Disponible después de crear el Expediente." : "Arrastra para reordenar"}
              >
                {label}
              </TabsTrigger>
            );
          })}
        </TabsList>
        {panelDos && tabsOcultas.length > 0 && <DropdownMenu modal={false}>
          <Tooltip><TooltipTrigger asChild><DropdownMenuTrigger asChild><Button type="button" size="sm" variant={tabsOcultas.includes(tabActiva) ? "secondary" : "ghost"} className="mt-0.5 h-8 shrink-0 text-[13px]">{tabsOcultas.includes(tabActiva) ? TAB_LABELS[tabActiva] : "Más pestañas"}{tabsOcultas.some(k => fichasConAvisos.has(k)) && <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-destructive" role="img" aria-label={tabsOcultas.filter(k => fichasConAvisos.has(k)).map(tooltipFicha).join("\n\n")} />}<ChevronDown className="ml-1 h-3.5 w-3.5" /></Button></DropdownMenuTrigger></TooltipTrigger><TooltipContent className="max-w-sm whitespace-pre-line">{tabsOcultas.filter(k => fichasConAvisos.has(k)).map(tooltipFicha).join("\n\n") || "Más pestañas del expediente"}</TooltipContent></Tooltip>
          <DropdownMenuContent align="end">{tabsOcultas.map(k => <Tooltip key={k}><TooltipTrigger asChild><DropdownMenuItem onSelect={() => activarFicha(k)}>{tabActiva === k && <Check className="h-4 w-4" />}{TAB_LABELS[k]}{fichasConAvisos.has(k) && <span className="ml-auto h-1.5 w-1.5 rounded-full bg-destructive" role="img" aria-label={tooltipFicha(k)} />}</DropdownMenuItem></TooltipTrigger><TooltipContent side="left" className="max-w-sm whitespace-pre-line">{tooltipFicha(k) || TAB_LABELS[k]}</TooltipContent></Tooltip>)}</DropdownMenuContent>
        </DropdownMenu>}
        </div>
        {isNuevo && (
          <p className="text-xs text-muted-foreground mt-1">Disponible después de crear el Expediente.</p>
        )}
      </div>
      <div className="px-6">
        {!isNuevo && puedeCorregirCliente(roles) && <CorregirClienteDialog expedienteId={id} numero={expData.numero} clienteActual={expData.clientes ? { id: expData.cliente_id ?? null, nombre: expData.clientes.nombre, rnc: expData.clientes.rnc } : null} open={corregirClienteAbierto} onOpenChange={setCorregirClienteAbierto} />}
        {!isNuevo && <VincularOrdenExpedienteDialog expediente={expData} orden={ordenVinculable ?? null} open={vincularOrdenExistenteAbierto} onOpenChange={setVincularOrdenExistenteAbierto} />}
        {!isNuevo && <div className="pt-2"><RequisitosCierrePanel exp={expData} onIrFicha={activarFicha} accionHost={barraPrevia ? accionEtapaHost : null} accionesEnBarra={barraPrevia} onListoChange={setListoCierre} solicitudReabrir={solicitudReabrir} solicitudCompletar={solicitudCompletar} /></div>}
        <TabsContent value="info" forceMount={fichasVisitadas.includes("info") ? true : undefined} className="data-[state=inactive]:hidden">
          {panelDos && <section className="panel-dos-bloque mb-2 space-y-0.5 border-b pb-1.5 text-[13px] print:hidden" aria-label="Resumen del expediente">
            {descripcionControl}
            {resumenPendientesAvisosControl}
            {seguimientoControl}
            {confirmacionControl}
            <div className="panel-dos-inspeccion flex min-w-0 items-center gap-6 [&>*]:min-w-0">
              {tipoInspeccionControl}
              {permisoControl}
            </div>
            {avisosCombinadosControl}
            {borradorConfirmacionControl}
          </section>}
          <div id="ficha-generales-print">
            <div className="hidden print:block mb-4">
              <h1 className="text-xl font-bold">Expediente <span className="expediente-numero">{expData.numero}</span> — Ficha General</h1>
              <p className="text-sm text-muted-foreground">
                Cliente: {expData.clientes?.nombre ?? "—"} · Impreso el {new Date().toLocaleDateString("es-DO")}
              </p>
            </div>
          <TabInfo
            id={id}
            exp={expData}
            modoEdicion={modoEdicion}
            setModoEdicion={setModoEdicion}
            canEdit={canEditExpediente || isNuevo}
            nuevo={!!nuevo}
            isNuevo={isNuevo}
            ocrAplicado={ocrAplicado}
            onProductosCargados={setProductosCargados}
            tipoParam={tipoParam}
            solicitudEndoso={solicitudEndoso}
            nuevoAccionesHost={nuevoAccionesHost}
            inspeccionHost={inspeccionHost}
            compacto={panelDos}
            informacionGeneralAbierta={informacionGeneral.abierto}
            onAlternarInformacionGeneral={informacionGeneral.alternar}
            solicitudOriginalAbierta={solicitudOriginal.abierto}
            onAlternarSolicitudOriginal={solicitudOriginal.alternar}
          />
          </div>
        </TabsContent>
        {!isNuevo && (
        <>
        <TabsContent value="checklist" forceMount={fichasVisitadas.includes("checklist") ? true : undefined} className="data-[state=inactive]:hidden">
          <ChecklistHitos expedienteId={id} />
          <HistorialProcesosSiga expedienteId={id} />
        </TabsContent>


        <TabsContent value="liqfinal" forceMount={fichasVisitadas.includes("liqfinal") ? true : undefined} className="data-[state=inactive]:hidden"><LiquidacionFinalSection exp={expData} draft={liqDraft} setDraft={setLiqDraft} /></TabsContent>
        <TabsContent value="docs" forceMount={fichasVisitadas.includes("docs") ? true : undefined} className="data-[state=inactive]:hidden"><TabDocumentos expedienteId={id} cargaDesdePaquete={cargaDesdePaquete} onVerCuadre={() => {
          pedirDetalleCuadre(id);
          activarFicha("info");
          window.dispatchEvent(new CustomEvent("expediente-resolver-campo", { detail: { seccion: "descripcion-mercancia" } }));
        }} /></TabsContent>

        <TabsContent value="permisos" forceMount={fichasVisitadas.includes("permisos") ? true : undefined} className="data-[state=inactive]:hidden"><TabPermisosExp expedienteId={id} /></TabsContent>
        <TabsContent value="transportes" forceMount={fichasVisitadas.includes("transportes") ? true : undefined} className="data-[state=inactive]:hidden"><TabTransportesExp expedienteId={id} /></TabsContent>
        <TabsContent value="recepcion" forceMount={fichasVisitadas.includes("recepcion") ? true : undefined} className="data-[state=inactive]:hidden"><TabRecepcion expedienteId={id} /></TabsContent>
        <TabsContent value="inc" forceMount={fichasVisitadas.includes("inc") ? true : undefined} className="data-[state=inactive]:hidden"><TabIncidencias expedienteId={id} /></TabsContent>
        <TabsContent value="cost" forceMount={fichasVisitadas.includes("cost") ? true : undefined} className="data-[state=inactive]:hidden"><TabCostos expedienteId={id} exp={expData} canEdit={canEditExpediente} /></TabsContent>
        <TabsContent value="costprod" forceMount={fichasVisitadas.includes("costprod") ? true : undefined} className="data-[state=inactive]:hidden"><TabCostosProducto expedienteId={id} exp={expData} liqDraft={liqDraft} /></TabsContent>
        <TabsContent value="aud" forceMount={fichasVisitadas.includes("aud") ? true : undefined} className="data-[state=inactive]:hidden"><TabAuditoria expedienteId={id} /></TabsContent>
        </>
        )}
      </div>
      </Tabs>
      </ImpuestosSuspCtx.Provider>
      <Dialog open={!!despachoDialog} onOpenChange={(open) => { if (!open) cerrarDespachoDialog(null); }}>
        <DialogContent className="w-[calc(100%-2rem)]">
          <DialogHeader>
            <DialogTitle>{despachoDialog?.titulo ?? "No se puede cambiar el estado"}</DialogTitle>
            <DialogDescription>Faltan los siguientes requisitos del Expediente:</DialogDescription>
          </DialogHeader>
          <ul className="list-disc space-y-2 pl-5 text-sm text-destructive">
            {despachoDialog?.faltantes.map((faltante) => <li key={faltante}>{faltante}</li>)}
          </ul>
          {despachoDialog?.puedeForzar && (
            <form className="space-y-4" onSubmit={(event) => {
              event.preventDefault();
              const motivo = justificacionDespacho.trim();
              if (motivo) cerrarDespachoDialog(motivo);
            }}>
              <p className="text-sm text-muted-foreground">Tu rol permite forzar este cambio. Escribe la justificación obligatoria (quedará en Auditoría):</p>
              <div className="space-y-2">
                <Label htmlFor="justificacion-despacho">Justificación obligatoria</Label>
                <Textarea id="justificacion-despacho" required value={justificacionDespacho} onChange={(event) => setJustificacionDespacho(event.target.value)} rows={3} />
              </div>
              <DialogFooter className="gap-2">
                <Button type="button" variant="outline" onClick={() => cerrarDespachoDialog(null)}>Cancelar</Button>
                <Button type="submit" disabled={!justificacionDespacho.trim()}><ShieldCheck className="mr-2 h-4 w-4" />{despachoDialog?.titulo === "No se puede despachar" ? "Forzar despacho" : "Forzar cambio"}</Button>
              </DialogFooter>
            </form>
          )}
          {despachoDialog && !despachoDialog.puedeForzar && (
            <DialogFooter><Button variant="outline" onClick={() => cerrarDespachoDialog(null)}>Cerrar</Button></DialogFooter>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

/** Asterisco rojo para campos obligatorios. */
/** Genera observaciones (normalizadas para SIGA) desde la estructura; texto antiguo intacto si está vacía. */
function aplicarObservaciones(payload: any, numero?: string | null) {
  const e = payload.observaciones_estructura as ObservacionesEstructura | null;
  if (!e || estructuraVacia(e)) {
    payload.observaciones_estructura = null;
    return payload;
  }
  payload.observaciones = normalizarRemarkSiga(construirObservaciones(e, payload.factura_comercial, numero)) || null;
  return payload;
}

function ObservacionesEstructuradas({ form, numero, expedienteId, onChange, disabled, contenedores = [], productos = [] }: { form: any; numero: string; expedienteId?: string | null; onChange: (v: ObservacionesEstructura) => void; disabled: boolean; contenedores?: Array<{ numero?: string; tipo?: string }>; productos?: any[] }) {
  const guardada = form.observaciones_estructura as ObservacionesEstructura | null;
  const conts = contenedores.filter((c) => (c.numero ?? "").trim() || (c.tipo ?? "").trim());
  const sug: ObservacionesEstructura = {
    tipo_carga: TIPOS_CARGA_OBS.find((t) => t.toUpperCase() === String(form.tipo_carga ?? "").trim().toUpperCase()) ?? tipoCargaPorDefecto(conts.length),
    contenedores: contenedoresDesdeTabla(conts),
    descripcion: descripcionBorrador(productos),
    embarcador: form.suplidor ?? "",
  };
  const e: ObservacionesEstructura = {
    tipo_carga: guardada?.tipo_carga ?? sug.tipo_carga,
    contenedores: guardada?.contenedores ?? sug.contenedores,
    descripcion: guardada?.descripcion ?? sug.descripcion,
    embarcador: guardada?.embarcador ?? sug.embarcador,
    ...(guardada?.pedidos_suplidores ? { pedidos_suplidores: guardada.pedidos_suplidores } : {}),
  };
  // Valores sugeridos: se persisten al editar y se siguen actualizando hasta que el usuario modifique algo.
  const autoRef = useRef<string | null>(null);
  const sugJson = JSON.stringify(sug);
  const guardadaJson = guardada ? JSON.stringify(guardada) : null;
  useEffect(() => {
    if (disabled || (!guardada && String(form.observaciones ?? "").trim())) return;
    if (guardadaJson && guardadaJson !== autoRef.current) return;
    if (guardadaJson === sugJson) return;
    autoRef.current = sugJson;
    onChange(JSON.parse(sugJson));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [disabled, guardadaJson, sugJson]);
  const upd = (k: keyof ObservacionesEstructura, v: string) => {
    const { pedidos_suplidores, ...resto } = { ...e, [k]: v };
    onChange(pedidos_suplidores ? { ...resto, pedidos_suplidores } : resto);
  };
  const contOk = contenedoresValidos(e.contenedores);
  const legado = estructuraVacia(guardada) && String(form.observaciones ?? "").trim();
  const texto = construirObservaciones(e, form.factura_comercial, numero);
  return (
    <div className="grid gap-2 md:col-span-2 lg:col-span-3 rounded-md border p-3">
      <Label>Observaciones</Label>
      <div className="grid gap-2 md:grid-cols-[140px_110px_auto_1fr]">
        <div className="grid gap-1">
          <span className="text-[11px] text-muted-foreground">Tipo de carga</span>
          <Select value={e.tipo_carga || undefined} onValueChange={(v) => upd("tipo_carga", v)} disabled={disabled}>
            <SelectTrigger><SelectValue placeholder="Seleccionar" /></SelectTrigger>
            <SelectContent>{TIPOS_CARGA_OBS.map((t) => <SelectItem key={t} value={t}>{t}</SelectItem>)}</SelectContent>
          </Select>
        </div>
        <div className="grid gap-1">
          <span className="text-[11px] text-muted-foreground">Contenedores</span>
          <Input value={e.contenedores} placeholder="2X40 o 1X40 + 1X20" onChange={(ev) => upd("contenedores", ev.target.value.toUpperCase())} disabled={disabled} aria-invalid={!contOk} className={contOk ? "" : "border-destructive"} />
        </div>
        <div className="grid gap-1">
          <span className="text-[11px] text-muted-foreground">&nbsp;</span>
          <span className="h-9 flex items-center px-2 rounded-md bg-muted text-[13px] font-medium">STC:</span>
        </div>
        <div className="grid gap-1">
          <Label htmlFor="observaciones-cantidad-descripcion" className="text-[11px] text-muted-foreground">Cantidad y descripción de la carga (incluir cantidad)</Label>
          <Input id="observaciones-cantidad-descripcion" value={e.descripcion} placeholder="2,000 FUNDAS DE LECHE EN POLVO" onChange={(ev) => upd("descripcion", ev.target.value)} disabled={disabled} />
        </div>
      </div>
      {!contOk && <p className="text-[11px] text-destructive">Formato esperado: cantidad X tamaño (ej. 2X40, 1X20 o 1X40 + 1X20).</p>}
      <div className="grid gap-2 md:grid-cols-3">
        <div className="grid gap-1">
          <span className="text-[11px] text-muted-foreground">Embarcador / Suplidor</span>
          <Input value={e.embarcador} onChange={(ev) => upd("embarcador", ev.target.value)} disabled={disabled} />
        </div>
        <div className="grid gap-1">
          <span className="text-[11px] text-muted-foreground">N.º de factura (de Factura comercial)</span>
          <Input value={form.factura_comercial ?? ""} readOnly disabled />
        </div>
        <div className="grid gap-1">
          <span className="text-[11px] text-muted-foreground">N.º de expediente</span>
          <Input value={numero || "Se asigna al crear"} readOnly disabled />
        </div>
      </div>
      <PedidosSuplidoresObservaciones expedienteId={expedienteId} valor={e.pedidos_suplidores ?? ""} onChange={(v) => upd("pedidos_suplidores", v)} disabled={disabled} />
      <div className="grid gap-1">
        <span className="text-[11px] text-muted-foreground">Texto generado (se envía a SIGA en mayúsculas y sin tildes)</span>
        <p className="text-[12px] rounded-md bg-muted/50 px-2 py-1.5 min-h-8">{texto || "—"}</p>
        {legado && <p className="text-[11px] text-muted-foreground">Observación anterior (se conserva hasta completar los campos): {String(form.observaciones)}</p>}
      </div>
    </div>
  );
}

function ReqMark() {
  return <span className="text-destructive mr-0.5">*</span>;
}

function Field({ label, labelExtra, value, onChange, type = "text", className = "", disabled = false, req = false, fieldId, highlight = false }: { label: string; labelExtra?: React.ReactNode; value: any; onChange: (v: string) => void; type?: string; className?: string; disabled?: boolean; req?: boolean; fieldId?: string; highlight?: boolean }) {
  const tarjeta = useTarjetaCampos();
  return (
    <div className={cn(tarjeta ? CLASE_CAMPO_TEXTO : "grid gap-1.5", highlight && "ring-2 ring-destructive rounded-md p-2 -m-2", className)} id={fieldId}>
      <Label className={labelExtra ? "flex flex-wrap items-center" : undefined}>{req && <ReqMark />}{label}{labelExtra}</Label>
      {tarjeta?.lectura && disabled
        ? <ValorLectura>{type === "date" ? fechaLectura(value) : (value || "—")}</ValorLectura>
        : <Input type={type} value={value ?? ""} onChange={(e) => onChange(e.target.value)} disabled={disabled} />}
    </div>
  );
}


function Section({ title, subtitle, children, id, className, abiertoExterno, onAlternarExterno, inicialAbierto = false, compacto = false, tarjetaCampos = false, columnas = 4, lectura = false }: { title: React.ReactNode; subtitle?: string; children: React.ReactNode; id: string; className?: string; abiertoExterno?: boolean; onAlternarExterno?: () => void; inicialAbierto?: boolean; compacto?: boolean; tarjetaCampos?: boolean; columnas?: 4 | 6; lectura?: boolean }) {
  const [abiertoInterno, setAbiertoInterno] = useState(() => {
    try {
      const guardado = localStorage.getItem(`exp-section-${id}`);
      return guardado === null ? inicialAbierto : guardado === "1";
    } catch { return inicialAbierto; }
  });
  const [resolverAbierto, setResolverAbierto] = useState(false);
  useEffect(() => {
    const abrir = (e: Event) => { if ((e as CustomEvent<{ seccion: string }>).detail.seccion === id) setResolverAbierto(true); };
    window.addEventListener("expediente-resolver-campo", abrir);
    return () => window.removeEventListener("expediente-resolver-campo", abrir);
  }, [id]);
  const abierto = resolverAbierto || (abiertoExterno ?? abiertoInterno);
  const [forzarAbierto, setForzarAbierto] = useState(false);
  useEffect(() => {
    const h = (e: Event) => setForzarAbierto((e as CustomEvent<boolean>).detail);
    window.addEventListener("ficha-print-mode", h);
    return () => window.removeEventListener("ficha-print-mode", h);
  }, []);
  const toggle = () => {
    if (resolverAbierto) { setResolverAbierto(false); return; }
    if (onAlternarExterno) {
      onAlternarExterno();
      return;
    }
    const next = !abierto;
    setAbiertoInterno(next);
    try { localStorage.setItem(`exp-section-${id}`, next ? "1" : "0"); } catch { /* ignore */ }
  };
  if (tarjetaCampos) {
    return <TarjetaCampos titulo={title} columnas={columnas} lectura={lectura} className={className} data-section-id={id} abierto={abierto || forzarAbierto}
      encabezado={<CardHeader className="tc-encabezado border-b cursor-pointer select-none" onClick={toggle} aria-expanded={abierto}>
        <CardTitle className="tc-titulo">{title}</CardTitle>
        {subtitle && abierto && <span className="tc-nota">{subtitle}</span>}
        <ChevronDown className={cn("h-4 w-4 text-muted-foreground", abierto && "rotate-180")} />
      </CardHeader>}>{children}</TarjetaCampos>;
  }
  return (
    <Card className={className} data-section-id={id}>
      <CardHeader className={cn("border-b cursor-pointer select-none", compacto ? "px-3 py-2" : "pb-3")} onClick={toggle} aria-expanded={abierto}>
        <div className="flex items-center justify-between">
          <div>
            <CardTitle className="text-sm font-semibold uppercase tracking-wide text-primary">{title}</CardTitle>
            {subtitle && (!compacto || abierto) && <p className="text-xs text-muted-foreground">{subtitle}</p>}
          </div>
          <ChevronDown className={cn("h-4 w-4 text-muted-foreground transition-transform", abierto && "rotate-180")} />
        </div>
      </CardHeader>
      {(abierto || forzarAbierto) && <CardContent className={cn("grid md:grid-cols-2 lg:grid-cols-3 [&>*]:min-w-0", compacto ? "gap-3 p-3" : "gap-4 pt-5")}>{children}</CardContent>}
    </Card>
  );
}


function construirFormInicial(data: any, nuevo: boolean, tipoDefault = "") {
  const d = nuevo ? {} : (data || {});
  return {
    numero: d.numero ?? "",
    cliente_id: d.cliente_id ?? "",
    bl_awb: d.bl_awb ?? "",
    sla_dias: d.sla_dias ?? 5,
    fecha_compromiso: d.fecha_compromiso ?? "",
    fecha_llegada_real: d.fecha_llegada_real ?? "",
    fecha_presentacion_real: d.fecha_presentacion_real ?? "",
    fecha_cargado: d.fecha_cargado ?? "",
    medio_transporte: d.medio_transporte ?? "",
    naviera: d.naviera ?? "",
    suplidor: d.suplidor ?? "",
    suplidor_rnc: d.suplidor_rnc ?? "",
    pais_origen: d.pais_origen ?? "",
    factura_comercial: d.factura_comercial ?? "",
    incoterm: d.incoterm ?? "",
    puerto_salida: d.puerto_salida ?? "",
    puerto_salida_codigo: d.puerto_salida_codigo ?? "",
    puerto_arribo: d.puerto_arribo ?? "",
    numero_dua: d.numero_dua ?? "",
    numero_vuce: d.numero_vuce ?? "",
    numero_igra: d.numero_igra ?? "",
    fecha_aprobacion_despacho: d.fecha_aprobacion_despacho ?? "",
    descripcion_mercancia: d.descripcion_mercancia ?? "",
    peso_neto: d.peso_neto ?? "",
    peso_bruto: d.peso_bruto ?? "",
    numeros_contenedores: d.numeros_contenedores ?? "",
    preferencia_comercial: d.preferencia_comercial ?? "",
    numero_certificado_origen: d.numero_certificado_origen ?? "",
    rectificacion_tecnica: !!d.rectificacion_tecnica,
    numero_tramite_rectificacion: d.numero_tramite_rectificacion ?? "",
    producto_correcto_rectificacion: d.producto_correcto_rectificacion ?? "",
    canal_riesgo: d.canal_riesgo ?? "",
    total_fob: d.total_fob ?? "",
    seguro: d.seguro ?? "",
    // Nuevo: «% del FOB» con la tasa de Ajustes. Existentes: se respeta lo guardado (vacío = monto anterior a los modos).
    seguro_modo: d.seguro_modo ?? (nuevo ? "porcentaje" : ""),
    seguro_tasa: d.seguro_tasa ?? "",
    flete: d.flete ?? "",
    otros: d.otros ?? "",
    // Importación nueva: régimen por defecto "Despacho a Consumo" (RegimenCode 1), editable.
    regimen_aduanero: d.regimen_aduanero ?? (nuevo && tipoDefault !== "exportacion" ? "Despacho a Consumo" : ""),
    regimen_codigo_exportacion: d.regimen_codigo_exportacion ?? "",
    acuerdo_comercial: d.acuerdo_comercial ?? "",
    acuerdo_codigo: d.acuerdo_codigo ?? "",
    observaciones: d.observaciones ?? "",
    pais_origen_codigo: d.pais_origen_codigo ?? "",
    pais_procedencia: d.pais_procedencia ?? "",
    pais_procedencia_codigo: d.pais_procedencia_codigo ?? "",
    puerto_arribo_codigo: d.puerto_arribo_codigo ?? "",
    area_aduanera: d.area_aduanera ?? "",
    area_aduanera_codigo: d.area_aduanera_codigo ?? "",
    siga_control_carga: d.siga_control_carga ?? "",
    siga_bl_madre: d.siga_bl_madre ?? "",
    siga_buque: d.siga_buque ?? "",
    siga_viaje: d.siga_viaje ?? "",
    siga_empresa_transportista: d.siga_empresa_transportista ?? "",
    siga_bandera: d.siga_bandera ?? "",
    siga_terminal: d.siga_terminal ?? "",
    siga_administracion: d.siga_administracion ?? "",
    cantidad_bultos: d.cantidad_bultos ?? "",
    deposito_destino: d.deposito_destino ?? "",
    deposito_destino_codigo: d.deposito_destino_codigo ?? "",
    liq_siga_numero: d.liq_siga_numero ?? "",
    liq_dga_manifiesto: d.liq_dga_manifiesto ?? "",
    liq_dga_resultado_inspeccion: d.liq_dga_resultado_inspeccion ?? "",
    liq_siga_estado: d.liq_siga_estado ?? "",
    liq_oficial_total: d.liq_oficial_total ?? "",
    liq_siga_pin_pago: d.liq_siga_pin_pago ?? "",
    liq_siga_fecha_registro: d.liq_siga_fecha_registro ?? "",
    liq_siga_fecha_pago: d.liq_siga_fecha_pago ?? "",
    liq_siga_registro_at: isoToLocalInput(d.liq_siga_registro_at),
    liq_siga_termino_at: isoToLocalInput(d.liq_siga_termino_at),
    pin_almacenaje: d.pin_almacenaje ?? "",
    pin_almacenaje_monto: d.pin_almacenaje_monto ?? "",
    pin_almacenaje_fecha_registro: d.pin_almacenaje_fecha_registro ?? "",
    pin_almacenaje_fecha_pago: d.pin_almacenaje_fecha_pago ?? "",
    pin_contenedor: d.pin_contenedor ?? "",
    pin_contenedor_monto: d.pin_contenedor_monto ?? "",
    pin_contenedor_fecha_registro: d.pin_contenedor_fecha_registro ?? "",
    pin_contenedor_fecha_pago: d.pin_contenedor_fecha_pago ?? "",
    valores_enviados: d.valores_enviados ?? false,
    valores_enviados_at: d.valores_enviados_at ?? null,
    tipo_despacho_aduanero: d.tipo_despacho_aduanero ?? "",
    cantidad_despacho: d.cantidad_despacho ?? "",
    tipo_operacion: d.tipo_operacion ?? (tipoDefault === "exportacion" ? "Exportación" : ""),
    tipo_carga: d.tipo_carga ?? "",
    observaciones_estructura: (d.observaciones_estructura ?? null) as ObservacionesEstructura | null,
    contacto_solicitud: d.contacto_solicitud ?? "",
    // --- Exportación (SIGA) ---
    buyer_codigo: d.buyer_codigo ?? "",
    buyer_nombre: d.buyer_nombre ?? "",
    buyer_nacionalidad: d.buyer_nacionalidad ?? "",
    declarante_codigo: d.declarante_codigo ?? "",
    declarante_nombre: d.declarante_nombre ?? "",
    declarante_nacionalidad: d.declarante_nacionalidad ?? "",
    zf_aplica: !!d.zf_aplica,
    zf_valor_cif: d.zf_valor_cif ?? "",
    zf_valor_materiales: d.zf_valor_materiales ?? "",
    zf_valor_salario: d.zf_valor_salario ?? "",
    zf_valor_servicio: d.zf_valor_servicio ?? "",
    zf_otros_valores: d.zf_otros_valores ?? "",
  };
}

/** Campos numéricos de Zona Franca: "" → null antes de guardar. */
function normalizarCamposExportacion(payload: any) {
  const toNum = (v: any) => (v === "" || v == null ? null : Number(v));
  ["zf_valor_cif", "zf_valor_materiales", "zf_valor_salario", "zf_valor_servicio", "zf_otros_valores"].forEach((k) => {
    payload[k] = toNum(payload[k]);
  });
  payload.zf_aplica = !!payload.zf_aplica;
  ["buyer_codigo", "buyer_nombre", "buyer_nacionalidad", "declarante_codigo", "declarante_nombre", "declarante_nacionalidad", "regimen_codigo_exportacion"].forEach((k) => {
    payload[k] = (payload[k] ?? "").trim() || null;
  });
}

function TabInfo({ id, exp, modoEdicion, setModoEdicion, canEdit, nuevo, isNuevo = false, ocrAplicado = null, onProductosCargados, tipoParam = "", solicitudEndoso = 0, nuevoAccionesHost = null, inspeccionHost = null, compacto = false, solicitudOriginalAbierta = false, onAlternarSolicitudOriginal, informacionGeneralAbierta = true, onAlternarInformacionGeneral }: { id: string; exp: any; modoEdicion: boolean; setModoEdicion: (v: boolean) => void; canEdit: boolean; nuevo?: boolean; isNuevo?: boolean; ocrAplicado?: OcrAplicado | null; onProductosCargados?: (n: number) => void; tipoParam?: string; solicitudEndoso?: number; nuevoAccionesHost?: HTMLDivElement | null; inspeccionHost?: HTMLDivElement | null; compacto?: boolean; solicitudOriginalAbierta?: boolean; onAlternarSolicitudOriginal?: () => void; informacionGeneralAbierta?: boolean; onAlternarInformacionGeneral?: () => void }) {
  const qc = useQueryClient();
  const nav = useNavigate();
  const { correo: correoBusqueda } = Route.useSearch();
  const correoOrigen = isNuevo ? correoBusqueda : "";
  const editable = (canEdit && modoEdicion) || isNuevo;
  const [focusedMoney, setFocusedMoney] = useState<string | null>(null);
  const [form, setForm] = useState(() => construirFormInicial(isNuevo ? null : exp, isNuevo, isNuevo ? tipoParam : ""));
  const set = (k: string, v: any) => setForm((f) => ({ ...f, [k]: v }));
  const numeroObservaciones = form.numero || (isNuevo ? "" : exp?.numero ?? "");
  const origenDescripcion = { observaciones_estructura: form.observaciones_estructura, factura_comercial: form.factura_comercial };
  const origenDescripcionJson = JSON.stringify(origenDescripcion);
  const observacionesAnteriores = useRef({ id, origen: origenDescripcionJson, numero: numeroObservaciones });
  useEffect(() => {
    const anterior = observacionesAnteriores.current;
    observacionesAnteriores.current = { id, origen: origenDescripcionJson, numero: numeroObservaciones };
    if (anterior.id !== id || !editable || (anterior.origen === origenDescripcionJson && anterior.numero === numeroObservaciones)) return;
    const origen = JSON.parse(origenDescripcionJson);
    const sincronizado = sincronizarDescripcionObservaciones(JSON.parse(anterior.origen), origen, anterior.numero, numeroObservaciones);
    if (sincronizado === origen) return;
    setForm((f) => ({ ...f, descripcion_mercancia: sincronizado.descripcion_mercancia }));
    toast.info("Descripción actualizada desde Observaciones", { id: "descripcion-desde-observaciones", duration: 2500 });
  }, [id, editable, origenDescripcionJson, numeroObservaciones]);
  useEffect(() => {
    if (isNuevo || !exp) return;
    const inicial = construirFormInicial(exp, false);
    // Actualizar solo vacíos: conservar cualquier edición manual del formulario abierto.
    setForm((f) => ({ ...f,
      ...(!String(f.numero_igra ?? "").trim() && inicial.numero_igra ? { numero_igra: inicial.numero_igra } : {}),
      // Número de permiso (3. Declaración): se llena cuando el Permiso VUCE guardado lo completa.
      ...(!String(f.numero_vuce ?? "").trim() && inicial.numero_vuce ? { numero_vuce: inicial.numero_vuce } : {}),
      ...completarResultadoDga(f, {
      liq_siga_numero: inicial.liq_siga_numero || undefined,
      liq_siga_estado: inicial.liq_siga_estado || undefined,
      liq_siga_pin_pago: inicial.liq_siga_pin_pago || undefined,
      liq_siga_registro_at: inicial.liq_siga_registro_at || undefined,
      liq_siga_termino_at: inicial.liq_siga_termino_at || undefined,
      liq_siga_fecha_pago: inicial.liq_siga_fecha_pago || undefined,
      ...(exp.liq_oficial_total != null ? { liq_oficial_total: exp.liq_oficial_total } : {}),
    }) }));
  }, [isNuevo, exp]);
  const esExportacion = (form.tipo_operacion || "").toLowerCase().startsWith("export");
  // Exportación: precarga los datos del agente despachante de ADECOMEX si están vacíos.
  useEffect(() => {
    if (!esExportacion) return;
    setForm((f) => {
      if (f.declarante_codigo || f.declarante_nombre) return f;
      const b = loadBrokerConfig();
      return { ...f, declarante_codigo: b.declarantCode ?? "", declarante_nombre: b.declarantName ?? "", declarante_nacionalidad: f.declarante_nacionalidad || b.declarantNationality || "" };
    });
  }, [esExportacion]);
  const [filasServicioAduanero, setFilasServicioAduanero] = useState<FilaServicio[]>([]);
  const { data: filasServicioDb } = useFilasServicioAduanero(exp?.id, !isNuevo);
  useEffect(() => {
    if (filasServicioDb) setFilasServicioAduanero(filasServicioDb);
  }, [filasServicioDb]);
  const servicioAd = useServicioAduaneroTotales(filasServicioAduanero, exp?.tasa_cambio_usada);


  // ---- Modo creación: clientes, OCR y contenedores extraídos ----
  const { data: clientesLite } = useQuery({
    queryKey: ["clientes-lite"],
    enabled: isNuevo,
    queryFn: async () => (await supabase.from("clientes").select("id,nombre,rnc,contacto,email,telefono,direccion,registrado_proindustria").order("nombre")).data ?? [],
  });
  const [clienteOcr, setClienteOcr] = useState<string | null>(null);
  const decisionClienteCorreo = useDecisionClienteCorreo(isNuevo ? ocrAplicado?.adjuntosCliente : null, clientesLite as ClienteConRnc[] | undefined);
  const [clienteExtraidoSinMatch, setClienteExtraidoSinMatch] = useState<string | null>(null);
  const [clientesProbables, setClientesProbables] = useState<Array<{ id: string; nombre: string }>>([]);
  const ocrPuesto = useRef<Record<string, any>>({});
  // true cuando el OCR precargó "Tipo de carga" por inferencia (confianza media): se marca para confirmación.
  const [tipoCargaSugerido, setTipoCargaSugerido] = useState(false);
  const ultimoOcrSeq = useRef(0);
  const lastResetId = useRef<string | null>(null);
  /** Modo creación: líneas de mercancía en memoria hasta que exista el Expediente. */
  const [productosNuevos, setProductosNuevos] = useState<any[]>([]);
  const [camposFaltantes, setCamposFaltantes] = useState<Set<string>>(new Set());
  // Red de seguridad: solo aparece si la numeración automática falló al crear.
  const [numeroRespaldo, setNumeroRespaldo] = useState(false);
  const puertoAreaRef = useRef<Record<string, { codigo: string; nombre: string }>>({});
  const [contenedores, setContenedores] = useState<Array<{ numero: string; sello1: string; sello2: string; tipo: string }>>([]);

  useEffect(() => {
    if (!isNuevo && !exp) return;
    if (lastResetId.current === id) return;
    lastResetId.current = id;
    setForm(construirFormInicial(isNuevo ? null : exp, isNuevo));
    setCamposFaltantes(new Set());
    setProductosNuevos([]);
    setClienteExtraidoSinMatch(null);
    setClienteOcr(null);
    ocrPuesto.current = {};
    setTipoCargaSugerido(false);
    ultimoOcrSeq.current = 0;
    clientePrevRef.current = "";
    setContenedores([]);
  }, [id, isNuevo, exp]);

  useEffect(() => {
    if (productosNuevos.length > 0) limpiarFaltante("req-mercancia");
    onProductosCargados?.(productosNuevos.length);
  }, [productosNuevos]);

  useEffect(() => {
    if (!isNuevo || !ocrAplicado || ocrAplicado.seq === ultimoOcrSeq.current) return;
    ultimoOcrSeq.current = ocrAplicado.seq;
    if (ocrAplicado.agregar) {
      const nuevos = ocrAplicado.productos ?? [];
      setProductosNuevos((prev) => agregarProductosFactura(prev, nuevos));
      if (ocrAplicado.contenedores?.length) {
        setContenedores((prev) => {
          const vistos = new Set(prev.map((c) => c.numero.replace(/[^A-Z0-9]/gi, "").toUpperCase()).filter(Boolean));
          const extra = ocrAplicado.contenedores!.filter((c) => c.numero && !vistos.has(c.numero.replace(/[^A-Z0-9]/gi, "").toUpperCase()))
            .map((c) => ({ numero: c.numero ?? "", sello1: c.sello1 ?? "", sello2: c.sello2 ?? "", tipo: c.tipo ?? "" }));
          return [...prev.filter((c) => c.numero || c.sello1 || c.tipo), ...extra];
        });
      }
      const c = ocrAplicado.campos;
      setForm((f) => {
        const next: any = { ...f };
        const fac = String(c.factura_comercial ?? "").trim();
        const actualFac = String(f.factura_comercial ?? "").trim();
        if (fac && !actualFac.split(/\s*,\s*/).includes(fac)) next.factura_comercial = actualFac ? `${actualFac}, ${fac}` : fac;
        const acumulados = acumularValoresFactura(f, c);
        Object.assign(next, acumulados);
        if (acumulados["seguro"] != null) next.seguro_modo = "fijo"; // seguro explícito del documento = monto de póliza
        Object.assign(ocrPuesto.current, acumulados);
        for (const k of ["suplidor", "incoterm"]) {
          const actual = (f as any)[k];
          if (c[k] && (actual === "" || actual == null)) next[k] = c[k];
        }
        return next;
      });
      return;
    }
    if (ocrAplicado.contenedores?.length) {
      setContenedores(
        ocrAplicado.contenedores.map((c) => ({
          numero: c.numero ?? "",
          sello1: c.sello1 ?? "",
          sello2: c.sello2 ?? "",
          tipo: c.tipo ?? "",
        })),
      );
    }
    const puestosAntes = { ...ocrPuesto.current };
    setForm((f) => {
      const next: any = { ...f };
      for (const [k, v0] of Object.entries(ocrAplicado.campos)) {
        if (v0 === null || v0 === undefined || v0 === "") continue;
        const v = typeof v0 === "number" ? String(v0) : v0;
        const actual = (f as any)[k];
        // XML: los códigos vienen exactos, así que reemplazan lo que haya.
        if (ocrAplicado.desdeXml || actual === "" || actual === null || actual === undefined || actual === puestosAntes[k] || (k === 'otros' && mismoImporteOcr(actual, puestosAntes[k]))) {
          next[k] = v;
          ocrPuesto.current[k] = v;
          if (k === "seguro") next.seguro_modo = "fijo"; // seguro explícito del documento = monto de póliza
        }
      }
      if (ocrAplicado.clienteId) next.cliente_id = ocrAplicado.clienteId;
      // Solicitud por correo: la carga (cantidad + producto) alimenta Observaciones → Descripción.
      const descCorreo = ocrAplicado.campos.descripcion_carga;
      if (descCorreo && !String(next.observaciones_estructura?.descripcion ?? "").trim()) {
        next.observaciones_estructura = { ...(next.observaciones_estructura ?? {}), descripcion: descCorreo };
      }
      delete next.descripcion_carga;
      // Puerto detectado → completar Área aduanera si aún está vacía.
      const areaMap = puertoAreaRef.current;
      const areaPuerto = next.puerto_arribo_codigo && areaMap[next.puerto_arribo_codigo];
      if (areaPuerto && !next.area_aduanera_codigo) {
        next.area_aduanera = areaPuerto.nombre;
        next.area_aduanera_codigo = areaPuerto.codigo;
      }
      return next;
    });
    if (ocrAplicado.productos?.length) setProductosNuevos(ocrAplicado.productos);
    if (ocrAplicado.cliente) setClienteOcr(ocrAplicado.cliente);
    setTipoCargaSugerido(ocrAplicado.campos.tipo_carga != null && ocrAplicado.tipoCargaConfianza === "media");
  }, [ocrAplicado, isNuevo]);

  useEffect(() => {
    const nombre = ocrAplicado?.campos.suplidor;
    if (!isNuevo || esExportacion || !ocrAplicado || ocrAplicado.desdeXml || ocrAplicado.agregar || typeof nombre !== "string" || !nombre.trim()) return;
    const seq = ocrAplicado.seq;
    let vigente = true;
    // Read through the user's existing catalog permissions; never create a supplier on OCR.
    void (async () => {
      const filas: TerceroExtranjero[] = [];
      for (let inicio = 0; ; inicio += 500) {
        const { data, error } = await supabase.from("catalogo_terceros_extranjeros").select("*").eq("activo", true).order("id").range(inicio, inicio + 499);
        if (!vigente) return;
        if (error) { toast.warning("No se pudo consultar el proveedor; puedes elegirlo del catálogo manualmente."); return; }
        filas.push(...(data ?? []) as TerceroExtranjero[]);
        if (!data || data.length < 500) break;
      }
      const elegido = resolverExportadorFactura(nombre, filas);
      if (!vigente || !elegido || ultimoOcrSeq.current !== seq) return;
      setForm((f) => {
        // A manual selection or edit made while the lookup runs remains authoritative.
        if (f.suplidor !== nombre || (f.suplidor_rnc && f.suplidor_rnc !== ocrPuesto.current.suplidor_rnc)) return f;
        const cambios = camposProveedorCatalogo(elegido);
        Object.assign(ocrPuesto.current, cambios);
        return { ...f, ...cambios };
      });
    })();
    return () => { vigente = false; };
  }, [ocrAplicado, isNuevo, esExportacion]);

  useEffect(() => {
    if (!clienteOcr || !clientesLite?.length) {
      setClienteExtraidoSinMatch(null);
      setClientesProbables([]);
      return;
    }
    const candidatos = coincidenciasClienteDocumento(clienteOcr, clientesLite);
    const match = candidatos.length === 1 && candidatos[0]?.exacta ? candidatos[0].cliente : null;
    setClientesProbables(match ? [] : candidatos.map(c => c.cliente));
    if (match) {
      setForm((f) => (f.cliente_id ? f : { ...f, cliente_id: match.id }));
      setClienteExtraidoSinMatch(null);
    } else {
      setClienteExtraidoSinMatch(clienteOcr);
    }
  }, [clienteOcr, clientesLite]);




  // Pull existing values across expedientes to feed suggestions dynamically
  const { data: histDb } = useQuery({
    queryKey: ["expedientes-hist"],
    queryFn: async () =>
      (
        await supabase
          .from("expedientes")
          .select(
            "medio_transporte, naviera, suplidor, pais_origen, factura_comercial, incoterm, puerto_salida, puerto_arribo, numero_dua, numero_vuce, numero_igra, preferencia_comercial, numeros_contenedores, contacto_solicitud"
          )
          .limit(500)
      ).data ?? [],
  });

  const sug = useMemo(() => {
    const uniq = (key: string, base: string[] = []) => {
      const set = new Set<string>(base);
      (histDb ?? []).forEach((r: any) => {
        const v = (r?.[key] ?? "").toString().trim();
        if (v) set.add(v);
      });
      return Array.from(set).sort((a, b) => a.localeCompare(b, "es"));
    };
    return {
      medio_transporte: uniq("medio_transporte", SUG_MEDIO),
      naviera: uniq("naviera", SUG_NAVIERA),

      pais_origen: uniq("pais_origen", SUG_PAIS),
      factura_comercial: uniq("factura_comercial"),
      incoterm: uniq("incoterm", SUG_INCOTERM),
      puerto_salida: uniq("puerto_salida", SUG_PUERTO_SALIDA),
      puerto_arribo: uniq("puerto_arribo", SUG_PUERTO_ARRIBO),
      numero_dua: uniq("numero_dua"),
      numero_vuce: uniq("numero_vuce"),
      numero_igra: uniq("numero_igra"),
      preferencia_comercial: uniq("preferencia_comercial", SUG_PREFERENCIA),
      numeros_contenedores: uniq("numeros_contenedores"),
      contacto_solicitud: uniq("contacto_solicitud"),
    };
  }, [histDb]);

  // Contacto principal del cliente seleccionado (modo creación): autocompleta
  // contacto_solicitud y limita las sugerencias a los contactos de ese cliente.
  const contactoDelCliente = useMemo(() => {
    const c = (clientesLite ?? []).find((cl: any) => cl.id === form.cliente_id);
    return (c?.contacto ?? "").toString().trim();
  }, [clientesLite, form.cliente_id]);
  const sugContactoCliente = useMemo(() => (contactoDelCliente ? [contactoDelCliente] : []), [contactoDelCliente]);
  const clientePrevRef = useRef<string>("");

  // Puerto de arribo → Área aduanera DGA (relación dga_puerto_area). Solo al cambiar el puerto; el área sigue editable.
  const { data: puertoAreaMap } = useQuery({
    queryKey: ["dga_puerto_area"],
    queryFn: async () => {
      const { data: rel } = await supabase.from("dga_puerto_area").select("puerto_codigo, area_codigo");
      const codigos = Array.from(new Set((rel ?? []).map((r) => r.area_codigo)));
      const { data: areas } = codigos.length
        ? await supabase.from("dga_areas").select("codigo, area").in("codigo", codigos)
        : { data: [] as any[] };
      const nombre = new Map((areas ?? []).map((a: any) => [a.codigo, a.area]));
      const m: Record<string, { codigo: string; nombre: string }> = {};
      (rel ?? []).forEach((r) => { if (nombre.has(r.area_codigo)) m[r.puerto_codigo] = { codigo: r.area_codigo, nombre: nombre.get(r.area_codigo) }; });
      return m;
    },
    staleTime: 10 * 60_000,
  });
  puertoAreaRef.current = puertoAreaMap ?? {};
  useEffect(() => {
    if (!isNuevo) return;
    if (form.cliente_id === clientePrevRef.current) return;
    clientePrevRef.current = form.cliente_id;
    const c = (clientesLite ?? []).find((cl: any) => cl.id === form.cliente_id);
    if (c) setForm((f) => ({ ...f, contacto_solicitud: (c.contacto ?? "").toString().trim() }));
  }, [form.cliente_id, clientesLite, isNuevo]);

  const { data: contenedoresDb } = useQuery({
    queryKey: ["expediente-contenedores", exp.id],
    enabled: !isNuevo,
    queryFn: async () =>
      (await supabase.from("expediente_contenedores").select("*").eq("expediente_id", exp.id).order("item_no")).data ?? [],
  });
  useEffect(() => {
    if (!contenedoresDb) return;
    setContenedores(
      contenedoresDb.map((c: any) => ({
        numero: c.numero_contenedor ?? "",
        sello1: c.sello1 ?? "",
        sello2: c.sello2 ?? "",
        tipo: c.tipo_contenedor ?? "",
      })),
    );
  }, [contenedoresDb]);
  const setCont = (i: number, k: string, v: string) =>
    setContenedores((rows) => rows.map((r, idx) => (idx === i ? { ...r, [k]: v } : r)));

  /** Cuenta los contenedores capturados y arma las líneas de Servicio Aduanero. */
  const autocompletarDesdeContenedores = () => {
    if (!contenedores.length) {
      toast.error("No hay contenedores capturados en el Expediente.");
      return;
    }
    const conteo: Record<string, number> = {};
    const sinClasificar: string[] = [];
    contenedores.forEach((c, i) => {
      const t = (c.tipo || "").toLowerCase();
      if (/40|45/.test(t)) conteo["contenedor4045"] = (conteo["contenedor4045"] ?? 0) + 1;
      else if (/20/.test(t)) conteo["contenedor20"] = (conteo["contenedor20"] ?? 0) + 1;
      else sinClasificar.push(c.numero?.trim() || `Contenedor #${i + 1}`);
    });
    const nuevasFilas = Object.entries(conteo).map(([tipo, cantidad]) => ({ tipo_despacho: tipo, cantidad }));
    setFilasServicioAduanero(nuevasFilas);
    toast.success(`Autocompletado desde ${contenedores.length} contenedor(es)`);
    if (sinClasificar.length) {
      toast.warning(
        `No se pudo identificar el tamaño de: ${sinClasificar.join(", ")}. Agrégalos manualmente a la lista.`,
        { duration: 8000 },
      );
    }
  };


  const { data: mercItems } = useQuery({
    queryKey: ["mercancia-items", exp.id],
    enabled: !isNuevo,
    queryFn: async () => (await supabase.from("mercancia_items").select("*").eq("expediente_id", exp.id).is("deleted_at", null).order("item_no")).data ?? [],
  });

  const sumFob = useMemo(
    () => (isNuevo ? productosNuevos : (mercItems ?? [])).reduce((s: number, it: any) => s + (Number(it.valor_fob) || 0), 0),
    [mercItems, productosNuevos, isNuevo],
  );

  // Seguro en tres modos: en «% del FOB» el monto no se guarda en el borrador, se deriva del Total FOB.
  const tasaSeguroDefecto = useTasaSeguroDefecto();
  const tasaSeguroInicialPuesta = useRef(false);
  useEffect(() => {
    if (!isNuevo || tasaSeguroInicialPuesta.current || !tasaSeguroDefecto.cargada) return;
    tasaSeguroInicialPuesta.current = true;
    setForm((f: any) => (f.seguro_modo === "porcentaje" && (f.seguro_tasa === "" || f.seguro_tasa == null) ? { ...f, seguro_tasa: String(tasaSeguroDefecto.tasa) } : f));
  }, [isNuevo, tasaSeguroDefecto.cargada, tasaSeguroDefecto.tasa]);
  const fobSeguro = isNuevo ? (productosNuevos.length ? sumFob : Number((form as any).total_fob) || 0) : sumFob;
  const seguroCalculado = seguroEfectivo(form as any, fobSeguro);
  // Mismos Valores CIF que usa el panel «Cuadre», para el resumen de la pestaña Documentos.
  usePublicarValoresCuadre(isNuevo ? null : exp.id, { totalFob: sumFob, flete: form.flete, seguro: { seguro_modo: (form as any).seguro_modo, seguro_tasa: (form as any).seguro_tasa, seguro: (form as any).seguro }, pesoNeto: form.peso_neto, pesoBruto: form.peso_bruto, bultos: form.cantidad_bultos });


  // Fecha que rige la tasa del expediente (manual o la de creación / hoy para uno nuevo).
  const fechaTasaVigente = (form as any).fecha_tasa_manual
    ? String((form as any).fecha_tasa_manual).slice(0, 10)
    : (!isNuevo && exp?.created_at ? String(exp.created_at).slice(0, 10) : new Date().toISOString().slice(0, 10));

  // Tasa del catálogo para esa fecha (usada en la captura del Expediente nuevo).
  const { data: tasaCatalogoFecha } = useQuery({
    queryKey: ["catalogo_tasas_cambio", fechaTasaVigente],
    enabled: isNuevo,
    queryFn: async () => {
      const { data } = await supabase.from("catalogo_tasas_cambio").select("tasa").eq("fecha", fechaTasaVigente).maybeSingle();
      return data?.tasa != null ? Number(data.tasa) : null;
    },
  });
  const [tasaNuevaInput, setTasaNuevaInput] = useState("");

  // Catálogo de Acuerdos Comerciales (SIGA): el código es la fuente de verdad del AgreementCode.
  const { data: acuerdosComerciales } = useQuery({
    queryKey: ["catalogo_acuerdos", "selector"],
    queryFn: async () => {
      const { data } = await supabase.from("catalogo_acuerdos").select("codigo, nombre").order("codigo");
      return data ?? [];
    },
  });

  // Catálogo de regímenes de Exportación (SIGA), separado del de Importación.
  const { data: regimenesExportacion } = useQuery({
    queryKey: ["catalogo_regimenes", "exportacion"],
    enabled: esExportacion,
    queryFn: async () => {
      const { data } = await supabase
        .from("catalogo_regimenes")
        .select("codigo, nombre")
        .eq("tipo_operacion", "exportacion")
        .order("nombre");
      return data ?? [];
    },
  });

  // Tasa efectiva del expediente: la ya guardada o la del catálogo para la fecha que rige.
  const resolverTasaEfectiva = async (): Promise<number | null> => {
    const directa = Number(exp?.tasa_cambio_usada);
    if (!isNuevo && directa > 0) return directa;
    if (isNuevo && Number(tasaNuevaInput) > 0) return Number(tasaNuevaInput);
    const { data } = await supabase.from("catalogo_tasas_cambio").select("tasa").eq("fecha", fechaTasaVigente).maybeSingle();
    return data?.tasa != null ? Number(data.tasa) : null;
  };

  const exigirTasaOficial = async (payload: any) => {
    const tasaEfectiva = await resolverTasaEfectiva();
    if (!tasaEfectiva || tasaEfectiva <= 0) {
      toast.error("Debes asignar la Tasa Oficial DGA antes de guardar el Expediente.");
      document.getElementById(isNuevo ? "tasa-oficial-nuevo" : "tasa-oficial-captura")?.scrollIntoView({ behavior: "smooth", block: "center" });
      throw new Error("Tasa Oficial DGA requerida");
    }
    payload.tasa_cambio_usada = tasaEfectiva;
    // Si el usuario la capturó aquí (Expediente nuevo), guárdala también en el catálogo del día.
    if (isNuevo && Number(tasaNuevaInput) > 0 && Number(tasaCatalogoFecha) !== Number(tasaNuevaInput)) {
      await supabase
        .from("catalogo_tasas_cambio")
        .upsert({ fecha: fechaTasaVigente, tasa: Number(tasaNuevaInput) }, { onConflict: "fecha" });
      qc.invalidateQueries({ queryKey: ["catalogo_tasas_cambio"] });
    }
  };

  const [vinculoOrden, setVinculoOrden] = useState<{ decision: Extract<DecisionNumeroOrden, { tipo: "vincular" }>; resolver: (aceptado: boolean) => void } | null>(null);
  const save = useMutation({
    mutationFn: async () => {
      const payload: any = { ...form };
      const contValidos = contenedores.filter((c) => c.numero.trim());
      if (contValidos.length) payload.numeros_contenedores = contValidos.map((c) => c.numero.trim()).join(", ");
      delete payload.cliente_id; // el cliente solo cambia con «Corregir cliente»
      if (!payload.tipo_operacion || !payload.tipo_operacion.trim()) payload.tipo_operacion = "Importación";
      if (!payload.fecha_compromiso) payload.fecha_compromiso = null;
      if (!payload.fecha_llegada_real) payload.fecha_llegada_real = null;
      if (!payload.fecha_cargado) payload.fecha_cargado = null;
      if (!payload.fecha_aprobacion_despacho) payload.fecha_aprobacion_despacho = null;
      payload.peso_neto = payload.peso_neto === "" ? null : Number(payload.peso_neto);
      payload.peso_bruto = payload.peso_bruto === "" ? null : Number(payload.peso_bruto);
      payload.cantidad_bultos = payload.cantidad_bultos === "" || payload.cantidad_bultos == null ? null : Number(payload.cantidad_bultos);
      const toNum = (v: any) => (v === "" || v == null ? null : Number(v));
      payload.total_fob = sumFob || 0;
      payload.seguro_modo = modoSeguro(payload.seguro_modo);
      payload.seguro_tasa = payload.seguro_modo === "porcentaje" ? toNum(payload.seguro_tasa) : null;
      payload.seguro = payload.seguro_modo === "porcentaje" || payload.seguro_modo === "sin_seguro" ? seguroEfectivo(payload, payload.total_fob ?? 0) : toNum(payload.seguro);
      payload.flete = toNum(payload.flete);
      payload.otros = toNum(payload.otros);
      payload.total_cif = (payload.total_fob ?? 0) + (payload.seguro ?? 0) + (payload.flete ?? 0) + (payload.otros ?? 0);
      payload.liq_oficial_total = toNum(payload.liq_oficial_total);
      payload.cantidad_despacho = toNum(payload.cantidad_despacho);
      if (!payload.tipo_despacho_aduanero) payload.tipo_despacho_aduanero = null;
      if (!payload.liq_siga_numero) payload.liq_siga_numero = null;
      if (!payload.liq_siga_estado) payload.liq_siga_estado = null;
      if (!payload.liq_siga_pin_pago) payload.liq_siga_pin_pago = null;
      if (!payload.liq_siga_fecha_pago) payload.liq_siga_fecha_pago = null;
      payload.liq_siga_registro_at = localInputToIso(payload.liq_siga_registro_at);
      payload.liq_siga_termino_at = localInputToIso(payload.liq_siga_termino_at);
      payload.liq_siga_fecha_registro = payload.liq_siga_registro_at
        ? isoToLocalInput(payload.liq_siga_registro_at).slice(0, 10)
        : null;
      normalizarPinesPago(payload);
      if (!payload.regimen_aduanero) payload.regimen_aduanero = null;
      if (!payload.acuerdo_comercial) payload.acuerdo_comercial = null;
      if (!payload.acuerdo_codigo) payload.acuerdo_codigo = null;
      // Régimen suspensivo: confirmar antes de poner en cero impuestos capturados.
      if ((payload.regimen_aduanero ?? "") !== (exp.regimen_aduanero ?? "") && !exp.impuestos_override_manual
        && (await esRegimenSuspensivo(payload.regimen_aduanero)) && !(await esRegimenSuspensivo(exp.regimen_aduanero))) {
        const { data: conImp } = await supabase.from("mercancia_items").select("id")
          .eq("expediente_id", exp.id).is("deleted_at", null)
          .or("pct_gravamen.gt.0,pct_isc.gt.0");
        if ((conImp ?? []).length > 0) {
          if (!window.confirm(`El régimen "${payload.regimen_aduanero}" es suspensivo de impuestos. ${conImp!.length} línea(s) de mercancía tienen % Gravamen o % ISC capturados y se pondrán en cero. ¿Continuar?`)) {
            throw new Error("Cambio de régimen cancelado.");
          }
          const { error: eZ } = await supabase.from("mercancia_items")
            .update({ pct_gravamen: 0, pct_isc: 0, aplica_isc: false })
            .in("id", conImp!.map((r: any) => r.id));
          if (eZ) throw eZ;
          qc.invalidateQueries({ queryKey: ["mercancia-items", exp.id] });
        }
      }
      // Congelar la tasa cuando el expediente pasa a despachado o registra resultado oficial DGA.
      if (debeCongelar({ estado: exp.estado, liq_oficial_total: payload.liq_oficial_total, tasa_cambio_congelada: exp.tasa_cambio_congelada })) {
        payload.tasa_cambio_congelada = true;
        if (exp.tasa_cambio_usada != null) payload.tasa_cambio_usada = Number(exp.tasa_cambio_usada);
      }
      // Tasa Oficial DGA obligatoria antes de guardar.
      normalizarCamposExportacion(payload);
      await exigirTasaOficial(payload);
      // Validar que el número VUCE no esté ya usado en otro expediente.
      const vuceChanged = form.numero_vuce && form.numero_vuce !== (exp.numero_vuce ?? "");
      if (vuceChanged) {
        const { data: conflicto } = await supabase
          .from("expedientes")
          .select("id, numero")
          .eq("numero_vuce", form.numero_vuce)
          .neq("id", exp.id)
          .maybeSingle();
        if (conflicto) {
          throw new Error(`El número de permiso "${form.numero_vuce}" ya fue utilizado en el Expediente ${conflicto.numero}.`);
        }
      }
      // Número de una Orden: vincular (con confirmación) o bloquear diciendo cuál Expediente la tiene.
      const numeroEscrito = String(payload.numero ?? "").trim();
      if (numeroEscrito && numeroEscrito !== exp.numero && !(exp as any).orden_id) {
        // lectura-acotada: una Orden por número y, como mucho, su Expediente vinculado.
        const { data: orden } = await supabase.from("ordenes").select("id, numero, estado, cliente_id").eq("numero", numeroEscrito).limit(1).maybeSingle();
        const { data: vinculado } = orden
          ? await supabase.from("expedientes").select("id, numero").eq("orden_id", orden.id).neq("id", exp.id).limit(1).maybeSingle()
          : { data: null };
        const decision = decidirNumeroDeOrden(orden ? { ...orden, numero: orden.numero ?? numeroEscrito } : null, vinculado ?? null, { id: exp.id, cliente_id: exp.cliente_id });
        if (decision.tipo === "bloqueado") throw new Error(decision.mensaje);
        if (decision.tipo === "vincular") {
          const aceptado = await new Promise<boolean>((resolver) => setVinculoOrden({ decision, resolver }));
          setVinculoOrden(null);
          if (!aceptado) throw new Error(VINCULO_ORDEN_CANCELADO);
          payload.orden_id = decision.orden.id;
          payload.numero = decision.orden.numero;
        }
      }
      aplicarObservaciones(payload, payload.numero || exp.numero);
      const envio = exp.estado === "completado" ? payloadGuardadoCompletado(exp as any, payload) : payload;
      const { error } = await supabase.from("expedientes").update(envio).eq("id", exp.id);
      if (error) throw error;
      await supabase.from("expediente_contenedores").delete().eq("expediente_id", exp.id);
      if (contValidos.length) {
        const { error: eCont } = await supabase.from("expediente_contenedores").insert(
          contValidos.map((c, i) => ({
            expediente_id: exp.id,
            item_no: i + 1,
            numero_contenedor: c.numero.trim(),
            sello1: c.sello1.trim() || null,
            sello2: c.sello2.trim() || null,
            tipo_contenedor: c.tipo.trim() || null,
          })),
        );
        if (eCont) throw eCont;
      }
      await guardarFilasServicioAduanero(exp.id, filasServicioAduanero);
      qc.invalidateQueries({ queryKey: ["expediente-servicio-aduanero", exp.id] });
      await supabase.from("auditoria").insert({ entidad: "expedientes", entidad_id: exp.id, accion: "editado" });

    },
    onSuccess: () => {
      ultimoGuardadoPropio.set(exp.id, Date.now());
      toast.success("✓ Cambios guardados");
      {
        const falt = [
          !String(form.numero_dua ?? "").trim() && "Declaración DUA",
          !String(form.numero_igra ?? "").trim() && "Número de despacho",
          !String(form.regimen_aduanero ?? "").trim() && "Régimen Aduanero",
        ].filter(Boolean);
        if (falt.length) toast.warning(`Campos requeridos pendientes en Declaración: ${falt.join(", ")}. Serán obligatorios para pasar a Despachado.`);
      }
      setModoEdicion(false);
      if (nuevo) {
        nav({ to: "/expedientes/$id", params: { id: exp.id }, search: {} });
      }
      qc.invalidateQueries({ queryKey: ["expediente", exp.id] });
      qc.invalidateQueries({ queryKey: ["expediente-contenedores", exp.id] });
      qc.invalidateQueries({ queryKey: ["expediente-servicio-aduanero", exp.id] });

      qc.invalidateQueries({ queryKey: ["expedientes"] });
      qc.invalidateQueries({ queryKey: ["expedientes-hist"] });
    },
    onError: async (e: any) => {
      if (e?.message === "Tasa Oficial DGA requerida") return; // ya se notificó con scroll al campo
      if (e?.message === VINCULO_ORDEN_CANCELADO) return; // el usuario canceló: nada se guardó ni falló
      // Un solo aviso, con la causa real cuando se conoce.
      toast.error(await avisoDuplicadoExpediente(e, form, exp.id) ?? causaGuardadoExpediente(e), { critico: true });
    },
  });

  // Indicador de cambios sin guardar y resultado del último guardado.
  const [base, setBase] = useState<string | null>(null);
  const editorOrigen = useDeclaracionOrigen();
  const editorLiquidacion = useLiquidacionDga();
  useEffect(() => {
    if (!editorLiquidacion || isNuevo) return;
    const editor = { leer: () => form, aplicar: (cambios: CambiosLiquidacion & { numero_igra?: string }) => {
      setForm((f) => ({ ...f, ...cambios }));
      setBase((b) => {
        if (!b) return b;
        const anterior = JSON.parse(b);
        anterior[0] = { ...anterior[0], ...cambios };
        return JSON.stringify(anterior);
      });
    } };
    editorLiquidacion.current = editor;
    return () => { if (editorLiquidacion.current === editor) editorLiquidacion.current = null; };
  }, [editorLiquidacion, isNuevo, form]);
  useEffect(() => {
    if (!editorOrigen || isNuevo) return;
    const editor = { leer: () => form, aplicar: (cambios: import("@/lib/certificado-origen-dga").DeclaracionOrigen) => {
      setForm((f) => ({ ...f, ...cambios }));
      setBase((b) => {
        if (!b) return b;
        const anterior = JSON.parse(b);
        anterior[0] = { ...anterior[0], ...cambios };
        return JSON.stringify(anterior);
      });
    } };
    editorOrigen.current = editor;
    return () => { if (editorOrigen.current === editor) editorOrigen.current = null; };
  }, [editorOrigen, isNuevo, form]);
  // «Aplicar» en Datos detectados guarda en la base: se lleva a la ficha abierta sin pisar borradores.
  const formRef = useRef(form);
  formRef.current = form;
  const baseRef = useRef(base);
  baseRef.current = base;
  useEffect(() => {
    if (isNuevo) return;
    const alAplicar = async (ev: Event) => {
      const det = (ev as CustomEvent<DetalleAutocompletadoAplicado>).detail;
      if (!det || det.expedienteId !== exp.id) return;
      const [{ data: fresco }, { data: contsDb }] = await Promise.all([
        supabase.from("expedientes").select("*").eq("id", exp.id).maybeSingle(),
        det.contenedores > 0
          ? supabase.from("expediente_contenedores").select("*").eq("expediente_id", exp.id).order("item_no")
          : Promise.resolve({ data: null }),
      ]);
      if (!fresco) return;
      const abierto = baseRef.current ? (JSON.parse(baseRef.current)[0] as Record<string, unknown>) : null;
      const cambios = camposAplicadosParaFormulario(formRef.current, abierto, construirFormInicial(fresco, false), det.completados);
      const conts = contsDb
        ? contsDb.map((c: any) => ({ numero: c.numero_contenedor ?? "", sello1: c.sello1 ?? "", sello2: c.sello2 ?? "", tipo: c.tipo_contenedor ?? "" }))
        : null;
      if (Object.keys(cambios).length) setForm((f) => ({ ...f, ...cambios }));
      if (conts) setContenedores(conts);
      setBase((b) => {
        if (!b) return b;
        const anterior = JSON.parse(b);
        anterior[0] = { ...anterior[0], ...cambios };
        if (conts) anterior[1] = conts;
        return JSON.stringify(anterior);
      });
    };
    window.addEventListener(EVENTO_AUTOCOMPLETADO_APLICADO, alAplicar);
    return () => window.removeEventListener(EVENTO_AUTOCOMPLETADO_APLICADO, alAplicar);
  }, [exp?.id, isNuevo]);
  const [estadoGuardado, setEstadoGuardado] = useState<null | "ok" | "error">(null);
  const snapshot = JSON.stringify([form, contenedores, filasServicioAduanero]);
  useEffect(() => {
    if (modoEdicion && !isNuevo) setBase((b) => b ?? snapshot);
    if (!modoEdicion) setBase(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [modoEdicion, isNuevo]);
  const hayCambios = editable && !isNuevo && base !== null && base !== snapshot;
  const hayCambiosCif = useMemo(() => {
    if (!hayCambios || !base) return false;
    const [anterior] = JSON.parse(base) as [Record<string, unknown> | undefined];
    return hayCambiosValoresCif(anterior, form);
  }, [base, form, hayCambios]);
  // «Producto correcto» (Rectificación técnica): en un Expediente ya creado se guarda solo al salir del
  // campo, con un UPDATE de esa única columna y sin pulsar Editar. En Nuevo se guarda con «Crear Expediente».
  const { data: rolesProducto } = useMyRoles();
  const autoguardaProducto = autoguardaProductoCorrecto(isNuevo, rolesProducto);
  const productoGuardado = useRef<string>(exp?.producto_correcto_rectificacion ?? "");
  const productoSeq = useRef(0);
  const [estadoProducto, setEstadoProducto] = useState<"idle" | "guardando" | "ok" | "error">("idle");
  useEffect(() => {
    productoGuardado.current = exp?.producto_correcto_rectificacion ?? "";
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, exp?.producto_correcto_rectificacion]);
  useEffect(() => { setEstadoProducto("idle"); }, [id]);
  const guardarProductoCorrecto = async () => {
    if (!autoguardaProducto) return;
    const { cambia, valor } = cambioProductoCorrecto(formRef.current?.producto_correcto_rectificacion ?? form.producto_correcto_rectificacion, productoGuardado.current);
    if (valor !== form.producto_correcto_rectificacion) set("producto_correcto_rectificacion", valor);
    if (!cambia) return;
    const seq = ++productoSeq.current;
    setEstadoProducto("guardando");
    const { data, error } = await supabase.from("expedientes").update({ producto_correcto_rectificacion: valor }).eq("id", id).select("id");
    if (error || !data?.length) {
      if (seq === productoSeq.current) setEstadoProducto("error");
      return;
    }
    productoGuardado.current = valor;
    // Mantener coherentes la referencia del modo Editar y los datos ya cargados, sin recargar la ficha.
    setBase((b) => {
      if (!b) return b;
      const anterior = JSON.parse(b);
      anterior[0] = { ...anterior[0], producto_correcto_rectificacion: valor };
      return JSON.stringify(anterior);
    });
    qc.setQueryData(["expediente", id], (old: any) => (old ? { ...old, producto_correcto_rectificacion: valor } : old));
    if (seq === productoSeq.current) setEstadoProducto("ok");
  };
  useEffect(() => {
    if (hayCambios && estadoGuardado === "ok") setEstadoGuardado(null);
  }, [hayCambios, estadoGuardado]);
  useEffect(() => {
    if (save.isSuccess) {
      setEstadoGuardado("ok");
      const t = setTimeout(() => setEstadoGuardado(null), 4000);
      return () => clearTimeout(t);
    }
    if (save.isError) {
      // El aviso con la causa lo muestra `onError`; cancelar la vinculación no es un fallo.
      if (String((save.error as any)?.message ?? "") === VINCULO_ORDEN_CANCELADO) return;
      setEstadoGuardado("error");
      const t = setTimeout(() => setEstadoGuardado(null), 6000);
      return () => clearTimeout(t);
    }
  }, [save.isSuccess, save.isError, save.submittedAt]);



  // Creación de un Expediente nuevo (id === "nuevo").
  const crear = useMutation({
    mutationFn: async () => {
      const payload: any = { ...form };
      const contValidos = contenedores.filter((c) => c.numero.trim());
      if (!payload.numero) delete payload.numero; // numeración automática
      if (!payload.fecha_compromiso) payload.fecha_compromiso = null;
      if (!payload.tipo_operacion || !payload.tipo_operacion.trim()) payload.tipo_operacion = "Importación";
      if (!payload.fecha_llegada_real) payload.fecha_llegada_real = null;
      if (!payload.fecha_cargado) payload.fecha_cargado = null;
      if (!payload.cliente_id) payload.cliente_id = null;
      const toNum = (v: any) => (v === "" || v == null ? null : Number(v));
      payload.peso_neto = toNum(payload.peso_neto);
      payload.peso_bruto = toNum(payload.peso_bruto);
      payload.cantidad_bultos = toNum(payload.cantidad_bultos);
      payload.total_fob = productosNuevos.length ? sumFob : toNum(payload.total_fob);
      payload.seguro_modo = modoSeguro(payload.seguro_modo);
      payload.seguro_tasa = payload.seguro_modo === "porcentaje" ? toNum(payload.seguro_tasa) : null;
      payload.seguro = payload.seguro_modo === "porcentaje" || payload.seguro_modo === "sin_seguro" ? seguroEfectivo(payload, payload.total_fob ?? 0) : toNum(payload.seguro);
      payload.flete = toNum(payload.flete);
      payload.otros = toNum(payload.otros);
      payload.total_cif = (payload.total_fob ?? 0) + (payload.seguro ?? 0) + (payload.flete ?? 0) + (payload.otros ?? 0);
      payload.liq_oficial_total = toNum(payload.liq_oficial_total);
      payload.cantidad_despacho = toNum(payload.cantidad_despacho);
      if (!payload.tipo_despacho_aduanero) payload.tipo_despacho_aduanero = null;
      if (!payload.liq_siga_numero) payload.liq_siga_numero = null;
      if (!payload.liq_siga_estado) payload.liq_siga_estado = null;
      if (!payload.liq_siga_pin_pago) payload.liq_siga_pin_pago = null;
      if (!payload.liq_siga_fecha_pago) payload.liq_siga_fecha_pago = null;
      payload.liq_siga_registro_at = localInputToIso(payload.liq_siga_registro_at);
      payload.liq_siga_termino_at = localInputToIso(payload.liq_siga_termino_at);
      payload.liq_siga_fecha_registro = payload.liq_siga_registro_at
        ? isoToLocalInput(payload.liq_siga_registro_at).slice(0, 10)
        : null;
      normalizarPinesPago(payload);
      if (!payload.regimen_aduanero) payload.regimen_aduanero = null;
      if (!payload.acuerdo_comercial) payload.acuerdo_comercial = null;
      if (!payload.acuerdo_codigo) payload.acuerdo_codigo = null;
      if (contValidos.length) payload.numeros_contenedores = contValidos.map((c) => c.numero.trim()).join(", ");

      // Tasa Oficial DGA obligatoria antes de crear.
      normalizarCamposExportacion(payload);
      await exigirTasaOficial(payload);
      if (payload.numero_vuce) {
        const { data: conflicto } = await supabase
          .from("expedientes")
          .select("id, numero")
          .eq("numero_vuce", payload.numero_vuce)
          .maybeSingle();
        if (conflicto) {
          throw new Error(`El número de permiso "${payload.numero_vuce}" ya fue utilizado en el Expediente ${conflicto.numero}.`);
        }
      }

      aplicarObservaciones(payload, payload.numero);
      const { data, error } = await supabase.from("expedientes").insert(payload).select().single();
      if (error) throw error;
      if (!estructuraVacia(payload.observaciones_estructura) && data?.numero && !payload.numero) {
        const obs = aplicarObservaciones({ ...payload }, data.numero).observaciones;
        await supabase.from("expedientes").update({ observaciones: obs }).eq("id", data.id);
      }

      if (productosNuevos.length) {
        const { error: eProd } = await supabase.from("mercancia_items").insert(
          productosNuevos.map((p: any, i: number) => {
            const { id: _localId, item_no: _no, codigo_sugerido_ia: _sugeridoIa, codigo_producto_documento: _codigoDocumento, ...resto } = p;
            return { ...resto, expediente_id: data.id, item_no: i + 1 };
          }),
        );
        if (eProd) throw eProd;
      }


      if (contValidos.length) {
        await supabase.from("expediente_contenedores").insert(
          contValidos.map((c, i) => ({
            expediente_id: data.id,
            item_no: i + 1,
            numero_contenedor: c.numero.trim(),
            sello1: c.sello1.trim() || null,
            sello2: c.sello2.trim() || null,
            tipo_contenedor: c.tipo.trim() || null,
          })),
        );
      }
      await guardarFilasServicioAduanero(data.id, filasServicioAduanero);
      await supabase.from("auditoria").insert({ entidad: "expedientes", entidad_id: data.id, accion: "creado" });
      if (correoOrigen) {
        // Adjuntos del correo: quedan cargados en su casilla de Documentos (los no reconocidos, en «Otro»).
        const { data: sol, error: errorSol } = await supabase.from("solicitudes_correo").select("adjuntos, remitente, remitente_correo, asunto, destinatarios, cc, id_hilo").eq("id", correoOrigen).single();
        if (errorSol) throw errorSol;
        const adjuntosCorreo = deduplicarAdjuntosCorreo(((Array.isArray(sol?.adjuntos) ? sol.adjuntos : []) as { nombre: string; tipo: string; storage_path: string }[]).filter((a) => a?.storage_path));
        // Ya vinculados (reintento tras un error parcial): no se duplican ni se renumeran.
        const { data: yaVinculados } = await supabase.from("documentos").select("storage_path, observaciones").eq("expediente_id", data.id);
        const rutasVinculadas = new Set((yaVinculados ?? []).map((d) => d.storage_path));
        const origenVinculado = new Set((yaVinculados ?? []).map((d) => d.observaciones));
        const hoy = new Date().toISOString().slice(0, 10);
        // Carga estricta (ajuste de Administración): sin copias de respaldo en «Otros»; si no se puede leer, comportamiento actual.
        const { data: ajusteCarga } = await supabase.from("system_settings").select("value").eq("key", CARGA_ESTRICTA_CORREO_KEY).maybeSingle();
        const cargaEstricta = cargaEstrictaActiva(ajusteCarga?.value);
        for (const grupo of agruparAdjuntosCorreo(adjuntosACargar(adjuntosCorreo, cargaEstricta))) {
          const pendientes = grupo.filter((a) => !rutasVinculadas.has(a.storage_path) && !origenVinculado.has(`Adjunto de correo: ${a.nombre}`.slice(0, 500)));
          if (!pendientes.length) continue;
          const a = grupo[0];
          if (grupo.length > 1 && pendientes.length === grupo.length) {
            // Mismo tipo repetido: un solo PDF con las páginas en orden de llegada; los originales quedan como respaldo en «Otro».
            const archivos: { bytes: Uint8Array; mime: string }[] = [];
            for (const x of grupo) {
              const { data: blob, error } = await supabase.storage.from("documentos").download(x.storage_path);
              if (error || !blob) throw new Error(`No se pudo leer ${x.nombre} para unirlo: ${error?.message ?? "sin contenido"}`);
              archivos.push({ bytes: new Uint8Array(await blob.arrayBuffer()), mime: blob.type || (/\.png$/i.test(x.nombre) ? "image/png" : /\.jpe?g$/i.test(x.nombre) ? "image/jpeg" : "application/pdf") });
            }
            const unido = (await optimizarDocumento(await unirArchivosPdf(archivos), "application/pdf")).bytes;
            const codigo = await siguienteCodigoSiga(data.id, prefijoSiga(a.tipo));
            const rutaUnida = `${data.id}/${Date.now()}_${nombreUnido(nombreDocumentoSiga(codigo, a.tipo, a.nombre), grupo.length)}`;
            const { error: errorSubida } = await supabase.storage.from("documentos").upload(rutaUnida, new Blob([unido as BlobPart], { type: "application/pdf" }), { contentType: "application/pdf" });
            if (errorSubida) throw new Error(`No se pudo guardar el PDF unido de ${a.tipo}: ${errorSubida.message}`);
            const { error: errorUnido } = await supabase.from("documentos").insert({
              expediente_id: data.id, tipo: a.tipo, storage_path: rutaUnida, estado: "recibido", codigo_siga: codigo, fecha_recepcion: hoy,
              observaciones: `Adjuntos de correo unidos (${grupo.length}): ${grupo.map((x) => x.nombre).join(", ")}`.slice(0, 500),
            });
            if (errorUnido) throw new Error(`No se pudo vincular el PDF unido de ${a.tipo}: ${errorUnido.message}`);
            // Con carga estricta las piezas quedan solo en el correo de origen («Ver partes»).
            if (!cargaEstricta) for (const x of grupo) {
              const { error: errorOriginal } = await supabase.from("documentos").insert({
                expediente_id: data.id, tipo: "Otro", storage_path: x.storage_path, estado: "recibido", codigo_siga: null, fecha_recepcion: hoy,
                observaciones: `${etiquetaOriginalIncluido(codigo)} · ${x.nombre}`.slice(0, 500),
              });
              if (errorOriginal) throw new Error(`No se pudo guardar el original ${x.nombre}: ${errorOriginal.message}`);
            }
            continue;
          }
          for (const a of pendientes) {
            const codigo = await siguienteCodigoSiga(data.id, prefijoSiga(a.tipo));
            let ruta = a.storage_path;
            const rutaNueva = `${data.id}/${Date.now()}_${nombreDocumentoSiga(codigo, a.tipo, a.nombre)}`;
            const { error: errorCopia } = await supabase.storage.from("documentos").copy(a.storage_path, rutaNueva);
            if (!errorCopia) ruta = rutaNueva;
            const { error: errorDocumento } = await supabase.from("documentos").insert({
              expediente_id: data.id, tipo: a.tipo || "Otro", storage_path: ruta, estado: "recibido",
              codigo_siga: codigo, fecha_recepcion: hoy,
              observaciones: `Adjunto de correo: ${a.nombre}`.slice(0, 500),
            });
            if (errorDocumento) throw new Error(`No se pudo vincular ${a.nombre}: ${errorDocumento.message}`);
          }
        }
        const { error: errorConfirmacion } = await supabase.from("solicitudes_correo").update({ estado: "confirmada", expediente_id: data.id }).eq("id", correoOrigen).eq("estado", "pendiente");
        if (errorConfirmacion) throw errorConfirmacion;
        qc.invalidateQueries({ queryKey: ["solicitudes-correo"] });
        // Correo de confirmación: queda en la cola de pendientes; el script externo lo envía respondiendo en el hilo original del cliente.
        let nombreCliente: string | null = null;
        if (data.cliente_id) {
          const { data: cli } = await supabase.from("clientes").select("nombre").eq("id", data.cliente_id).maybeSingle();
          nombreCliente = cli?.nombre ?? null;
        }
        const datosCorreo = {
          numero: data.numero, cliente: nombreCliente, eta: data.fecha_compromiso, descripcion: data.descripcion_mercancia,
          remitente: sol.remitente_correo ?? sol.remitente, asunto: sol.asunto,
          destinatarios: sol.destinatarios, cc: sol.cc,
        };
        const contenido = confirmacionPendienteSolicitud(datosCorreo);
        const { error: errorCola } = await supabase.from("confirmaciones_correo").insert({
          solicitud_correo_id: correoOrigen, expediente_id: data.id, id_hilo: (sol as any).id_hilo ?? null,
          para: contenido.para, cc: contenido.cc || null, asunto: contenido.asunto, cuerpo: contenido.cuerpo, estado: "borrador",
        });
        if (errorCola) throw new Error(`Expediente creado, pero no se pudo preparar el borrador de confirmación: ${errorCola.message}`);
        qc.invalidateQueries({ queryKey: ["confirmacion-correo", data.id] });
        return { ...data, correoConfirmacionPendiente: true, correoFaltantes: faltantesConfirmacion(datosCorreo) };
      }
      return data;

    },
    onSuccess: (row: any) => {
      qc.invalidateQueries({ queryKey: ["expedientes"] });
      qc.invalidateQueries({ queryKey: ["expedientes-hist"] });
      toast.success(`Expediente ${row.numero} creado`);
      if (row.correoConfirmacionPendiente) {
        toast.info("Borrador de confirmación listo para revisar en el Expediente — no se ha enviado nada", { duration: 10000 });
        if (row.correoFaltantes?.length) toast.warning(`La confirmación quedó con datos por completar: ${row.correoFaltantes.join(", ")}`);
      }
      nav({ to: "/expedientes/$id", params: { id: row.id }, search: { nuevo: "1", solicitud: "" } });
    },
    onError: async (e: any) => {
      if (e?.message === "Tasa Oficial DGA requerida") return; // ya se notificó con scroll al campo
      if (esFalloNumeracionAutomatica(e)) {
        // No bloquear: mostrar el campo con un número sugerido; el guardado sigue validando duplicados.
        let sugerido = "";
        try {
          const [exps, ords, cots] = await Promise.all([
            supabase.from("expedientes").select("numero, created_at").order("created_at", { ascending: false }).limit(1000),
            supabase.from("ordenes").select("numero").limit(1000),
            supabase.from("cotizaciones").select("numero").limit(1000),
          ]);
          sugerido = sugerirNumeroExpediente(exps.data ?? [], [...(ords.data ?? []), ...(cots.data ?? [])].map((r) => r.numero));
        } catch { /* sin sugerencia: el campo queda vacío para escribirlo */ }
        setNumeroRespaldo(true);
        setForm((f) => (String(f.numero ?? "").trim() ? f : { ...f, numero: sugerido }));
        setCamposFaltantes((prev) => new Set(prev).add("req-numero"));
        toast.error(AVISO_NUMERO_RESPALDO, { critico: true });
        setTimeout(() => document.getElementById("req-numero")?.scrollIntoView({ behavior: "smooth", block: "center" }), 50);
        return;
      }
      toast.error(await avisoDuplicadoExpediente(e, form) ?? e.message, { critico: true });
    },
  });

  const hasSolicitud = !isNuevo && !!(exp.solicitud_id || exp.tipo_operacion || exp.tipo_carga || exp.contacto_solicitud);

  // Campos obligatorios para poder crear el Expediente.
  const lleno = (v: any) => String(v ?? "").trim() !== "";
  const OBLIGATORIOS: Array<{ id: string; ok: boolean }> = [
    { id: "req-tipo_carga", ok: lleno(form.tipo_carga) },
    { id: "req-cliente_id", ok: lleno(form.cliente_id) },
    { id: "req-suplidor", ok: esExportacion || lleno(form.suplidor) },
    { id: "req-bl_awb", ok: lleno(form.bl_awb) },
    { id: "req-factura_comercial", ok: lleno(form.factura_comercial) },
    { id: "req-puerto_arribo", ok: lleno(form.puerto_arribo) },
    { id: "req-area_aduanera", ok: lleno(form.area_aduanera) },
    { id: "req-regimen_aduanero", ok: lleno(form.regimen_aduanero) },
    { id: "req-mercancia", ok: productosNuevos.length > 0 },
    { id: "req-flete", ok: lleno(form.flete) },
    { id: "req-seguro", ok: seguroDefinido(form as any) },
  ];
  const limpiarFaltante = (id: string) =>
    setCamposFaltantes((prev) => {
      if (!prev.has(id)) return prev;
      const s = new Set(prev);
      s.delete(id);
      return s;
    });
  const intentarCrear = () => {
    const faltantes = OBLIGATORIOS.filter((o) => !o.ok);
    if (faltantes.length > 0) {
      setCamposFaltantes(new Set(faltantes.map((f) => f.id)));
      toast.error("Completa los campos obligatorios antes de crear el Expediente");
      const el = typeof document !== "undefined" ? document.getElementById(faltantes[0].id) : null;
      if (el) {
        el.scrollIntoView({ behavior: "smooth", block: "center" });
        (el.querySelector("input, button, textarea") as HTMLElement | null)?.focus?.();
      }
      return;
    }
    setCamposFaltantes(new Set());
    crear.mutate();
  };

  useEditorExpediente(hayCambios, save.isPending, () => save.mutateAsync(), undefined, () => {
    if (baseRef.current) {
      const [formGuardado, contenedoresGuardados, serviciosGuardados] = JSON.parse(baseRef.current);
      setForm(formGuardado);
      setContenedores(contenedoresGuardados);
      setFilasServicioAduanero(serviciosGuardados);
    }
    setEstadoGuardado(null);
  }, hayCambiosCif);

  // Publica el estado de guardado para los botones del panel superior fijo.
  useEffect(() => {
    if (isNuevo) return;
    publicarEstadoGuardado({ hayCambios, editable, puedeEditar: canEdit && !modoEdicion, pendiente: save.isPending, estado: estadoGuardado });
  }, [isNuevo, hayCambios, editable, canEdit, modoEdicion, save.isPending, estadoGuardado]);
  useEffect(() => () => publicarEstadoGuardado(null), []);
  useEffect(() => {
    if (isNuevo) return;
    const onEdit = () => setModoEdicion(true);
    const onCancel = () => setModoEdicion(false);
    window.addEventListener("exp-editar", onEdit);
    window.addEventListener("exp-cancelar-edicion", onCancel);
    return () => { window.removeEventListener("exp-editar", onEdit); window.removeEventListener("exp-cancelar-edicion", onCancel); };
  });

  const BotonesAccion = () => !isNuevo || !nuevoAccionesHost ? null : createPortal(
    <>
      <Button size="sm" variant="outline" onClick={() => nav({ to: "/expedientes" })}>Cancelar</Button>
      <Button size="sm" onClick={intentarCrear} disabled={crear.isPending}>
        <Check className="h-4 w-4 mr-1" /><span key={crear.isPending ? "p" : "i"}>{crear.isPending ? "Creando…" : "Crear Expediente"}</span>
      </Button>
    </>, nuevoAccionesHost
  );

  return (
    <div className={compacto ? "space-y-3" : "space-y-5"}>
      <BotonesAccion />
      <AlertDialog open={!!vinculoOrden} onOpenChange={(abierto) => { if (!abierto) vinculoOrden?.resolver(false); }}>
        <AlertDialogContent data-vinculo-orden>
          <AlertDialogHeader>
            <AlertDialogTitle>Número de una Orden de Compras</AlertDialogTitle>
            <AlertDialogDescription>
              {vinculoOrden?.decision.pregunta}
              {vinculoOrden?.decision.avisoCliente ? <span className="mt-1 block font-medium text-destructive">{vinculoOrden.decision.avisoCliente}</span> : null}
              <span className="mt-1 block">Al vincular, el Expediente toma el número de la Orden y queda anotado en Auditoría.</span>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel onClick={() => vinculoOrden?.resolver(false)}>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={() => vinculoOrden?.resolver(true)}>Vincular</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      {inspeccionHost && createPortal(
        <TipoInspeccionSelector header value={form.canal_riesgo} onChange={(v) => set("canal_riesgo", v)} disabled={!editable} />,
        inspeccionHost,
      )}

      {hasSolicitud && (
        <Section tarjetaCampos columnas={6} lectura={!editable} id="datos-solicitud-original" className="bg-muted/30 border-dashed" compacto={compacto} abiertoExterno={solicitudOriginalAbierta} onAlternarExterno={onAlternarSolicitudOriginal} title={
          <span className="flex items-center justify-between gap-3">
            <span>Datos de la Solicitud Original</span>
            {exp.solicitudes?.numero && exp.solicitud_id && (
              <Link to="/solicitudes/$id" params={{ id: exp.solicitud_id }} className="text-xs font-normal text-primary underline" onClick={(e) => e.stopPropagation()}>
                {exp.solicitudes.numero} ↗
              </Link>
            )}
          </span>
        } subtitle="Referencia conservada al momento de la conversión. Tipo de operación, tipo de carga y contacto son editables con el botón &quot;Editar&quot;.">
            <Field label="Tipo de operación" value={form.tipo_operacion} onChange={(v) => set("tipo_operacion", v)} disabled={!editable} />
            {!editable
              ? <ReadOnlyField label="Tipo de carga" value={form.tipo_carga} />
              : <CatalogoAutocomplete tabla="catalogo_tipos_carga" label="Tipo de carga" value={form.tipo_carga} onChange={(v) => set("tipo_carga", v)} placeholder="Escribe o selecciona…" />}
            <ReadOnlyField label="Origen" value={exp.pais_origen} />
            <ReadOnlyField label="Incoterm" value={exp.incoterm} />
            <AutoField className="tc-doble" label="Contacto" value={form.contacto_solicitud} onChange={(v) => set("contacto_solicitud", v)} suggestion={(exp as any)?.clientes?.contacto ? [(exp as any).clientes.contacto] : []} disabled={!editable} />
        </Section>
      )}

      <Section tarjetaCampos lectura={!editable} id="informacion-general" title="1. Información general" subtitle="Identificación y logística base del expediente" compacto={compacto} inicialAbierto={compacto} abiertoExterno={compacto ? informacionGeneralAbierta : undefined} onAlternarExterno={compacto ? onAlternarInformacionGeneral : undefined}>
        {isNuevo ? (
          <>
            {numeroRespaldo && (
              <div className="tc-celda">
                <Field label="Número de Expediente" value={form.numero} onChange={(v) => { set("numero", v); limpiarFaltante("req-numero"); }} req fieldId="req-numero" highlight={camposFaltantes.has("req-numero")} className="[&_input]:text-brand-red [&_input]:font-bold" />
                <p className="text-[11px] leading-tight text-muted-foreground">No se pudo asignar el número automático. Revisa el número sugerido y pulsa Crear; si ya existe, se te avisará.</p>
              </div>
            )}
            <div className={cn("tc-campo tc-campo-texto", camposFaltantes.has("req-cliente_id") && "ring-2 ring-destructive rounded-md p-2 -m-2")} id="req-cliente_id">
              <Label><ReqMark />Cliente</Label>
              <Select value={form.cliente_id || undefined} onValueChange={(v) => { set("cliente_id", v); if (v) setClienteExtraidoSinMatch(null); limpiarFaltante("req-cliente_id"); }}>
                <SelectTrigger><SelectValue placeholder="Selecciona cliente" /></SelectTrigger>
                <SelectContent>
                  {(clientesLite ?? []).map((c: any) => <SelectItem key={c.id} value={c.id}>{c.nombre}</SelectItem>)}
                </SelectContent>
              </Select>
              {form.cliente_id && (() => {
                const c = (clientesLite ?? []).find((cl: any) => cl.id === form.cliente_id);
                if (!c) return null;
                return (
                  <div className="mt-1.5 rounded-md border bg-muted/30 px-3 py-2 text-xs space-y-0.5">
                    {c.registrado_proindustria && (
                      <div className="font-semibold text-emerald-700">Empresa registrada en PROINDUSTRIA — revisar qué partidas califican para ITBIS 9%.</div>
                    )}
                    <div><span className="text-muted-foreground">RNC:</span> {c.rnc ?? "—"}</div>
                    <div><span className="text-muted-foreground">Contacto:</span> {c.contacto ?? "—"}</div>
                    <div><span className="text-muted-foreground">Email:</span> {c.email ?? "—"}</div>
                    <div><span className="text-muted-foreground">Teléfono:</span> {c.telefono ?? "—"}</div>
                    <div><span className="text-muted-foreground">Dirección:</span> {c.direccion ?? "—"}</div>
                  </div>
                );
              })()}
              {isNuevo && <ConfirmarClienteCorreo decision={decisionClienteCorreo} value={form.cliente_id || null} onElegir={(v) => { set("cliente_id", v); setClienteExtraidoSinMatch(null); limpiarFaltante("req-cliente_id"); }} className="mt-1" />}
              {clienteExtraidoSinMatch && !form.cliente_id && (
                <div className="text-xs text-warning-foreground mt-1 space-y-1">
                  <p>El documento indica "{clienteExtraidoSinMatch}" — {clientesProbables.length ? 'coincidencia probable:' : 'no se encontró un cliente registrado con ese nombre, selecciónalo manualmente.'}</p>
                  {clientesProbables.map(c => (
                    <Button key={c.id} type="button" variant="outline" size="sm" className="max-w-full h-auto whitespace-normal text-left" onClick={() => { set('cliente_id', c.id); setClienteExtraidoSinMatch(null); limpiarFaltante('req-cliente_id'); }}>
                      <Check className="h-3 w-3 shrink-0 mr-1" />{c.nombre}
                    </Button>
                  ))}
                </div>
              )}
            </div>
            <div className="tc-campo tc-campo-texto">
              <Label className="flex min-h-4 items-center"><ReqMark />Tipo de operación</Label>
              <Select value={form.tipo_operacion || "Importación"} onValueChange={(v) => set("tipo_operacion", v)} disabled={!editable}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="Importación">Importación</SelectItem>
                  <SelectItem value="Exportación">Exportación</SelectItem>
                  <SelectItem value="Otros">Otros</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className={cn("tc-campo tc-campo-texto", camposFaltantes.has("req-tipo_carga") && "ring-2 ring-destructive rounded-md p-2 -m-2", tipoCargaSugerido && "ring-2 ring-warning rounded-md p-2 -m-2")} id="req-tipo_carga">
              <Label className="flex min-h-4 items-center gap-1.5"><span><ReqMark />Tipo de carga</span>
                {tipoCargaSugerido && (
                  <span className="inline-flex items-center gap-1 rounded-full border border-warning bg-warning/10 px-1.5 py-0 text-[10px] font-medium text-warning-foreground" title="Valor inferido por la IA a partir del documento — confírmalo antes de guardar">
                    <AlertTriangle className="h-3 w-3" /> Sugerido por IA — confirmar
                  </span>
                )}
              </Label>
              <CatalogoAutocomplete tabla="catalogo_tipos_carga" value={form.tipo_carga} onChange={(v) => { set("tipo_carga", v); limpiarFaltante("req-tipo_carga"); setTipoCargaSugerido(false); }} placeholder="Escribe o selecciona…" />
            </div>
            <AutoField label="Contacto" value={form.contacto_solicitud} onChange={(v) => set("contacto_solicitud", v)} suggestion={sugContactoCliente} />
          </>
        ) : (
          <Field label="Número / ID" value={form.numero} onChange={(v) => set("numero", v)} disabled={!editable} className="[&_input]:text-brand-red [&_input]:font-bold [&_input:disabled]:opacity-100 tc-id" />
        )}
        <Field label="BL / AWB / Guía" labelExtra={!isNuevo ? <EtiquetaAutoOperativo exp={exp} campo="bl_awb" valor={form.bl_awb} /> : undefined} value={form.bl_awb} onChange={(v) => { set("bl_awb", v); limpiarFaltante("req-bl_awb"); }} disabled={!editable} req fieldId="req-bl_awb" highlight={camposFaltantes.has("req-bl_awb")} />
        <AutoField label="Medio de transporte" labelExtra={!isNuevo ? <EtiquetaAutoOperativo exp={exp} campo="medio_transporte" valor={form.medio_transporte} /> : undefined} value={form.medio_transporte} onChange={(v) => set("medio_transporte", v)} suggestion={sug.medio_transporte ?? []} disabled={!editable} />
        <AutoField label="Naviera" labelExtra={!isNuevo ? <EtiquetaAutoOperativo exp={exp} campo="naviera" valor={form.naviera} /> : undefined} value={form.naviera} onChange={(v) => set("naviera", v)} suggestion={sug.naviera ?? []} disabled={!editable} />
        <Field label="Fecha de Cargado" labelExtra={!isNuevo ? <EtiquetaAutoOperativo exp={exp} campo="fecha_cargado" valor={form.fecha_cargado} /> : undefined} value={form.fecha_cargado} onChange={(v) => set("fecha_cargado", v)} type="date" disabled={!editable} />
        <Field label="Fecha Estimada de Llegada (ETA)" value={form.fecha_compromiso} onChange={(v) => set("fecha_compromiso", v)} type="date" disabled={!editable} />
        <div className="tc-celda">
          <Field label="Fecha de Llegada Real" value={form.fecha_llegada_real} onChange={(v) => set("fecha_llegada_real", v)} type="date" disabled={!editable} req labelExtra={<AyudaCampo nombre="Información de la fecha de llegada real">Se llena cuando el embarque ya arribó de verdad — a partir de esta fecha corre el plazo legal de presentación (5 días hábiles).</AyudaCampo>} />
          {!isNuevo && <EtiquetaAutoSiga exp={exp} campo="fecha_llegada_real" valor={form.fecha_llegada_real} />}
          {!isNuevo && exp?.siga_fecha_llegada && String(form.fecha_llegada_real ?? "") === new Date(exp.siga_fecha_llegada).toLocaleDateString("en-CA", { timeZone: "America/Santo_Domingo" }) && (
            <p className="text-[11px] leading-tight text-muted-foreground">Hora según SIGA: {new Date(exp.siga_fecha_llegada).toLocaleTimeString("es-DO", { timeZone: "America/Santo_Domingo", hour: "2-digit", minute: "2-digit" })}</p>
          )}
        </div>
        {!isNuevo && <DatosSigaBlock form={form} set={(k, v) => set(k as any, v)} exp={exp} disabled={!editable} />}
      </Section>
      {!isNuevo && <EndosoSection expedienteId={id} clienteOriginal={exp?.clientes ? { id: exp.cliente_id, nombre: exp.clientes.nombre } : null} editable={canEdit} solicitudApertura={solicitudEndoso} />}

      <Section tarjetaCampos lectura={!editable} id="datos-importacion" title={esExportacion ? "2. Datos de la operación" : "2. Datos de importación"} subtitle={esExportacion ? "Origen de la mercancía y términos comerciales" : "Origen, proveedor y términos comerciales"}>
        {!esExportacion && (
          <>
            <div className={cn("tc-campo tc-campo-texto", camposFaltantes.has("req-suplidor") && "ring-2 ring-destructive rounded-md p-2 -m-2")} id="req-suplidor">
              <div className="flex min-w-0 flex-wrap items-center justify-between gap-2">
                <Label className="flex flex-wrap items-center"><ReqMark />Exportador / Suplidor{!isNuevo && <EtiquetaAutoOperativo exp={exp} campo="suplidor" valor={form.suplidor} />}</Label>
                {editable && (
                  <TerceroExtranjeroPicker
                    onSelect={(t) => { setForm((f) => ({ ...f, ...camposProveedorCatalogo(t) })); limpiarFaltante("req-suplidor"); }}
                  />
                )}
              </div>
              {!editable ? <SuplidorLectura expedienteId={isNuevo ? null : id} suplidor={form.suplidor} /> : <Input value={form.suplidor} onChange={(e) => { set("suplidor", e.target.value); limpiarFaltante("req-suplidor"); }} placeholder="Nombre del exportador/suplidor" disabled={!editable} />}
            </div>
            <div className="tc-campo tc-campo-texto">
              <Label>TID del exportador/suplidor</Label>
              {!editable ? <ValorLectura>{form.suplidor_rnc || "—"}</ValorLectura> : <Input value={form.suplidor_rnc ?? ""} onChange={(e) => set("suplidor_rnc", e.target.value)} placeholder="TID del exportador/suplidor" disabled={!editable} />}
            </div>
          </>
        )}
        <div className="tc-campo tc-campo-texto">
          <Label className="flex flex-wrap items-center"><ReqMark />País de origen{!isNuevo && <EtiquetaAutoOperativo exp={exp} campo="pais_origen" valor={form.pais_origen} />}</Label>
          {!editable ? <ValorLectura>{form.pais_origen || "—"}</ValorLectura> : <DgaCombobox
            table="dga_paises"
            value={form.pais_origen}
            codigo={form.pais_origen_codigo}
            onChange={(nombre, codigo) => setForm((f) => ({ ...f, pais_origen: nombre, pais_origen_codigo: codigo }))}
            placeholder="Selecciona país (catálogo DGA)"
            disabled={!editable}
          />}
          {form.pais_origen && !form.pais_origen_codigo && (
            <span className="text-[11px] text-amber-700">Sin código DGA: selecciona el país del catálogo para el XML.</span>
          )}
        </div>
        <div className="tc-campo tc-campo-texto">
          <Label className="flex flex-wrap items-center">País de procedencia{!isNuevo && <EtiquetaAutoOperativo exp={exp} campo="pais_procedencia" valor={form.pais_procedencia} />}</Label>
          {!editable ? <ValorLectura>{form.pais_procedencia || "—"}</ValorLectura> : <DgaCombobox
            table="dga_paises"
            value={form.pais_procedencia}
            codigo={form.pais_procedencia_codigo}
            onChange={(nombre, codigo) => setForm((f) => ({ ...f, pais_procedencia: nombre, pais_procedencia_codigo: codigo }))}
            placeholder="Selecciona país (catálogo DGA)"
            disabled={!editable}
          />}
          {form.pais_procedencia && !form.pais_procedencia_codigo && (
            <span className="text-[11px] text-amber-700">Sin código DGA: selecciona el país del catálogo para el XML.</span>
          )}
        </div>

        {!editable ? <CampoTarjeta id="req-factura_comercial" etiqueta={<><ReqMark />Factura comercial{!isNuevo && <EtiquetaAutoOperativo exp={exp} campo="factura_comercial" valor={form.factura_comercial} />}</>}><ValorLectura>{form.factura_comercial || "—"}</ValorLectura></CampoTarjeta> : <AutoField className="tc-campo tc-campo-texto" label="Factura comercial" labelExtra={!isNuevo ? <EtiquetaAutoOperativo exp={exp} campo="factura_comercial" valor={form.factura_comercial} /> : undefined} value={form.factura_comercial} onChange={(v) => { set("factura_comercial", v); limpiarFaltante("req-factura_comercial"); }} suggestion={sug.factura_comercial ?? []} disabled={!editable} req fieldId="req-factura_comercial" highlight={camposFaltantes.has("req-factura_comercial")} />}
        {!editable ? <CampoTarjeta etiqueta={<>Incoterm{!isNuevo && <EtiquetaAutoOperativo exp={exp} campo="incoterm" valor={form.incoterm} />}</>}><ValorLectura>{form.incoterm || "—"}</ValorLectura></CampoTarjeta> : <AutoField className="tc-campo tc-campo-texto" label="Incoterm" labelExtra={!isNuevo ? <EtiquetaAutoOperativo exp={exp} campo="incoterm" valor={form.incoterm} /> : undefined} value={form.incoterm} onChange={(v) => set("incoterm", v)} suggestion={sug.incoterm ?? []} disabled={!editable} />}
        <div className="tc-campo tc-campo-texto">
          <Label className="flex flex-wrap items-center">Puerto de salida{!isNuevo && <EtiquetaAutoOperativo exp={exp} campo="puerto_salida" valor={form.puerto_salida} />}</Label>
          {!editable ? <ValorLectura>{form.puerto_salida || "—"}</ValorLectura> : <DgaCombobox
            table="dga_puertos"
            value={form.puerto_salida}
            codigo={form.puerto_salida_codigo}
            onChange={(nombre, codigo) => setForm((f) => ({ ...f, puerto_salida: nombre, puerto_salida_codigo: codigo }))}
            placeholder="Selecciona puerto (catálogo DGA)"
            disabled={!editable}
          />}
          {form.puerto_salida && !form.puerto_salida_codigo && (
            <span className="text-[11px] text-amber-700">Sin código DGA: selecciona el puerto del catálogo.</span>
          )}
        </div>

      </Section>

      {esExportacion && (
        <Section id="comprador-exportacion" title="Comprador (Exportación)" subtitle="Datos del comprador y del declarante para la Declaración de Exportación">
          <Field label="Código del comprador" value={form.buyer_codigo} onChange={(v) => set("buyer_codigo", v)} disabled={!editable} />
          <Field label="Nombre del comprador" value={form.buyer_nombre} onChange={(v) => set("buyer_nombre", v)} disabled={!editable} />
          <Field label="Nacionalidad del comprador (ISO 3 letras)" value={form.buyer_nacionalidad} onChange={(v) => set("buyer_nacionalidad", v.toUpperCase())} disabled={!editable} />
          <Field label="Código del declarante" value={form.declarante_codigo} onChange={(v) => set("declarante_codigo", v)} disabled={!editable} />
          <Field label="Nombre del declarante" value={form.declarante_nombre} onChange={(v) => set("declarante_nombre", v)} disabled={!editable} />
          <Field label="Nacionalidad del declarante" value={form.declarante_nacionalidad} onChange={(v) => set("declarante_nacionalidad", v)} disabled={!editable} />
        </Section>
      )}

      {esExportacion && (
        <Section id="zona-franca" title="Zona Franca" subtitle="Valores del régimen de Zona Franca (solo si aplica)">
          <div className="flex items-center gap-3 md:col-span-2 lg:col-span-3">
            <Switch checked={!!form.zf_aplica} onCheckedChange={(v) => set("zf_aplica", v)} disabled={!editable} />
            <Label>¿Aplica Zona Franca?</Label>
          </div>
          {form.zf_aplica && (
            <>
              <Field label="Valor CIF" type="number" value={form.zf_valor_cif} onChange={(v) => set("zf_valor_cif", v)} disabled={!editable} />
              <Field label="Valor de materiales" type="number" value={form.zf_valor_materiales} onChange={(v) => set("zf_valor_materiales", v)} disabled={!editable} />
              <Field label="Valor de salarios" type="number" value={form.zf_valor_salario} onChange={(v) => set("zf_valor_salario", v)} disabled={!editable} />
              <Field label="Valor de servicios" type="number" value={form.zf_valor_servicio} onChange={(v) => set("zf_valor_servicio", v)} disabled={!editable} />
              <Field label="Otros valores" type="number" value={form.zf_otros_valores} onChange={(v) => set("zf_otros_valores", v)} disabled={!editable} />
            </>
          )}
        </Section>
      )}

      <Section tarjetaCampos lectura={!editable} id="declaracion" title="3. Declaración" subtitle="Documentos oficiales ante DGA y VUCE">
          <div className={cn("tc-campo tc-campo-texto", camposFaltantes.has("req-puerto_arribo") && "ring-2 ring-destructive rounded-md p-2 -m-2")} id="req-puerto_arribo">
            <Label className="flex flex-wrap items-center"><ReqMark />Puerto de arribo{!isNuevo && <EtiquetaAutoOperativo exp={exp} campo="puerto_arribo" valor={form.puerto_arribo} />}</Label>
            {!editable ? <ValorLectura>{form.puerto_arribo || "—"}</ValorLectura> : <DgaCombobox
              table="dga_puertos"
              value={form.puerto_arribo}
              codigo={form.puerto_arribo_codigo}
              onChange={(nombre, codigo) => {
                const area = codigo ? puertoAreaRef.current[codigo] : undefined;
                setForm((f) => ({ ...f, puerto_arribo: nombre, puerto_arribo_codigo: codigo, ...(area ? { area_aduanera: area.nombre, area_aduanera_codigo: area.codigo } : {}) }));
                limpiarFaltante("req-puerto_arribo");
                if (area) limpiarFaltante("req-area_aduanera");
              }}
              placeholder="Buscar puerto (catálogo DGA)"
              disabled={!editable}
            />}
            {form.puerto_arribo && !form.puerto_arribo_codigo && (
              <span className="text-[11px] text-amber-700">Sin código DGA: selecciona el puerto del catálogo para el XML.</span>
            )}
          </div>
          <div className={cn("tc-campo tc-campo-texto", camposFaltantes.has("req-area_aduanera") && "ring-2 ring-destructive rounded-md p-2 -m-2")} id="req-area_aduanera">
            <Label className="flex flex-wrap items-center"><ReqMark />Área / Administración aduanera{!isNuevo && <EtiquetaAutoSiga exp={exp} campo="area_aduanera" valor={form.area_aduanera} />}</Label>
            {!editable ? <ValorLectura>{form.area_aduanera || "—"}</ValorLectura> : <DgaCombobox
              table="dga_areas"
              value={form.area_aduanera}
              codigo={form.area_aduanera_codigo}
              onChange={(nombre, codigo) => { setForm((f) => ({ ...f, area_aduanera: nombre, area_aduanera_codigo: codigo })); limpiarFaltante("req-area_aduanera"); }}
              placeholder="Buscar área (catálogo DGA)"
              disabled={!editable}
            />}
          </div>
          {form.tipo_carga.trim().toUpperCase() !== "FCL" && (
            <div className="tc-campo tc-campo-texto">
              <Label>Depósito de Destino</Label>
              {!editable ? <ValorLectura>{form.deposito_destino || "—"}</ValorLectura> : <DepositoDestinoField
                areaCodigo={form.area_aduanera_codigo}
                value={form.deposito_destino}
                codigo={form.deposito_destino_codigo}
                onChange={(nombre, codigo) => setForm((f) => ({ ...f, deposito_destino: nombre, deposito_destino_codigo: codigo }))}
                disabled={!editable}
              />}
            </div>
          )}
          <div className={cn("tc-campo tc-campo-texto", camposFaltantes.has("req-regimen_aduanero") && "ring-2 ring-destructive rounded-md p-2 -m-2")} id="req-regimen_aduanero">
            <Label><ReqMark />Régimen Aduanero</Label>
            {!editable ? <ValorLectura>{form.regimen_aduanero || "—"}</ValorLectura> : <Select value={form.regimen_aduanero || undefined} onValueChange={(v) => { set("regimen_aduanero", v); limpiarFaltante("req-regimen_aduanero"); }} disabled={!editable}>
              <SelectTrigger><SelectValue placeholder="Selecciona régimen" /></SelectTrigger>
              <SelectContent>
                {[
                  "Admisión Temporal",
                  "Admisión Temporal sin Transformación",
                  "Depósito de Reexportación",
                  "Depósito Fiscal",
                  "Depósito Logístico",
                  "Depósito Particular",
                  "Despacho a Consumo",
                  "Reimportación",
                  "Zona Franca Comercial",
                  "Zonas Francas Industrial y Especiales",
                ].map((r) => <SelectItem key={r} value={r}>{r}</SelectItem>)}
              </SelectContent>
            </Select>}
          </div>
          <AutoField label="Declaración DUA" labelExtra={!isNuevo ? <><EtiquetaAutoDua exp={exp} valor={form.numero_dua} /><EtiquetaAutoSiga exp={exp} campo="numero_dua" valor={form.numero_dua} /></> : undefined} value={form.numero_dua} onChange={(v) => set("numero_dua", v)} suggestion={sug.numero_dua ?? []} disabled={!editable} req />
          <CampoTarjeta etiqueta="N° de Manifiesto" className="tc-campo-texto" iconos={editable ? <CandadoCampo texto="Referencia de la Liquidación DGA; no editable" /> : undefined}>{editable ? <ValorCalculado aria-label="N° de Manifiesto">{exp?.liq_dga_manifiesto || "—"}</ValorCalculado> : <ValorLectura aria-label="N° de Manifiesto">{exp?.liq_dga_manifiesto || "—"}</ValorLectura>}</CampoTarjeta>
          <CampoTarjeta etiqueta="N° Resultado de Inspección" className="tc-campo-texto" iconos={editable ? <CandadoCampo texto="Referencia de la Liquidación DGA; no editable" /> : undefined}>{editable ? <ValorCalculado aria-label="N° Resultado de Inspección">{exp?.liq_dga_resultado_inspeccion || "—"}</ValorCalculado> : <ValorLectura aria-label="N° Resultado de Inspección">{exp?.liq_dga_resultado_inspeccion || "—"}</ValorLectura>}</CampoTarjeta>
          <div className="tc-campo tc-campo-texto">
            <Label className="flex items-center gap-1">
              Fecha de Presentación
              {!form.fecha_presentacion_real && estadoIndex(exp?.estado) >= estadoIndex("presentar") && (
                <span className="inline-flex items-center gap-1 text-warning" title="Falta capturar la fecha real de presentación" role="img" aria-label="Falta capturar la fecha real de presentación">
                  <AlertTriangle className="h-3.5 w-3.5" />
                  <span className="text-[11px] font-normal">Falta capturar</span>
                </span>
              )}
            </Label>
            {/* El campo nunca se rellena solo: la fecha se escribe al teclearla o al pulsar «Usar hoy». */}
            {!editable ? <ValorLectura>{fechaLectura(form.fecha_presentacion_real)}</ValorLectura> : <Input type="date" value={form.fecha_presentacion_real ?? ""} disabled={!editable}
              onChange={(e) => set("fecha_presentacion_real", e.target.value)} />}
            {editable && !form.fecha_presentacion_real && (
              <button type="button" className="justify-self-start text-[11px] text-primary underline-offset-2 hover:underline focus-visible:underline"
                onClick={() => set("fecha_presentacion_real", hoyRDISO())}>
                Usar hoy ({fmtLocalDate(hoyRDISO())})
              </button>
            )}
          </div>
          <AutoField label="Número de despacho" labelExtra={!isNuevo ? <EtiquetaAutoSiga exp={exp} campo="numero_igra" valor={form.numero_igra} /> : undefined} value={form.numero_igra} onChange={(v) => set("numero_igra", v)} suggestion={sug.numero_igra ?? []} disabled={!editable} req />
          <Field label="Fecha de Aprobación" value={form.fecha_aprobacion_despacho} onChange={(v) => set("fecha_aprobacion_despacho", v)} type="date" disabled={!editable} />
          <AutoField label="Número de permiso" value={form.numero_vuce} onChange={(v) => set("numero_vuce", v)} suggestion={sug.numero_vuce ?? []} disabled={!editable} />
          <div className="tc-campo tc-campo-texto">
            <Label>Rectificación técnica</Label>
            {!editable ? <ValorLectura>{form.rectificacion_tecnica ? "Sí" : "No"}</ValorLectura> : <div className="tc-fila">
              <Switch
                checked={form.rectificacion_tecnica}
                onCheckedChange={(v) => set("rectificacion_tecnica", v)}
                disabled={!editable}
              />
              <span className="text-[13px] text-muted-foreground">
                {form.rectificacion_tecnica ? "Sí" : "No"}
              </span>
            </div>}
          </div>
          {form.rectificacion_tecnica && (
            <div className="tc-campo tc-campo-texto animate-in fade-in slide-in-from-top-1 duration-200">
              <Label>N° de Trámite</Label>
              <Input
                value={form.numero_tramite_rectificacion}
                onChange={(e) => set("numero_tramite_rectificacion", e.target.value)}
                placeholder="RT-2026-0456"
                disabled={!editable}
              />
            </div>
          )}
          {form.rectificacion_tecnica && (
            <div className="tc-campo tc-campo-texto animate-in fade-in slide-in-from-top-1 duration-200">
              <Label className="flex items-center gap-2" htmlFor="producto-correcto-rectificacion">
                Producto correcto
                {autoguardaProducto && estadoProducto === "guardando" && <span className="text-[11px] font-normal text-muted-foreground" role="status">Guardando…</span>}
                {autoguardaProducto && estadoProducto === "ok" && <span className="text-[11px] font-normal text-success" role="status">Guardado ✓</span>}
                {autoguardaProducto && estadoProducto === "error" && (
                  <button type="button" className="text-[11px] font-normal text-destructive underline underline-offset-2" onClick={() => void guardarProductoCorrecto()}>
                    Error al guardar, reintentar
                  </button>
                )}
              </Label>
              <Input
                id="producto-correcto-rectificacion"
                value={form.producto_correcto_rectificacion}
                onChange={(e) => {
                  set("producto_correcto_rectificacion", e.target.value);
                  if (autoguardaProducto && estadoProducto === "ok") setEstadoProducto("idle");
                }}
                onBlur={autoguardaProducto ? () => void guardarProductoCorrecto() : undefined}
                placeholder="Descripción real de la mercancía"
                disabled={isNuevo ? !editable : !autoguardaProducto}
              />
            </div>
          )}
          <div className="tc-campo tc-campo-texto">
            <Label>Acuerdo Comercial</Label>
            {!editable ? <ValorLectura>{form.acuerdo_codigo ? `${form.acuerdo_codigo} - ${form.acuerdo_comercial || ""}` : "Sin acuerdo"}</ValorLectura> : <Select
              value={form.acuerdo_codigo || "__none__"}
              onValueChange={(v) => {
                // Única fuente editable; la Preferencia comercial interna se deriva del nombre del catálogo.
                if (v === "__none__") {
                  setForm((f) => ({ ...f, acuerdo_codigo: "", acuerdo_comercial: "", preferencia_comercial: "Ninguna" }));
                  return;
                }
                const a = (acuerdosComerciales ?? []).find((x: any) => x.codigo === v);
                setForm((f) => ({ ...f, acuerdo_codigo: v, acuerdo_comercial: a?.nombre ?? "", preferencia_comercial: a?.nombre ?? "" }));
              }}
              disabled={!editable}
            >
              <SelectTrigger><SelectValue placeholder="Sin acuerdo" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="__none__">Sin acuerdo</SelectItem>
                {(acuerdosComerciales ?? []).map((a: any) => (
                  <SelectItem key={a.codigo} value={a.codigo}>{a.codigo} - {a.nombre}</SelectItem>
                ))}
              </SelectContent>
            </Select>}
          </div>
          {(() => {
            const showCert = !!(form.acuerdo_codigo || "").trim();
            return showCert ? (
              <div className="tc-campo tc-campo-texto animate-in fade-in slide-in-from-top-1 duration-200">
                <Label>N° Certificado de Origen</Label>
                <div className="tc-fila">
                  <Input
                    value={form.numero_certificado_origen}
                    onChange={(e) => set("numero_certificado_origen", e.target.value)}
                    placeholder="CO-2026-00123"
                    disabled={!editable}
                  />
                  {!isNuevo && (
                    <AplicarCertificadoPartidas
                      expedienteId={exp.id}
                      numeroCertificado={form.numero_certificado_origen}
                      preferenciaComercial={form.acuerdo_comercial || ""}
                      disabled={!editable || !(form.numero_certificado_origen || "").trim()}
                    />
                  )}
                </div>
              </div>

            ) : null;
          })()}
          <div className="tc-campo tc-campo-texto">
            <Label>Tipo de Inspección</Label>
            {!editable ? <ValorLectura>{form.canal_riesgo || "—"}</ValorLectura> : <TipoInspeccionSelector value={form.canal_riesgo} onChange={(v) => set("canal_riesgo", v)} disabled={!editable} />}
          </div>
      </Section>

      {/* Resultado oficial DGA: tarjeta propia e independiente, justo después de 3. Declaración. */}
      {!isNuevo && (
        <ResultadoOficialBlock
          exp={exp}
          form={form}
          set={set}
          servicioAduaneroUsd={servicioAd.servicioUsd}
          disabled={!editable}
        />
      )}

      <Section id="descripcion-mercancia" title="4. Descripción de mercancía" subtitle="Detalle físico y clasificación de la carga">
          <div className="grid gap-1.5 md:col-span-2 lg:col-span-3">
            <Label className="flex flex-wrap items-center">Descripción{!isNuevo && <EtiquetaAutoOperativo exp={exp} campo="descripcion_mercancia" valor={form.descripcion_mercancia} />}</Label>
            <Textarea rows={3} value={form.descripcion_mercancia} onChange={(e) => set("descripcion_mercancia", e.target.value)} disabled={!editable} />
          </div>
          <div className="grid gap-4 content-start">
            <div className="grid gap-1.5">
              <Label className="flex flex-wrap items-center"><ReqMark />Peso neto (kg){!isNuevo && <EtiquetaAutoOperativo exp={exp} campo="peso_neto" valor={form.peso_neto} />}</Label>
              <Input
                type="text"
                inputMode="decimal"
                value={form.peso_neto ?? ""}
                onChange={(e) => {
                  const v = e.target.value.replace(",", ".");
                  if (v === "" || /^\d*\.?\d*$/.test(v)) set("peso_neto", v);
                }}
                placeholder="0.00"
                disabled={!editable}
              />
            </div>
            <div className="grid gap-1.5">
              <Label className="flex flex-wrap items-center"><ReqMark />Peso bruto (kg){!isNuevo && <EtiquetaAutoSiga exp={exp} campo="peso_bruto" valor={form.peso_bruto} />}{!isNuevo && <EtiquetaAutoOperativo exp={exp} campo="peso_bruto" valor={form.peso_bruto} />}</Label>
              <Input
                type="text"
                inputMode="decimal"
                value={form.peso_bruto ?? ""}
                onChange={(e) => {
                  const v = e.target.value.replace(",", ".");
                  if (v === "" || /^\d*\.?\d*$/.test(v)) set("peso_bruto", v);
                }}
                placeholder="0.00"
                disabled={!editable}
              />
            </div>
            <div className="grid gap-1.5">
              <Label className="flex flex-wrap items-center">Cantidad de bultos{!isNuevo && <EtiquetaAutoSiga exp={exp} campo="cantidad_bultos" valor={form.cantidad_bultos} />}{!isNuevo && <EtiquetaAutoOperativo exp={exp} campo="cantidad_bultos" valor={form.cantidad_bultos} />}</Label>
              <Input
                type="text"
                inputMode="numeric"
                value={form.cantidad_bultos ?? ""}
                onChange={(e) => { const v = e.target.value.replace(",", "."); if (v === "" || /^\d*\.?\d*$/.test(v)) set("cantidad_bultos", v); }}
                placeholder="0"
                disabled={!editable}
              />
            </div>
          </div>
          <div className="grid gap-2 lg:col-span-2">
            <div className="flex items-center justify-between">
              <Label>Contenedores / Furgones</Label>
              {editable && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setContenedores((r) => [...r, { numero: "", sello1: "", sello2: "", tipo: "" }])}
                >
                  Agregar contenedor
                </Button>
              )}
            </div>
            {contenedores.length === 0 ? (
              form.numeros_contenedores ? (
                <div className="grid gap-1.5">
                  <Input
                    value={form.numeros_contenedores}
                    onChange={(e) => set("numeros_contenedores", e.target.value)}
                    disabled={!editable}
                    placeholder="MSKU1234567, TCLU7654321"
                  />
                  <p className="text-xs text-muted-foreground">
                    Contenedores registrados como texto (formato anterior). Puedes editarlos aquí o agregarlos a la lista estructurada con “Agregar contenedor”.
                  </p>
                </div>
              ) : (
                <p className="text-sm text-muted-foreground">Sin contenedores registrados.</p>
              )
            ) : (
              <TablaInterior nombre="Contenedores" className="rounded-md border">
                <table className="w-full text-sm">
                  <thead className="bg-muted/50">
                    <tr>
                      <th className="px-2 py-2 text-left w-10">#</th>
                      <th data-tabla-id className="px-2 py-2 text-left">Número</th>
                      <th className="px-2 py-2 text-left">Sello 1</th>
                      <th className="px-2 py-2 text-left">Sello 2</th>
                      <th className="px-2 py-2 text-left">Tipo</th>
                      {editable && <th data-tabla-acciones className="px-2 py-2 w-10"><span className="sr-only">Acciones</span></th>}
                    </tr>
                  </thead>
                  <tbody>
                    {contenedores.map((c, i) => (
                      <tr key={i} className="border-t">
                        <td className="px-2 py-1 text-muted-foreground">{i + 1}</td>
                        <td data-tabla-id className="px-2 py-1"><Input value={c.numero} onChange={(e) => setCont(i, "numero", e.target.value)} disabled={!editable} placeholder="MSKU1234567" /></td>
                        <td className="px-2 py-1"><Input value={c.sello1} onChange={(e) => setCont(i, "sello1", e.target.value)} disabled={!editable} /></td>
                        <td className="px-2 py-1"><Input value={c.sello2} onChange={(e) => setCont(i, "sello2", e.target.value)} disabled={!editable} /></td>
                        <td className="px-2 py-1"><Input value={c.tipo} onChange={(e) => setCont(i, "tipo", e.target.value)} disabled={!editable} placeholder="40HC" /></td>
                        {editable && (
                          <td data-tabla-acciones className="px-2 py-1 text-right">
                            <Button type="button" variant="ghost" size="sm" className="text-destructive hover:text-destructive"
                              onClick={() => setContenedores((r) => r.filter((_, idx) => idx !== i))}>
                              ✕
                            </Button>
                          </td>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </TablaInterior>
            )}
            <p className="text-xs text-muted-foreground">
              El campo “Números de contenedores” se actualiza automáticamente con esta lista al guardar.
            </p>
          </div>
          <div className={cn("md:col-span-2 lg:col-span-3", camposFaltantes.has("req-mercancia") && "ring-2 ring-destructive rounded-md p-2 -m-2")} id="req-mercancia">
            {isNuevo && (
              <Label className="mb-1.5 block"><ReqMark />Detalle de mercancía (al menos 1 producto)</Label>
            )}
            <MercanciaItemsBlock
              expedienteId={exp.id}
              servicioAduaneroUsd={servicioAd.servicioUsd}
              seguro={seguroCalculado}
              flete={Number(form.flete) || 0}
              otros={Number(form.otros) || 0}
              preferenciaComercial={form.acuerdo_comercial || ""}
              tasaCambioUsada={exp.tasa_cambio_usada}
              paisOrigen={form.pais_origen || ""}
              paisOrigenCodigo={form.pais_origen_codigo || ""}
              disabled={!editable}
              esExportacion={esExportacion}
              {...(isNuevo ? { localItems: productosNuevos, onLocalItemsChange: setProductosNuevos } : {})}
            />
          </div>

          {(() => {
            const toN = (v: any) => (v === "" || v == null ? 0 : Number(v) || 0);
            const fob = isNuevo ? (productosNuevos.length ? sumFob : toN(form.total_fob)) : sumFob;
            const cif = fob + seguroCalculado + toN(form.flete) + toN(form.otros);
            const fmt = (n: number) => n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
            const renderMoney = (label: string, k: "seguro" | "flete" | "otros" | "total_fob", helper?: string, req = false) => {
              const raw = (form as any)[k];
              const rawStr = raw === "" || raw == null ? "" : String(raw);
              const isFocused = focusedMoney === k;
              const display = isFocused
                ? rawStr
                : rawStr === "" || isNaN(Number(rawStr))
                  ? ""
                  : `$${Number(rawStr).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
              const reqId = req ? `req-${k}` : undefined;
              return (
                <CampoTarjeta numerico className={cn(reqId && camposFaltantes.has(reqId) && "ring-2 ring-destructive rounded-md p-2 -m-2")} key={k} id={reqId} data-cif-campo={k}
                  etiqueta={<>{req && isNuevo && <ReqMark />}{label} (US$){!isNuevo && <EtiquetaAutoOperativo exp={exp} campo={k} valor={raw} />}</>}
                  iconos={helper ? <AyudaCampo nombre={`Información de ${label}`}>{helper}</AyudaCampo> : undefined}>
                  {!editable ? <ValorLectura aria-label={`${label} (US$)`}>{display || "—"}</ValorLectura> : <Input
                    type="text"
                    inputMode="decimal"
                    value={display}
                    onFocus={() => { if (!editable) return; setFocusedMoney(k); }}
                    onChange={(e) => {
                      if (!editable) return;
                      const v = e.target.value.replace(/[$,\s]/g, "");
                      if (v === "" || /^\d*\.?\d{0,2}$/.test(v)) set(k, v);
                      if (reqId) limpiarFaltante(reqId);
                    }}
                    onBlur={(e) => {
                      if (!editable) return;
                      const v = e.target.value.replace(/[$,\s]/g, "");
                      if (v !== "" && !isNaN(Number(v))) set(k, Number(v).toFixed(2));
                      setFocusedMoney(null);
                    }}
                    placeholder="$0.00"
                    className="tabular-nums text-right"
                    disabled={!editable}
                  />}
                </CampoTarjeta>
              );
            };




            const renderSeguro = () => {
              const modoVisible = modoSeguroVisible(form as any);
              const faltante = camposFaltantes.has("req-seguro");
              const etiquetaCorta = (valor: string) => valor === "porcentaje" ? "% FOB" : valor === "fijo" ? "Monto fijo" : "Sin seguro";
              const etiquetaModo = modoVisible ? etiquetaCorta(modoVisible) : "Sin definir";
              const cambiarModo = (v: string) => {
                const elegido = modoSeguro(v);
                if (!editable || !elegido) return;
                setForm((f: any) => ({
                  ...f,
                  seguro_modo: elegido,
                  ...(elegido === "porcentaje" && (f.seguro_tasa === "" || f.seguro_tasa == null) ? { seguro_tasa: String(tasaSeguroDefecto.tasa) } : {}),
                  // Al pasar a monto fijo se parte del monto que estaba en pantalla, para corregirlo con la póliza.
                  ...(elegido === "fijo" ? { seguro: seguroCalculado > 0 ? seguroCalculado.toFixed(2) : "" } : {}),
                }));
                limpiarFaltante("req-seguro");
              };
              const rawStr = form.seguro === "" || form.seguro == null ? "" : String(form.seguro);
              const montoFijo = focusedMoney === "seguro" ? rawStr : rawStr === "" || isNaN(Number(rawStr)) ? "" : `$${fmt(Number(rawStr))}`;
              return (
                <>
                  <div className="cif-modo-grupo" data-cif-campo="seguro_modo">
                  <CampoTarjeta etiqueta="Modo">
                  {!editable ? <ValorLectura className="whitespace-nowrap" aria-label="Modo del seguro">{etiquetaModo}</ValorLectura> : <Select value={modoVisible ?? ""} onValueChange={cambiarModo} disabled={!editable}>
                    <SelectTrigger aria-label="Modo del seguro" title={etiquetaModo} className="h-9 min-w-0 shrink px-2 [&>span]:truncate">
                      <SelectValue placeholder="Sin definir" />
                    </SelectTrigger>
                    <SelectContent>
                      {MODOS_SEGURO.map((m) => <SelectItem key={m.valor} value={m.valor}>{etiquetaCorta(m.valor)}</SelectItem>)}
                    </SelectContent>
                  </Select>}
                  </CampoTarjeta>
                  {modoVisible === "porcentaje" && (
                    <CampoTarjeta etiqueta="Tasa" data-cif-campo="seguro_tasa">
                      {!editable ? <ValorLectura className="justify-end tabular-nums" aria-label="Tasa del seguro (% del Total FOB)">{form.seguro_tasa === "" || form.seguro_tasa == null ? "—" : String(form.seguro_tasa)}</ValorLectura> : <Input
                        type="text" inputMode="decimal" aria-label="Tasa del seguro (% del Total FOB)" className="tabular-nums text-right"
                        value={form.seguro_tasa === "" || form.seguro_tasa == null ? "" : String(form.seguro_tasa)}
                        onChange={(e) => {
                          if (!editable) return;
                          const v = e.target.value.replace(",", ".").replace(/\s/g, "");
                          if (v === "" || (/^\d{0,3}(\.\d{0,4})?$/.test(v) && Number(v) <= 100)) set("seguro_tasa", v);
                          limpiarFaltante("req-seguro");
                        }}
                        placeholder={String(tasaSeguroDefecto.tasa)}
                        disabled={!editable}
                      />}
                    </CampoTarjeta>
                  )}
                  </div>
                  <CampoTarjeta numerico className={cn(isNuevo && faltante && "ring-2 ring-destructive rounded-md p-2 -m-2")} id="req-seguro" data-cif-campo="seguro" data-seguro-modo={modoVisible ?? "sin-definir"}
                    etiqueta={<>{isNuevo && <ReqMark />}Seguro (US$){!isNuevo && <EtiquetaAutoOperativo exp={exp} campo="seguro" valor={form.seguro} />}</>}
                    iconos={<AyudaCampo nombre="Información del seguro">{modoVisible === "porcentaje" ? "Se recalcula solo con el Total FOB."
                        : modoVisible === "sin_seguro" ? "Cero explícito: el CIF no incluye seguro."
                        : modoVisible === "fijo" ? "Monto de la póliza; no se recalcula."
                        : "Seguro no calculado: elige un modo."}</AyudaCampo>}>
                  {modoVisible === "porcentaje" ? (
                    <ValorCalculado aria-label="Monto del seguro calculado" data-seguro-monto><CandadoCampo />${fmt(seguroCalculado)}</ValorCalculado>
                  ) : modoVisible === "sin_seguro" ? (
                    <ValorCalculado aria-label="Monto del seguro" data-seguro-monto><CandadoCampo />$0.00</ValorCalculado>
                  ) : (
                    !editable ? <ValorLectura aria-label="Monto del seguro (US$)" data-seguro-monto>{montoFijo || "—"}</ValorLectura> : <Input
                      type="text" inputMode="decimal" aria-label="Monto del seguro (US$)" value={montoFijo} data-seguro-monto
                      onFocus={() => { if (editable) setFocusedMoney("seguro"); }}
                      onChange={(e) => {
                        if (!editable) return;
                        const v = e.target.value.replace(/[$,\s]/g, "");
                        if (v === "" || /^\d*\.?\d{0,2}$/.test(v)) set("seguro", v);
                        limpiarFaltante("req-seguro");
                      }}
                      onBlur={(e) => {
                        if (!editable) return;
                        const v = e.target.value.replace(/[$,\s]/g, "");
                        if (v !== "" && !isNaN(Number(v))) set("seguro", Number(v).toFixed(2));
                        setFocusedMoney(null);
                      }}
                      placeholder="$0.00" className="tabular-nums text-right" disabled={!editable}
                    />
                  )}
                  </CampoTarjeta>

                </>
              );
            };

            return (
              <div className="valores-cif md:col-span-2 lg:col-span-3 grid gap-3">
                <TarjetaCampos titulo="Valores CIF" nota="CIF = FOB + Seguro + Flete + Otros" columnas={6} data-cif-tarjeta="valores" pie={
                  <div className="valores-cif-extras">
                  {esExportacion && (
                    <div className="tc-campo col-span-2">
                      <Label>Régimen (Exportación)</Label>
                      <Select
                        value={form.regimen_codigo_exportacion || undefined}
                        onValueChange={(v) => set("regimen_codigo_exportacion", v)}
                        disabled={!editable}
                      >
                        <SelectTrigger><SelectValue placeholder="Selecciona régimen de exportación" /></SelectTrigger>
                        <SelectContent>
                          {(regimenesExportacion ?? []).map((r: any) => (
                            <SelectItem key={r.codigo} value={r.codigo}>{r.codigo} · {r.nombre}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  )}
                  {isNuevo && (
                    <div id="tasa-oficial-nuevo" className="tc-campo">
                      <Label><ReqMark />Tasa Oficial DGA (RD$ por US$1)</Label>
                      {tasaCatalogoFecha != null && !tasaNuevaInput ? (
                        <>
                          <div className="tc-calculado justify-end tabular-nums">
                            {Number(tasaCatalogoFecha).toFixed(4)}
                          </div>
                          <p className="text-[11px] text-muted-foreground leading-tight">
                            Tomada del catálogo para {fechaTasaVigente}.{" "}
                            <button type="button" className="underline" onClick={() => setTasaNuevaInput(Number(tasaCatalogoFecha).toFixed(4))}>
                              Cambiarla
                            </button>
                          </p>
                        </>
                      ) : (
                        <>
                          <Input
                            inputMode="decimal"
                            placeholder="59.4100"
                            className="font-mono tabular-nums"
                            value={tasaNuevaInput}
                            disabled={!editable}
                            onChange={(e) => {
                              const v = e.target.value.replace(/[$,\s]/g, "");
                              if (v === "" || /^\d*\.?\d{0,4}$/.test(v)) setTasaNuevaInput(v);
                            }}
                          />
                          <p className="text-[11px] text-muted-foreground leading-tight">
                            No hay tasa en el catálogo para {fechaTasaVigente}. Ingrésala aquí; se guardará para todos los Expedientes de ese día.{" "}
                            <a href="https://www.aduanas.gob.do/tasa-de-cambio/" target="_blank" rel="noopener noreferrer" className="underline">
                              Ver tasa oficial
                            </a>
                          </p>
                        </>
                      )}
                    </div>
                  )}
                  </div>
                }>
                  {isNuevo && !productosNuevos.length ? (
                    renderMoney("Total FOB", "total_fob", "Se calcula automáticamente al agregar productos al Detalle de Mercancía.")
                  ) : (
                  <CampoTarjeta numerico etiqueta="Total FOB (US$)" iconos={<CandadoCampo />} data-cif-campo="total_fob">
                    <ValorCalculado>{fmt(fob)}</ValorCalculado>
                  </CampoTarjeta>
                  )}
                  {renderSeguro()}
                  {renderMoney("Flete", "flete", undefined, true)}
                  {renderMoney("Otros", "otros")}
                  <CampoTarjeta numerico total etiqueta="Total CIF (US$)" iconos={<CandadoCampo />} data-cif-campo="total_cif">
                    <ValorCalculado total>{fmt(cif)}</ValorCalculado>
                  </CampoTarjeta>
                </TarjetaCampos>
                  {!isNuevo && <CuadreFacturas expedienteId={id} totalFob={fob} flete={form.flete} seguro={{ seguro_modo: (form as any).seguro_modo, seguro_tasa: (form as any).seguro_tasa, seguro: (form as any).seguro }} pesoNeto={form.peso_neto} pesoBruto={form.peso_bruto} bultos={form.cantidad_bultos} />}
                  <ServicioAduaneroFields
                    tarjeta
                    filas={filasServicioAduanero}
                    onChange={setFilasServicioAduanero}
                    disabled={!editable}
                    extraAction={
                      <Button type="button" variant="outline" size="sm" onClick={autocompletarDesdeContenedores}>
                        Autocompletar desde Contenedores
                      </Button>
                    }
                  />
              </div>
            );
          })()}

          {!isNuevo && (
            <>
              <div className="md:col-span-2 lg:col-span-3">
                <LiquidacionEstimadaBlock
                  exp={exp}
                  seguro={seguroCalculado}
                  flete={Number(form.flete) || 0}
                  otros={Number(form.otros) || 0}
                  servicioAduaneroUsd={servicioAd.servicioUsd}
                  disabled={!editable}
                />
              </div>
            </>
          )}

          <ObservacionesEstructuradas
            form={form}
            numero={numeroObservaciones}
            expedienteId={isNuevo ? null : id}
            onChange={(v) => set("observaciones_estructura", v)}
            disabled={!editable}
            contenedores={contenedores}
            productos={isNuevo ? productosNuevos : (mercItems ?? [])}
          />
      </Section>

    </div>
  );
}


function TabDocumentos({ expedienteId, cargaDesdePaquete, onVerCuadre }: { expedienteId: string; cargaDesdePaquete: { tipo: string; seq: number } | null; onVerCuadre?: () => void }) {
  const qc = useQueryClient();
  const editorOrigen = useDeclaracionOrigen();
  const editorLiquidacion = useLiquidacionDga();
  const extraer = useServerFn(extractSolicitudFromDocument);
  const leerOperativo = useServerFn(leerDocumentoOperativo);
  const [open, setOpen] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [editPath, setEditPath] = useState<string | null>(null);
  const [tipo, setTipo] = useState(TIPOS_DOC[0]);
  const [venc, setVenc] = useState("");
  const [obs, setObs] = useState("");
  const FACTURA_VACIA: DatosFacturaFormulario = FACTURA_FORMULARIO_VACIA;
  const [datosFactura, setDatosFactura] = useState<DatosFacturaFormulario>(FACTURA_VACIA);
  const { data: facturasConOrden } = useFacturasComerciales(expedienteId);
  const [file, setFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [documentoGuardado, setDocumentoGuardado] = useState(0);
  const [pagoDoc, setPagoDoc] = useState<DocumentoPagoSubido | null>(null);
  const [revisionSiga, setRevisionSiga] = useState<LecturaSigaPendiente | null>(null);
  const [revisionOperativo, setRevisionOperativo] = useState<LecturaOperativaPendiente | null>(null);
  const leerSiga = useLeerSeguimientoSiga();
  const procesarDua = useProcesarLecturaDua();
  const procesarRecibo = useProcesarLecturaRecibo();
  const [confirmacion, setConfirmacion] = useState<{ titulo: string; mensaje: string; requiereCheck?: boolean; resolve: (v: boolean) => void } | null>(null);
  const [confirmAck, setConfirmAck] = useState(false);
  const cerrarConfirmacion = (v: boolean) => { confirmacion?.resolve(v); setConfirmacion(null); };

  const { data: docs } = useQuery({
    queryKey: ["documentos", expedienteId],
    queryFn: async () => (await supabase.from("documentos").select("*").eq("expediente_id", expedienteId).order("created_at", { ascending: false })).data ?? [],
  });
  const nombres = useNombresUsuarios((docs ?? []).map((d: any) => d.actualizado_por));

  const resetForm = () => { setEditId(null); setEditPath(null); setTipo(TIPOS_DOC[0]); setVenc(""); setObs(""); setDatosFactura(FACTURA_VACIA); setFile(null); };

  const openNuevo = (tipoPre?: string) => { resetForm(); if (tipoPre) setTipo(tipoPre); setOpen(true); };
  useEffect(() => {
    if (cargaDesdePaquete) openNuevo(cargaDesdePaquete.tipo);
  }, [cargaDesdePaquete]);
  const cargaPaqueteAbierta = useRef(false);
  useEffect(() => {
    if (open && cargaDesdePaquete) cargaPaqueteAbierta.current = true;
    if (!open && cargaPaqueteAbierta.current) {
      cargaPaqueteAbierta.current = false;
      window.dispatchEvent(new CustomEvent("paquete-carga-cerrada", { detail: { expedienteId } }));
    }
  }, [open, expedienteId, cargaDesdePaquete]);

  const openEdit = (d: any) => {
    setEditId(d.id);
    setEditPath(d.storage_path ?? null);
    setTipo(d.tipo ?? TIPOS_DOC[0]);
    setVenc(d.fecha_vencimiento ?? "");
    setObs(d.tipo === TIPO_CERTIFICADO_DGA ? (d.observaciones ?? "").replace(/\[Constancia de Origen DGA\][\s\S]*?\[Fin Constancia de Origen DGA\]/g, "").trim() : d.observaciones ?? "");
    setDatosFactura(formularioFacturaDesdeDocumento(d));
    setFile(null);
    setOpen(true);
  };

  const pedirConfirmacion = (c: { titulo: string; mensaje: string; requiereCheck?: boolean }) =>
    new Promise<boolean>((resolve) => { setConfirmAck(false); setConfirmacion({ ...c, resolve }); });

  const fileSeleccionado = file;
  const upload = async () => {
    let file = fileSeleccionado;
    if (file && (tipo === TIPO_CARTA_RUTA || tipo === TIPO_SOLICITUD_DESPACHO || tipo === TIPO_CERTIFICADO_DGA || tipo === TIPO_SEGUIMIENTO_SIGA || CHECKLIST_DOCUMENTOS_BASE.includes(tipo) || esDocumentoResultadoDga(tipo) || TIPO_DOCUMENTO_PAGO[tipo]) && !(file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf"))) {
      toast.error("Este documento del Checklist de Recepción solo acepta archivos PDF.");
      return;
    }
    if (file) {
      const v = validarNombreSiga(file.name, prefijosAceptados(tipo));
      if (!v.ok) { toast.error(v.error, { duration: 8000 }); return; }
      if (v.advertencia) toast.warning(v.advertencia, { duration: 8000 });
    }
    setUploading(true);
    try {
      let fileHash: string | null = null;
      if (file) {
        fileHash = await sha256File(file);
        const dup = (docs ?? []).find((d: any) => d.file_hash === fileHash && d.id !== editId && d.tipo !== tipo);
        if (dup) {
          const ok = await pedirConfirmacion({
            titulo: "Archivo duplicado",
            mensaje: `Este archivo ya fue cargado como ${dup.tipo}${dup.codigo_siga ? ` (${dup.codigo_siga})` : ""}. ¿Seguro que también corresponde a ${tipo}?`,
            requiereCheck: true,
          });
          if (!ok) return;
        }
      }
      if (file) file = await optimizarArchivo(file);
      let certificadoDga: CertificadoDga | null = null;
      let cartaRuta: CartaRuta | null = null;
      let observacionesDoc = obs;
      if (file && (tipo === TIPO_CARTA_RUTA || tipo === TIPO_SOLICITUD_DESPACHO)) {
        const esSolicitud = tipo === TIPO_SOLICITUD_DESPACHO;
        try {
          if (file.size > 15 * 1024 * 1024) throw new Error("supera 15 MB para lectura automática");
          const bytes = new Uint8Array(await file.arrayBuffer());
          let binary = "";
          for (const byte of bytes) binary += String.fromCharCode(byte);
          const res = await extraer({ data: { filename: file.name, mime: "application/pdf", base64: btoa(binary), carta_ruta: true, ...(esSolicitud ? { solicitud_despacho: true } : {}) } });
          cartaRuta = res.carta_ruta ?? null;
          if (!cartaRuta?.solicitud) toast.warning(`No se pudo leer No.Solicitud; revisa la ${tipo} y completa Número de despacho manualmente.`);
          if (cartaRuta) observacionesDoc = esSolicitud ? guardarReferenciaSolicitudDespacho(obs, cartaRuta.solicitud) : guardarReferenciaCartaRuta(obs, cartaRuta);
        } catch (e) {
          toast.warning(`La ${tipo} se guardará sin autocompletar: ${e instanceof Error ? e.message : "lectura no disponible"}`, { duration: 10000 });
        }
      }
      const referenciaAnterior = editId && tipo === TIPO_CERTIFICADO_DGA ? leerReferenciaCertificado((docs ?? []).find((d) => d.id === editId)?.observaciones) : "";
      if (referenciaAnterior) observacionesDoc = [obs.trim(), `[Constancia de Origen DGA]\n${referenciaAnterior}\n[Fin Constancia de Origen DGA]`].filter(Boolean).join("\n\n");
      if (file && tipo === TIPO_CERTIFICADO_DGA) {
        try {
          if (file.size > 15 * 1024 * 1024) throw new Error("supera 15 MB para lectura automática");
          const bytes = new Uint8Array(await file.arrayBuffer());
          let binary = "";
          for (const byte of bytes) binary += String.fromCharCode(byte);
          const res = await extraer({ data: { filename: file.name, mime: "application/pdf", base64: btoa(binary), certificado_origen_dga: true } });
          certificadoDga = res.certificado_origen_dga ?? null;
          if (!certificadoDga?.numero) toast.warning("No se pudo leer el Número oficial. El PDF se guardará; revisa la constancia y completa Declaración manualmente.");
          if (certificadoDga) observacionesDoc = guardarReferenciaCertificado(obs, certificadoDga);
        } catch (e) {
          toast.warning(`El PDF se guardará sin autocompletar: ${e instanceof Error ? e.message : "lectura no disponible"}`, { duration: 10000 });
        }
      }
      // Seguimiento SIGA: se lee antes de guardar para avisar si no corresponde a este Expediente.
      let lecturaSiga: { datos: SeguimientoSiga; metodo: "texto" | "ia"; evaluacion: EvaluacionSiga } | null = null;
      let motivoSinLecturaSiga: string | null = null;
      if (file && tipo === TIPO_SEGUIMIENTO_SIGA) {
        try {
          const r = await leerSiga(file, file.name);
          if (!r.datos) {
            motivoSinLecturaSiga = r.motivo ?? "No se encontró el BL (Doc.Embarque) en el reporte.";
            toast.warning(`Seguimiento SIGA sin leer: ${motivoSinLecturaSiga} El PDF se guardará; usa «Leer ahora» en el documento.`, { duration: 10000 });
          } else {
            const evaluacion = await evaluarSeguimientoSiga(supabase, expedienteId, r.datos, editorLiquidacion?.current?.leer() ?? null);
            if (!evaluacion.validacion.ok) {
              const seguir = await pedirConfirmacion({ titulo: "El Seguimiento SIGA no corresponde", mensaje: `${evaluacion.validacion.errores.join(" ")} No se aplicará ningún dato al Expediente. ¿Guardar el PDF aquí de todos modos?` });
              if (!seguir) return;
            }
            lecturaSiga = { datos: r.datos, metodo: r.metodo, evaluacion };
          }
        } catch (e) {
          motivoSinLecturaSiga = `No se pudo leer el PDF: ${e instanceof Error ? e.message : "lectura no disponible"}`;
          toast.warning(`El Seguimiento SIGA se guardará sin autocompletar: ${motivoSinLecturaSiga}`, { duration: 10000 });
        }
      }
      let docGuardadoId: string | null = editId;
      let pathGuardado: string | null = null;
      const docActual: any = editId ? (docs ?? []).find((d: any) => d.id === editId) : null;
      // Datos propios de la factura comercial; en otros tipos no se envían (quedan como estaban).
      const camposFactura = tipo === TIPO_FACTURA_COMERCIAL
        ? camposFacturaParaGuardar(datosFactura)
        : {};
      const codigo = file
        ? (docActual?.codigo_siga && prefijoSiga(docActual.tipo) === prefijoSiga(tipo)
            ? docActual.codigo_siga
            : await siguienteCodigoSiga(expedienteId, prefijoSiga(tipo)))
        : docActual?.codigo_siga ?? null;
      if (editId) {
        let path = editPath;
        if (file) {
          const newPath = `${expedienteId}/${Date.now()}_${nombreArchivoStorage(file.name)}`;
          const { error } = await supabase.storage.from("documentos").upload(newPath, file);
          if (error) throw error;
          // El archivo anterior se conserva: el trigger lo guarda como versión (Historial).
          path = newPath;
        }
        const { error: e2 } = await supabase.from("documentos").update({
          tipo, storage_path: path,
          ...(file ? { file_hash: fileHash, codigo_siga: codigo, estado: "recibido" as const, fecha_recepcion: docActual?.fecha_recepcion ?? new Date().toISOString().slice(0, 10) } : {}),
          fecha_vencimiento: venc || null, observaciones: observacionesDoc || null,
          ...camposFactura,
        }).eq("id", editId);
        if (e2) throw e2;
        pathGuardado = path;
        toast.success(codigo && file ? `Documento actualizado · ${codigo}` : "Documento actualizado");
      } else {
        let path: string | null = null;
        if (file) {
          path = `${expedienteId}/${Date.now()}_${nombreArchivoStorage(file.name)}`;
          const { error } = await supabase.storage.from("documentos").upload(path, file);
          if (error) throw error;
        }
        const { data: insertado, error: e2 } = await supabase.from("documentos").insert({
          expediente_id: expedienteId, tipo, storage_path: path,
          estado: file ? "recibido" : "pendiente",
          fecha_recepcion: file ? new Date().toISOString().slice(0, 10) : null,
          fecha_vencimiento: venc || null, observaciones: observacionesDoc || null,
          file_hash: fileHash, codigo_siga: codigo,
          ...camposFactura,
        }).select("id").single();
        if (e2) throw e2;
        docGuardadoId = insertado?.id ?? null;
        pathGuardado = path;
        toast.success(codigo ? `Documento agregado · ${codigo}` : "Documento agregado");
      }
      qc.invalidateQueries({ queryKey: ["documentos", expedienteId] });
      qc.invalidateQueries({ queryKey: ["auditoria", expedienteId] });
      if (lecturaSiga && docGuardadoId) {
        if (lecturaSiga.evaluacion.validacion.ok) setRevisionSiga({ documentoId: docGuardadoId, archivo: pathGuardado, datos: lecturaSiga.datos, metodo: lecturaSiga.metodo });
        else {
          try {
            await aplicarSeguimientoSiga(supabase, { expedienteId, documentoId: docGuardadoId, datos: lecturaSiga.datos, metodo: lecturaSiga.metodo, evaluacion: lecturaSiga.evaluacion, origen: "manual", archivo: pathGuardado });
            toast.warning("Seguimiento SIGA guardado sin aplicar datos: no corresponde a este Expediente. Quedó el aviso y el registro en Auditoría.", { duration: 10000 });
          } catch (e) { toast.error(`No se pudo registrar el aviso del Seguimiento SIGA: ${e instanceof Error ? e.message : String(e)}`); }
        }
      }
      // Nunca en silencio: el motivo queda bajo el documento con «Leer ahora».
      if (motivoSinLecturaSiga && docGuardadoId) await guardarLecturaSigaFallida(docGuardadoId, pathGuardado, motivoSinLecturaSiga).catch(() => undefined);
      if (tipo === TIPO_SEGUIMIENTO_SIGA) { qc.invalidateQueries({ queryKey: ["documentos", expedienteId] }); window.dispatchEvent(new Event("seguimiento-siga-actualizado")); }
      // BL/AWB o Factura comercial: solo en Expedientes nuevos se lee al subir (una vez por versión,
      // modelo económico) y se ofrece la vista previa. Los anteriores usan «Leer ahora» en el documento.
      if (file && docGuardadoId && tipoOperativo(tipo)) {
        const { data: expRow } = await supabase.from("expedientes").select("created_at").eq("id", expedienteId).maybeSingle();
        if (esExpedienteNuevoOperativo(expRow?.created_at)) {
          try {
            const r = await leerOperativo({ data: { documentoId: docGuardadoId, origen: "manual" } });
            qc.invalidateQueries({ queryKey: ["documentos", expedienteId] });
            setRevisionOperativo({ documentoId: docGuardadoId, archivo: r.archivo, tipo, datos: JSON.parse(r.datos), origen: "manual" });
          } catch (e) {
            toast.warning(`El documento se guardó sin autocompletar: ${e instanceof Error ? e.message : "lectura no disponible"}. Usa «Leer ahora» en el documento.`, { duration: 10000 });
          }
        }
      }
      if (cartaRuta?.solicitud) {
        try {
          const solicitudRegistrada = tipo === TIPO_CARTA_RUTA ? leerReferenciaSolicitudDespacho((docs ?? []).find((d: any) => d.tipo === TIPO_SOLICITUD_DESPACHO)?.observaciones) : "";
          const cmp = compararSolicitudDespacho(solicitudRegistrada, cartaRuta.solicitud);
          if (cmp === "coincide") toast.success(`No.Solicitud de la Carta de Ruta coincide con la Solicitud de Despacho (${cartaRuta.solicitud}).`);
          if (cmp === "discrepa") {
            const seguir = await pedirConfirmacion({ titulo: "Discrepancia en No. de Solicitud", mensaje: `Solicitud de Despacho: ${solicitudRegistrada}. Carta de Ruta: ${cartaRuta.solicitud}. Los números no coinciden. La Carta de Ruta ya quedó guardada; ¿quieres revisar el Número de despacho ahora? Si cancelas, se mantiene sin cambios.` });
            if (!seguir) throw new Error(`No.Solicitud discrepa (${solicitudRegistrada} vs ${cartaRuta.solicitud}); se mantuvo sin cambios`);
          }
          const { data: actual, error } = await supabase.from("expedientes").select("numero_igra").eq("id", expedienteId).single();
          if (error) throw error;
          const visible = { ...actual, ...editorLiquidacion?.current?.leer() };
          let decision = decidirDespachoCartaRuta(visible.numero_igra, cartaRuta);
          if (decision.conflicto) {
            const confirmado = await pedirConfirmacion({ titulo: "Confirmar Número de despacho", mensaje: `Valor actual: ${visible.numero_igra}. No.Solicitud leído: ${cartaRuta.solicitud}. ¿Reemplazar el Número de despacho? El documento se conservará aunque canceles.` });
            decision = decidirDespachoCartaRuta(visible.numero_igra, cartaRuta, confirmado);
          }
          if (decision.cambios.numero_igra) {
            let query = supabase.from("expedientes").update(decision.cambios).eq("id", expedienteId);
            query = actual.numero_igra == null ? query.is("numero_igra", null) : query.eq("numero_igra", actual.numero_igra);
            const { data: updated, error: writeError } = await query.select("id");
            if (writeError) throw writeError;
            if (!updated?.length) throw new Error("el expediente cambió durante la revisión; vuelve a leer el documento");
            editorLiquidacion?.current?.aplicar(decision.cambios);
            toast.success(`Número de despacho completado: ${decision.cambios.numero_igra}`);
          }
        } catch (e) {
          toast.warning(`${tipo} guardada; Número de despacho no actualizado: ${e instanceof Error ? e.message : "revisa los datos"}`, { duration: 10000 });
        } finally {
          await qc.invalidateQueries({ queryKey: ["expediente", expedienteId] });
          qc.invalidateQueries({ queryKey: ["expedientes"] });
        }
      }
      if (certificadoDga) {
        try {
          const { data: actual, error } = await supabase.from("expedientes").select("numero_certificado_origen,acuerdo_codigo,acuerdo_comercial,preferencia_comercial").eq("id", expedienteId).single();
          if (error) throw error;
          const { data: acuerdos, error: errorAcuerdos } = await supabase.from("catalogo_acuerdos").select("codigo,nombre");
          if (errorAcuerdos) throw errorAcuerdos;
          const visible = { ...actual, ...editorOrigen?.current?.leer() };
          let decision = decidirCertificadoDga(visible, certificadoDga, acuerdos ?? []);
          if (decision.conflictoNumero) {
            const confirmado = await pedirConfirmacion({ titulo: "Confirmar N° Certificado de Origen", mensaje: `Valor actual: ${visible.numero_certificado_origen}. Número oficial DGA leído: ${certificadoDga.numero}. ¿Reemplazar el valor actual por el Número oficial DGA? El certificado comercial y su PDF se conservarán.` });
            decision = decidirCertificadoDga(visible, certificadoDga, acuerdos ?? [], confirmado);
          }
          if (decision.conflictoAcuerdo) toast.warning(`Acuerdo leído: ${certificadoDga.acuerdo}. Acuerdo actual: ${visible.acuerdo_comercial || visible.preferencia_comercial}. Se conserva el acuerdo actual.`, { duration: 10000 });
          if (decision.acuerdoDesconocido) toast.warning(`Acuerdo ${certificadoDga.acuerdo} no encontrado en el catálogo; selección manual requerida.`);
          if (Object.keys(decision.cambios).length) {
            let query = supabase.from("expedientes").update(decision.cambios).eq("id", expedienteId);
            // No reemplazar datos que otro usuario haya modificado durante la confirmación.
            for (const campo of ["numero_certificado_origen", "acuerdo_codigo", "acuerdo_comercial", "preferencia_comercial"] as const) query = actual[campo] == null ? query.is(campo, null) : query.eq(campo, actual[campo]);
            const { data: updated, error: writeError } = await query.select("id");
            if (writeError) throw writeError;
            if (!updated?.length) throw new Error("el expediente cambió durante la revisión; vuelve a revisar los datos");
            editorOrigen?.current?.aplicar(decision.cambios);
            toast.success("Declaración actualizada con la constancia oficial DGA.");
          }
        } catch (e) {
          toast.warning(`PDF guardado; Declaración no actualizada: ${e instanceof Error ? e.message : "revisa los datos"}`, { duration: 10000 });
        } finally {
          await qc.invalidateQueries({ queryKey: ["expediente", expedienteId] });
          qc.invalidateQueries({ queryKey: ["expedientes"] });
        }
      }
      const tipoPago = TIPO_DOCUMENTO_PAGO[tipo];
      if (file && tipoPago && codigo && file.size <= 15 * 1024 * 1024) setPagoDoc({ file, tipo: tipoPago, codigo });
      if (file && tipoPago && file.size > 15 * 1024 * 1024) toast.warning("PDF guardado; supera 15 MB para lectura. Captura el costo manualmente en Costos.");
      if (file && (tipo === TIPO_LIQUIDACION || tipo === TIPO_DUA)) {
        try {
          avisarLecturaDua(await procesarDua({ expedienteId, documentoId: docGuardadoId, archivo: pathGuardado, blob: file, nombre: file.name, tipo, origen: "manual" }));
        } catch (e: unknown) {
          toast.warning(`PDF guardado, pero no se pudo leer la Declaración: ${e instanceof Error ? e.message : "revisa los datos manualmente"}. Usa «Leer ahora» en el documento.`, { duration: 10000 });
        }
      } else if (file && tipo === TIPO_RECIBO_DGA && docGuardadoId) {
        try {
          avisarLecturaRecibo(await procesarRecibo({ expedienteId, documentoId: docGuardadoId, archivo: pathGuardado, blob: file, nombre: file.name, origen: "manual" }));
        } catch (e: unknown) {
          toast.warning(`PDF guardado, pero no se pudo leer el recibo: ${e instanceof Error ? e.message : "revisa los datos manualmente"}. Usa «Leer ahora» en el documento.`, { duration: 10000 });
        }
      } else if (file && esDocumentoResultadoDga(tipo)) {
        try {
          if (file.size > 15 * 1024 * 1024) throw new Error("el archivo supera 15MB para lectura automática; completa los campos manualmente");
          const bytes = new Uint8Array(await file.arrayBuffer());
          let binary = "";
          for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
          const res = await extraer({ data: { filename: file.name, mime: "application/pdf", base64: btoa(binary), resultado_dga: tipo } });
          const { data: actual, error: readError } = await supabase.from("expedientes").select("*").eq("id", expedienteId).single();
          if (readError) throw readError;
          const visible = { ...actual, ...editorLiquidacion?.current?.leer() };
          const campos = completarResultadoDga(visible, camposDesdeDocumentoDga(tipo, res.resultado_dga ?? {}));
          const decision: { cambios: CambiosLiquidacion; avisos: string[] } = { cambios: {}, avisos: [] };
          for (const aviso of decision.avisos) toast.warning(aviso, { duration: 12000 });
          const { cambios, previos } = prepararGuardadoLiquidacion(actual, decision.cambios, campos);
          const completados = Object.keys(cambios).length;
          if (completados) {
            // A single UPDATE persists all document fields together, or none on conflict/error.
            let query = supabase.from("expedientes").update(cambios).eq("id", expedienteId);
            for (const [campo, previo] of Object.entries(previos)) {
              query = previo == null ? query.is(campo, null) : query.eq(campo, previo);
            }
            const { data: updated, error } = await query.select("id");
            if (error) throw error;
            if (!updated?.length) throw new Error("el expediente cambió durante la lectura; vuelve a procesar el documento. No se guardó ningún campo parcial");
            editorLiquidacion?.current?.aplicar(decision.cambios);
          }
          toast.success(completados ? "Datos DGA completados; los datos existentes se conservaron." : "Documento guardado; no hay nuevos campos vacíos que completar.");
        } catch (e: unknown) {
          toast.warning(`PDF guardado, pero no se pudo completar el resultado DGA: ${e instanceof Error ? e.message : "revisa los datos manualmente"}`, { duration: 10000 });
        } finally {
          await qc.invalidateQueries({ queryKey: ["expediente", expedienteId] });
          qc.invalidateQueries({ queryKey: ["expedientes"] });
        }
      }
      setDocumentoGuardado((v) => v + 1); setOpen(false); resetForm();
      return true;
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setUploading(false);
    }
  };

  useBorradorExpediente([tipo, venc, obs, datosFactura.referencia, datosFactura.emitido_por, datosFactura.orden_id, datosFactura.incoterm, datosFactura.valor_fob, datosFactura.valor_flete, datosFactura.valor_seguro, datosFactura.valor_total, file?.name, file?.lastModified], open, uploading, async () => {
    const ok = await upload(); if (!ok) throw new Error("Documento pendiente");
  }, documentoGuardado, () => { setOpen(false); resetForm(); });

  // «Eliminar» envía a la Papelera (restaurable 30 días, Auditoría y motivo); «Cambiar tipo» mueve el mismo archivo.
  const [aEliminar, setAEliminar] = useState<any | null>(null);
  const [aMover, setAMover] = useState<any | null>(null);
  const eliminar = (d: any) => setAEliminar(d);

  const cambiarEstado = async (docId: string, estado: string) => {
    await supabase.from("documentos").update({ estado: estado as any }).eq("id", docId);
    qc.invalidateQueries({ queryKey: ["documentos", expedienteId] });
  };

  const marcarRecibido = async (tipoDoc: string, d?: any) => {
    const hoy = new Date().toLocaleDateString("en-CA");
    try {
      if (d) {
        const { error } = await supabase.from("documentos").update({
          estado: "recibido",
          fecha_recepcion: d.fecha_recepcion ?? hoy,
        }).eq("id", d.id);
        if (error) throw error;
        toast.success("Documento marcado como recibido");
      } else {
        const { error } = await supabase.from("documentos").insert({
          expediente_id: expedienteId,
          tipo: tipoDoc,
          estado: "recibido",
          fecha_recepcion: hoy,
          storage_path: null,
        });
        if (error) throw error;
        toast.success("Documento marcado como recibido");
      }
      qc.invalidateQueries({ queryKey: ["documentos", expedienteId] });
    } catch (e: any) {
      toast.error(e.message);
    }
  };


  const latestByTipo = new Map<string, any>();
  for (const d of (docs ?? []) as any[]) {
    const prev = latestByTipo.get(d.tipo);
    const t = (x: any) => new Date(x?.fecha_recepcion ?? x?.created_at ?? 0).getTime();
    if (!prev || t(d) >= t(prev)) latestByTipo.set(d.tipo, d);
  }
  const otrosDeclaracion = ((docs ?? []) as any[]).filter((d) => d.tipo === TIPO_OTROS_DECLARACION);
  const otrosLiquidacion = ((docs ?? []) as any[]).filter((d) => d.tipo === TIPO_OTROS_LIQUIDACION);
  const tiposEnBloques = new Set<string>([
    ...BLOQUE_DECLARACION.map((b) => b.tipo), ...BLOQUE_LIQUIDACION.map((b) => b.tipo),
    TIPO_OTROS_DECLARACION, TIPO_OTROS_LIQUIDACION,
  ]);
  const otrosTipos = ((docs ?? []) as any[]).filter((d) => !tiposEnBloques.has(d.tipo));
  const recibidos = CHECKLIST_DOCUMENTOS_BASE.filter((t) => {
    const d = latestByTipo.get(t);
    return d && ["recibido", "aprobado", "observado"].includes(d.estado);
  }).length;
  const pct = Math.round((recibidos / CHECKLIST_DOCUMENTOS_BASE.length) * 100);

  const casillasUnicas = new Set<string>([...BLOQUE_DECLARACION, ...BLOQUE_LIQUIDACION].map((b) => b.tipo).filter((t) => !admiteVariosDocumentos(t)));
  const tiposConDocumento = new Set<string>(latestByTipo.keys());
  const etiquetasTipo: Record<string, string> = Object.fromEntries([...BLOQUE_DECLARACION, ...BLOQUE_LIQUIDACION].filter((b) => b.label !== b.tipo).map((b) => [b.tipo, b.label]));
  // Documento unido desde un correo: acceso a sus piezas y al PDF original, junto a lo que ya mostraba la casilla.
  const conPartes = (d: any, extra?: ReactNode) => d && esDocumentoUnidoCorreo(d.observaciones)
    ? <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5"><VerPartesDocumento expedienteId={expedienteId} doc={d} />{extra}</div>
    : extra;
  const filaDoc = (item: { tipo: string; label: string; obligatorio?: boolean }, doc: any, clave: string, label: string, detalle?: ReactNode) => (
    <FilaDocumento
      key={clave}
      label={label}
      obligatorio={item.obligatorio}
      doc={doc}
      nombres={nombres}
      onUpload={() => { if (doc) openEdit(doc); else openNuevo(item.tipo); }}
      onMarcarRecibido={() => marcarRecibido(item.tipo, doc)}
      onEstado={(v) => { if (doc) cambiarEstado(doc.id, v); }}
      onEliminar={() => { if (doc) eliminar(doc); }}
      onCambiarTipo={() => { if (doc) setAMover(doc); }}
      extra={detalle ? <div className="grid gap-0.5">{detalle}{conPartes(doc, esTipoLecturaDua(item.tipo) && doc ? <LecturaDuaDocumento expedienteId={expedienteId} doc={doc} />
        : item.tipo === TIPO_SEGUIMIENTO_SIGA && doc ? <LecturaSigaDocumento expedienteId={expedienteId} doc={doc} />
          : item.tipo === TIPO_RECIBO_DGA && doc ? <LecturaReciboDocumento expedienteId={expedienteId} doc={doc} />
            : tipoOperativo(item.tipo) && doc ? <LecturaOperativaDocumento doc={doc} onRevisar={setRevisionOperativo} variasFacturas={facturasDocs.length > 1} /> : undefined)}</div> : conPartes(doc, esTipoLecturaDua(item.tipo) && doc ? <LecturaDuaDocumento expedienteId={expedienteId} doc={doc} />
        : item.tipo === TIPO_SEGUIMIENTO_SIGA && doc ? <LecturaSigaDocumento expedienteId={expedienteId} doc={doc} />
          : item.tipo === TIPO_RECIBO_DGA && doc ? <LecturaReciboDocumento expedienteId={expedienteId} doc={doc} />
            : tipoOperativo(item.tipo) && doc ? <LecturaOperativaDocumento doc={doc} onRevisar={setRevisionOperativo} variasFacturas={facturasDocs.length > 1} /> : undefined)}
    />
  );

  // Factura comercial: una fila por factura (embarque consolidado) y acceso para agregar otra.
  const facturasDocs = ((docs ?? []) as any[]).filter((d) => d.tipo === TIPO_FACTURA_COMERCIAL)
    .slice().sort((a, b) => String(a.created_at ?? "").localeCompare(String(b.created_at ?? "")));
  const ordenDeFactura = new Map((facturasConOrden ?? []).map((f) => [f.id, f.ordenes?.numero ?? null]));
  const filaBloque = (item: { tipo: string; label: string; obligatorio?: boolean }) => {
    if (!admiteVariosDocumentos(item.tipo) || !facturasDocs.length) return filaDoc(item, latestByTipo.get(item.tipo), item.tipo, item.label);
    const varias = facturasDocs.length > 1;
    return (
      <Fragment key={item.tipo}>
        {facturasDocs.map((d, n) => filaDoc(item, d, d.id, varias ? `${item.label} ${n + 1} de ${facturasDocs.length}` : item.label,
          <DetalleFacturaComercial expedienteId={expedienteId} doc={d} ordenNumero={ordenDeFactura.get(d.id)}
            onVincularOrden={(ordenId) => { openEdit(d); setDatosFactura({ ...formularioFacturaDesdeDocumento(d), orden_id: ordenId }); }} />))}
        <CuadreFacturas expedienteId={expedienteId} variante="resumen" {...(onVerCuadre ? { onVerDetalle: onVerCuadre } : {})} />
        <div className="border-b border-border/40 py-[3px] pl-4 sm:pl-[14.5rem]">
          <Button variant="ghost" size="sm" className="h-6 px-1.5 text-[11px]" onClick={() => openNuevo(TIPO_FACTURA_COMERCIAL)}>
            <Plus className="mr-0.5 h-3 w-3" />Agregar otra factura comercial
          </Button>
        </div>
      </Fragment>
    );
  };

  return (
    <div className="space-y-3">
      <RevisionSeguimientoSiga expedienteId={expedienteId} lectura={revisionSiga} onClose={() => setRevisionSiga(null)} />
      <RevisionAutocompletado expedienteId={expedienteId} lectura={revisionOperativo} onClose={() => setRevisionOperativo(null)} />
      <EnviarPapeleraDialog expedienteId={expedienteId} doc={aEliminar} onClose={() => setAEliminar(null)} />
      <CambiarTipoDocumentoDialog expedienteId={expedienteId} doc={aMover} tipos={TIPOS_DOC} etiquetas={etiquetasTipo}
        casillasUnicas={casillasUnicas} tiposConDocumento={tiposConDocumento} onClose={() => setAMover(null)} />
      {pagoDoc && <EscanearPagoPuerto key={pagoDoc.codigo + pagoDoc.file.name + pagoDoc.file.lastModified} expedienteId={expedienteId} documento={pagoDoc} onDone={() => setPagoDoc(null)} />}
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-3 flex-wrap">
          <div className="text-base font-semibold">Documentos ({docs?.length ?? 0})</div>
          <div className="flex items-center gap-2 text-[11px] text-muted-foreground">
            <span>Checklist de recepción: {recibidos} de {CHECKLIST_DOCUMENTOS_BASE.length} recibidos</span>
            <div className="h-1.5 w-24 rounded-full bg-muted overflow-hidden">
              <div className="h-full bg-primary transition-all" style={{ width: `${pct}%` }} />
            </div>
          </div>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
        <PapeleraDocumentosButton expedienteId={expedienteId} />
        <SubirJuegoDocumentos expedienteId={expedienteId} />
        <DescargarDocumentosZip expedienteId={expedienteId} documentos={docs ?? []}
          declaracion={[...BLOQUE_DECLARACION.map((d) => d.tipo), TIPO_OTROS_DECLARACION]}
          liquidacion={[...BLOQUE_LIQUIDACION.map((d) => d.tipo), TIPO_OTROS_LIQUIDACION]} />
        <Dialog modal={!!cargaDesdePaquete} open={open} onOpenChange={setOpen}>
          <Button size="sm" onClick={() => openNuevo()}><Upload className="h-4 w-4 mr-1" />Subir documento</Button>
          <DialogContent className={cargaDesdePaquete ? "z-[70]" : undefined}>
            <DialogHeader><DialogTitle>{editId ? "Editar documento" : "Nuevo documento"}</DialogTitle></DialogHeader>
            <div className="grid gap-3">
              <div className="grid gap-1.5"><Label>Tipo</Label>
                <Select value={tipo} onValueChange={setTipo}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>{TIPOS_DOC.map((t) => <SelectItem key={t} value={t}>{t}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div className="grid gap-1.5"><Label>{editId ? "Reemplazar archivo (opcional)" : "Archivo"}{(tipo === TIPO_CARTA_RUTA || tipo === TIPO_SOLICITUD_DESPACHO || tipo === TIPO_CERTIFICADO_DGA || tipo === TIPO_SEGUIMIENTO_SIGA || CHECKLIST_DOCUMENTOS_BASE.includes(tipo) || esDocumentoResultadoDga(tipo) || TIPO_DOCUMENTO_PAGO[tipo]) && <span className="text-xs text-muted-foreground ml-1">(solo PDF)</span>}</Label><Input type="file" accept={(tipo === TIPO_CARTA_RUTA || tipo === TIPO_SOLICITUD_DESPACHO || tipo === TIPO_CERTIFICADO_DGA || tipo === TIPO_SEGUIMIENTO_SIGA || CHECKLIST_DOCUMENTOS_BASE.includes(tipo) || esDocumentoResultadoDga(tipo) || TIPO_DOCUMENTO_PAGO[tipo]) ? "application/pdf,.pdf" : undefined} onChange={(e) => setFile(e.target.files?.[0] ?? null)} disabled={uploading} /></div>
              {tipo === TIPO_FACTURA_COMERCIAL && <CamposFacturaComercial expedienteId={expedienteId} valor={datosFactura} onChange={setDatosFactura} conArchivo={!!editId && !!editPath && !file} />}
              <div className="grid gap-1.5"><Label>Fecha vencimiento</Label><Input type="date" value={venc} onChange={(e) => setVenc(e.target.value)} /></div>
              <div className="grid gap-1.5"><Label>Observaciones</Label><Textarea rows={2} value={obs} onChange={(e) => setObs(e.target.value)} /></div>
              {tipo === TIPO_CERTIFICADO_DGA && editId && leerReferenciaCertificado((docs ?? []).find((d) => d.id === editId)?.observaciones) && <div className="text-xs whitespace-pre-wrap break-words max-h-56 overflow-y-auto text-muted-foreground">{leerReferenciaCertificado((docs ?? []).find((d) => d.id === editId)?.observaciones)}</div>}
            </div>
            <DialogFooter><Button onClick={upload} disabled={uploading}>{uploading ? (tipo === TIPO_CARTA_RUTA || tipo === TIPO_SOLICITUD_DESPACHO || tipo === TIPO_CERTIFICADO_DGA || tipo === TIPO_SEGUIMIENTO_SIGA || esDocumentoResultadoDga(tipo) ? "Guardando y leyendo…" : "Guardando…") : "Guardar"}</Button></DialogFooter>
          </DialogContent>
        </Dialog>
        </div>
      </div>

      <Card>
        <CardHeader className="px-4 pt-3 pb-1">
          <CardTitle className="text-sm">Documentos Declaración</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto px-4 pb-2">
            <div className="min-w-[46rem]">
              {BLOQUE_DECLARACION.map(filaBloque)}
              <FilaOtros
                archivos={otrosDeclaracion}
                nombres={nombres}
                onAgregar={() => openNuevo(TIPO_OTROS_DECLARACION)}
                onEditar={(d) => openEdit(d)}
                onEstado={(id, v) => cambiarEstado(id, v)}
                onEliminar={(d) => eliminar(d)}
                onCambiarTipo={(d) => setAMover(d)}
              />
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="px-4 pt-3 pb-1">
          <CardTitle className="text-sm">Documentos Liquidación</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto px-4 pb-2">
            <div className="min-w-[46rem]">
              {BLOQUE_LIQUIDACION.map(filaBloque)}
              <FilaOtros
                archivos={otrosLiquidacion}
                nombres={nombres}
                onAgregar={() => openNuevo(TIPO_OTROS_LIQUIDACION)}
                onEditar={(d) => openEdit(d)}
                onEstado={(id, v) => cambiarEstado(id, v)}
                onEliminar={(d) => eliminar(d)}
                onCambiarTipo={(d) => setAMover(d)}
              />
            </div>
          </div>
        </CardContent>
      </Card>

      <>
        <Card>
          <CardHeader className="px-4 pt-3 pb-1">
            <CardTitle className="text-sm">Otros documentos del expediente</CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            <div className="px-4"><PaqueteFacturaCliente expedienteId={expedienteId} /></div>
            <div className="overflow-x-auto px-4 pb-2">
              <div className="min-w-[46rem]">
                {otrosTipos.map((d) => (
                  <FilaDocumento
                    key={d.id}
                    label={d.tipo}
                    doc={d}
                    nombres={nombres}
                    onUpload={() => openEdit(d)}
                    onMarcarRecibido={() => marcarRecibido(d.tipo, d)}
                    onEstado={(v) => cambiarEstado(d.id, v)}
                    onEliminar={() => eliminar(d)}
                    onCambiarTipo={() => setAMover(d)}
                    extra={conPartes(d, tipoOperativo(d.tipo) ? <LecturaOperativaDocumento doc={d} onRevisar={setRevisionOperativo} variasFacturas={facturasDocs.length > 1} /> : esTipoPaquete(d.tipo) ? <EstadoEnvioPaquete doc={d} expedienteId={expedienteId} /> : undefined)}
                  />
                ))}
              </div>
            </div>
          </CardContent>
        </Card>
      </>

      <Dialog open={!!confirmacion} onOpenChange={(o) => { if (!o) cerrarConfirmacion(false); }}>
        <DialogContent>
          <DialogHeader><DialogTitle>{confirmacion?.titulo}</DialogTitle></DialogHeader>
          <p className="text-sm">{confirmacion?.mensaje}</p>
          {confirmacion?.requiereCheck && (
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={confirmAck} onChange={(e) => setConfirmAck(e.target.checked)} />
              Confirmo que es intencional: este archivo corresponde a ambas categorías.
            </label>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => cerrarConfirmacion(false)}>Cancelar</Button>
            <Button onClick={() => cerrarConfirmacion(true)} disabled={!!confirmacion?.requiereCheck && !confirmAck}>Continuar</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function TabIncidencias({ expedienteId }: { expedienteId: string }) {
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [f, setF] = useState({ tipo: TIPOS_INCIDENCIA[0], severidad: "media", descripcion: "" });

  const { data: incs } = useQuery({
    queryKey: ["incidencias", expedienteId],
    queryFn: async () => (await supabase.from("incidencias").select("*").eq("expediente_id", expedienteId).order("fecha_apertura", { ascending: false })).data ?? [],
  });

  const add = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from("incidencias").insert({ expediente_id: expedienteId, ...f, severidad: f.severidad as any });
      if (error) throw error;
    },
    onSuccess: () => { toast.success("Incidencia registrada"); qc.invalidateQueries({ queryKey: ["incidencias", expedienteId] }); setOpen(false); setF({ tipo: TIPOS_INCIDENCIA[0], severidad: "media", descripcion: "" }); },
  });

  useBorradorExpediente(f, open, add.isPending, () => add.mutateAsync(), add.isSuccess ? add.submittedAt : undefined,
    () => { setOpen(false); setF({ tipo: TIPOS_INCIDENCIA[0], severidad: "media", descripcion: "" }); });

  const resolver = async (incId: string) => {
    await supabase.from("incidencias").update({ estado: "resuelta", fecha_resolucion: new Date().toISOString() }).eq("id", incId);
    qc.invalidateQueries({ queryKey: ["incidencias", expedienteId] });
  };

  const sevColor: Record<string, string> = {
    baja: "bg-muted text-muted-foreground",
    media: "bg-[var(--info)]/15 text-[var(--info)]",
    alta: "bg-[var(--warning)]/25 text-[var(--warning-foreground)]",
    critica: "bg-destructive/15 text-destructive",
  };

  return (
    <Card>
      <CardHeader className="flex-row items-center justify-between">
        <CardTitle className="text-base flex items-center gap-2"><AlertTriangle className="h-4 w-4" />Incidencias</CardTitle>
        <Dialog modal={false} open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild><Button size="sm"><Plus className="h-4 w-4 mr-1" />Nueva</Button></DialogTrigger>
          <DialogContent>
            <DialogHeader><DialogTitle>Registrar incidencia</DialogTitle></DialogHeader>
            <div className="grid gap-3">
              <div className="grid gap-1.5"><Label>Tipo</Label>
                <Select value={f.tipo} onValueChange={(v) => setF({ ...f, tipo: v })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>{TIPOS_INCIDENCIA.map((t) => <SelectItem key={t} value={t}>{t}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div className="grid gap-1.5"><Label>Severidad</Label>
                <Select value={f.severidad} onValueChange={(v) => setF({ ...f, severidad: v })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>{["baja","media","alta","critica"].map((s) => <SelectItem key={s} value={s}>{s}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div className="grid gap-1.5"><Label>Descripción</Label><Textarea rows={3} value={f.descripcion} onChange={(e) => setF({ ...f, descripcion: e.target.value })} /></div>
            </div>
            <DialogFooter><Button onClick={() => add.mutate()} disabled={add.isPending}>Registrar</Button></DialogFooter>
          </DialogContent>
        </Dialog>
      </CardHeader>
      <CardContent className="p-0"><TablaInterior nombre="Incidencias" alto>
        <table className="w-full text-sm">
          <thead className="text-xs text-muted-foreground border-b bg-muted/30">
            <tr><th data-tabla-id className="text-left px-4 py-2">Tipo</th><th className="text-left">Severidad</th><th className="text-left">Estado</th><th className="text-left">Apertura</th><th data-tabla-acciones><span className="sr-only">Acciones</span></th></tr>
          </thead>
          <tbody>
            {(incs ?? []).map((i: any) => (
              <tr key={i.id} className="border-b last:border-0">
                <td data-tabla-id className="px-4 py-2 font-medium">
                  <div>{i.tipo}</div>
                  {i.descripcion && <div className="text-xs text-muted-foreground">{i.descripcion}</div>}
                </td>
                <td><Badge className={`${sevColor[i.severidad]} border-transparent`}>{i.severidad}</Badge></td>
                <td><Badge variant="outline">{i.estado.replace("_"," ")}</Badge></td>
                <td className="text-xs">{new Date(i.fecha_apertura).toLocaleDateString("es-DO")}</td>
                <td data-tabla-acciones className="px-4 py-2 text-right">
                  {i.estado !== "resuelta" && i.estado !== "cerrada" && (
                    <Button size="sm" variant="outline" onClick={() => resolver(i.id)}>Resolver</Button>
                  )}
                </td>
              </tr>
            ))}
            {(!incs || incs.length === 0) && <tr><td colSpan={5} className="px-4 py-8 text-center text-muted-foreground">Sin incidencias.</td></tr>}
          </tbody>
        </table>
      </TablaInterior></CardContent>
    </Card>
  );
}

function RentabilidadCard({ expedienteId }: { expedienteId: string }) {
  const { data: roles } = useMyRoles();
  const allowed = puedeVerRentabilidad(roles ?? []);
  const { data } = useQuery({
    queryKey: ["rentabilidad", expedienteId],
    enabled: allowed,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("v_rentabilidad_expediente_transporte" as any)
        .select("total_facturado,total_costos_reales,total_gastos,margen_real,margen_pct,ingreso_transporte,ingreso_cedido,transportes_via,transportes_compartidos")
        .eq("expediente_id", expedienteId)
        .maybeSingle();
      if (error) throw error;
      return data as any;
    },
  });
  if (!allowed) return null;
  const fmt = (n: number) => new Intl.NumberFormat("es-DO", { style: "currency", currency: "DOP" }).format(n);
  const fact = Number(data?.total_facturado ?? 0);
  const costos = Number(data?.total_costos_reales ?? 0);
  const gastos = Number(data?.total_gastos ?? 0);
  const margen = Number(data?.margen_real ?? 0);
  const pct = data?.margen_pct == null ? null : Number(data.margen_pct);
  // Ingreso de los Transportes del Expediente que no figura ya entre sus cobros (nunca se cuenta dos veces).
  const via = transportesVia(data?.transportes_via);
  const ingresoVia = Number(data?.ingreso_transporte ?? 0);
  const cedido = Number(data?.ingreso_cedido ?? 0);
  const compartidos = transportesCompartidos(data?.transportes_compartidos);
  const notasCompartido = notasTransporteCompartido(compartidos);
  const hayVia = via.length > 0;
  const tone = margen < 0 ? "text-destructive" : pct != null && pct < 15 ? "text-amber-600" : "text-[var(--success)]";
  return (
    <Card className={margen < 0 ? "border-destructive/40" : ""}>
      <CardHeader className="pb-3">
        <CardTitle className="text-base flex items-center gap-2">
          <DollarSign className="h-4 w-4" />Rentabilidad
          {margen < 0 && <Badge variant="destructive" className="ml-2">Margen negativo</Badge>}
        </CardTitle>
      </CardHeader>
      <CardContent className={`grid gap-3 ${hayVia ? "md:grid-cols-5" : "md:grid-cols-4"}`} data-testid="rentabilidad-expediente">
        <div>
          <div className="text-xs text-muted-foreground">Total facturado</div>
          <div className="text-xl font-display font-bold mt-1">{fmt(fact)}</div>
          {cedido > 0 && (
            <div className="text-xs text-muted-foreground mt-0.5" data-testid="rentabilidad-cedido">
              − {fmt(cedido)} mostrado en {[...new Set(compartidos.map((c) => c.expediente))].join(", ")}
            </div>
          )}
        </div>
        {hayVia && (
          <div data-testid="rentabilidad-via-transporte">
            <div className="text-xs text-muted-foreground" title="Ingreso facturado a través de los Transportes de este Expediente. No incluye lo que ya figura en Total facturado.">{etiquetaTransporteVia(via)}</div>
            <div className="text-xl font-display font-bold mt-1">{fmt(ingresoVia)}</div>
          </div>
        )}
        <div><div className="text-xs text-muted-foreground">Costos reales</div><div className="text-xl font-display font-bold mt-1">{fmt(costos)}</div></div>
        <div><div className="text-xs text-muted-foreground">Gastos</div><div className="text-xl font-display font-bold mt-1">{fmt(gastos)}</div></div>
        <div>
          <div className="text-xs text-muted-foreground">Margen real</div>
          <div className={`text-xl font-display font-bold mt-1 ${tone}`}>{fmt(margen)}</div>
          <div className={`text-xs mt-0.5 ${tone}`}>{pct == null ? "— sin facturación" : `${pct.toFixed(1)}%`}</div>
        </div>
        {notasCompartido.map((nota) => (
          <div key={nota} className="col-span-full rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-[13px] text-amber-900" data-testid="rentabilidad-transporte-compartido">
            {nota}
          </div>
        ))}
      </CardContent>
    </Card>
  );
}

function TabCostos({ expedienteId, exp, canEdit }: { expedienteId: string; exp: any; canEdit: boolean }) {
  return (
    <div className="space-y-4">
      <RentabilidadCard expedienteId={expedienteId} />
      <AvisoViajeSinFacturar expedienteId={expedienteId} />
      <div className="flex justify-end" title="Genera una pre-factura desde este expediente y conviértela en la factura e-CF definitiva.">
        <CotizacionServiciosExpedienteButton exp={exp} />
      </div>
      <LiquidacionSection expedienteId={expedienteId} />
      {/* Espacio libre para que el asistente no tape los botones de la última fila. */}
      <div aria-hidden className="h-[var(--tabla-reserva-asistente,4.5rem)]" data-testid="finanzas-reserva-asistente" />
    </div>
  );
}

function TabCostosProducto({ expedienteId, exp, liqDraft }: { expedienteId: string; exp?: any; liqDraft: Record<string, Record<string, string>> }) {
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const monedaDefault = (concepto: string) => (CONCEPTOS_COSTO_USD_DEFAULT.includes(concepto) ? "USD" : "DOP");
  const emptyForm = { concepto: CONCEPTOS_COSTO_ADICIONALES[0], monto_real: 0, moneda: monedaDefault(CONCEPTOS_COSTO_ADICIONALES[0]), observaciones: "" };
  const [f, setF] = useState<{ concepto: string; monto_real: number; moneda: string; observaciones: string }>(emptyForm);

  const { data: filasServ = [] } = useFilasServicioAduanero(expedienteId);
  const { data: tarifas = [] } = useTarifasServicioAduanero();
  const { data: costos } = useQuery({
    queryKey: ["costos_producto", expedienteId],
    queryFn: () => leerCostosMercancia(expedienteId),
  });
  // Mismos ítems que la pestaña Liquidación (misma llave de caché): incluye los campos del Estimado.
  const { data: itemsImp } = useQuery({
    queryKey: ["mercancia-items", expedienteId],
    queryFn: async () =>
      (await supabase.from("mercancia_items").select("id,valor_fob,pct_gravamen,aplica_isc,pct_isc,pct_itbis,gravamen_real,isc_real,itbis_real").eq("expediente_id", expedienteId).is("deleted_at", null).order("item_no")).data ?? [],
  });

  const save = useMutation({
    mutationFn: async () => {
      const payload = { concepto: f.concepto, monto_real: f.monto_real, moneda: f.moneda, observaciones: f.observaciones || null };
      if (editingId) {
        const { error } = await supabase.from("costos_producto").update(payload).eq("id", editingId);
        if (error) throw error;
      } else {
        const { error } = await supabase.from("costos_producto").insert({ expediente_id: expedienteId, ...payload });
        if (error) throw error;
      }
    },
    onSuccess: () => {
      toast.success(editingId ? "Costo actualizado" : "Costo registrado");
      qc.invalidateQueries({ queryKey: ["costos_producto", expedienteId] });
      qc.invalidateQueries({ queryKey: ["costos-producto-liq", expedienteId] });
      setOpen(false);
      setEditingId(null);
      setF(emptyForm);
    },
    onError: (e: any) => toast.error(e.message ?? "No se pudo guardar"),
  });

  useBorradorExpediente(f, open, save.isPending, () => save.mutateAsync(), save.isSuccess ? save.submittedAt : undefined,
    () => { setOpen(false); setEditingId(null); setF(emptyForm); });

  const del = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("costos_producto").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Costo eliminado");
      qc.invalidateQueries({ queryKey: ["costos_producto", expedienteId] });
      qc.invalidateQueries({ queryKey: ["costos-producto-liq", expedienteId] });
    },
  });

  const openNew = () => { setEditingId(null); setF(emptyForm); setOpen(true); };
  const openEdit = (c: any) => {
    setEditingId(c.id);
    setF({ concepto: c.concepto, moneda: c.moneda ?? "DOP", monto_real: Number(c.monto_real ?? 0), observaciones: c.observaciones ?? "" });
    setOpen(true);
  };

  const servicioUsd = totalServicioUsd(filasServ, tarifas);
  const manuales = (costos ?? []) as any[];
  const tasa = Number(exp?.tasa_cambio_usada) || 0;
  const servicioRd = tasa > 0 ? servicioUsd * tasa : 0;
  const totalReal = totalCostoMercanciaRd(manuales.filter((c) => (c.moneda ?? "DOP") === "DOP"), servicioUsd) + servicioRd + FORMULARIO_DUA_RD;
  const totalUsd = totalCostoMercanciaRd(manuales.filter((c) => c.moneda === "USD"), servicioUsd);
  const servicioSinTasa = servicioUsd > 0 && tasa <= 0;
  const fmt = (n: number) => new Intl.NumberFormat("es-DO", { style: "currency", currency: "DOP" }).format(n);
  const fmtUsd = (n: number) => `US$ ${n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

  // ===== Resumen de Importación (solo lectura) =====
  // Los impuestos Real se guardan en US$; en pantalla se muestran en RD$ con la tasa del expediente.
  // Lee el mismo dato en vivo que «Resultados de la Liquidación»: borrador en edición,
  // precarga con el Estimado de la línea cuando no hay valor guardado, o el valor guardado.
  const susp = useImpuestosSusp();
  const listImp = (itemsImp ?? []) as any[];
  const totalFobImp = listImp.reduce((s: number, it: any) => s + (Number(it.valor_fob) || 0), 0);
  const estLineaImp = (it: any) =>
    calcImpuestosLinea(Number(it.valor_fob) || 0, totalFobImp, seguroEfectivo(exp, totalFobImp), Number(exp?.flete) || 0, Number(exp?.otros) || 0, it.pct_gravamen, it.aplica_isc, it.pct_isc, it.pct_itbis, susp.suspendido);
  const impuestoRealEfectivo = (it: any, campo: string) => {
    const d = liqDraft[it.id]?.[campo];
    if (d !== undefined) return d;
    const guardado = it[campo];
    if (guardado == null || guardado === "") {
      const precargado = valorRealInicial(campo, guardado, estLineaImp(it));
      if (precargado !== null) return precargado;
    }
    return guardado == null ? "" : String(guardado);
  };
  const filasResumen = listImp.map((it: any) => ({
    gravamen_real: impuestoRealEfectivo(it, "gravamen_real"),
    isc_real: impuestoRealEfectivo(it, "isc_real"),
    itbis_real: impuestoRealEfectivo(it, "itbis_real"),
  }));
  const resumen = resumenImportacion({ filas: filasResumen, tasa, costoMercanciaRd: totalReal });
  const celdaImpuesto = (i: { capturado: boolean; rd: number }) =>
    !i.capturado ? (
      <span className="text-sm text-muted-foreground">Pendiente de Liquidación</span>
    ) : resumen.sinTasa ? (
      <span className="text-sm text-muted-foreground">—</span>
    ) : (
      <div className="text-base font-display font-bold tabular-nums">{fmt(i.rd)}</div>
    );

  return (
    <div className="space-y-4">
      <div className="rounded-md border bg-muted/40 px-4 py-3 text-sm">
        Estos costos son de la mercancía, incluyendo el Servicio Aduanero que se paga a la DGA y el costo del servicio de Gestión Aduanal (propio o de terceros) como parte del costo total de la importación. Este monto es independiente del cálculo de margen/facturación de ADECOMEX, que se calcula por separado en la ficha Finanzas.
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <Card><CardContent className="p-4"><div className="text-xs text-muted-foreground">Total RD$</div><div className="text-2xl font-display font-bold mt-1">{fmt(totalReal)}</div>{servicioRd > 0 && <div className="text-xs text-muted-foreground mt-1">Incluye Servicio Aduanero {fmt(servicioRd)}</div>}{servicioSinTasa && <div className="text-xs text-destructive mt-1">Falta la tasa de cambio: Servicio Aduanero ({fmtUsd(servicioUsd)}) no se suma</div>}</CardContent></Card>
        <Card><CardContent className="p-4"><div className="text-xs text-muted-foreground">Total US$</div><div className="text-2xl font-display font-bold mt-1">{fmtUsd(totalUsd)}</div></CardContent></Card>
      </div>

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2"><Scale className="h-4 w-4" />Resumen de Importación</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          <div><div className="text-xs text-muted-foreground">Gravamen Real (total)</div>{celdaImpuesto(resumen.gravamen)}</div>
          <div><div className="text-xs text-muted-foreground">ISC Real (total)</div>{celdaImpuesto(resumen.isc)}</div>
          <div>
            <div className="text-xs text-muted-foreground">ITBIS Real (total)</div>
            {celdaImpuesto(resumen.itbis)}
            <div className="text-[11px] text-muted-foreground">(crédito fiscal, no es costo)</div>
          </div>
          <div><div className="text-xs text-muted-foreground">Costo de mercancía</div><div className="text-base font-display font-bold tabular-nums">{fmt(totalReal)}</div></div>
          <div>
            <div className="text-xs text-muted-foreground">Total general de la importación</div>
            {resumen.totalGeneral != null ? (
              <div className="text-base font-display font-bold tabular-nums">{fmt(resumen.totalGeneral)}</div>
            ) : resumen.sinTasa ? (
              <span className="text-sm text-muted-foreground">—</span>
            ) : (
              <span className="text-sm text-muted-foreground">Pendiente de Liquidación</span>
            )}
            <div className="text-[11px] text-muted-foreground">Gravamen + ISC + Costo de mercancía (sin ITBIS)</div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex-row items-center justify-between">
          <CardTitle className="text-base flex items-center gap-2"><DollarSign className="h-4 w-4" />Costo de mercancía (para Liquidación)</CardTitle>
          <div className="flex flex-wrap items-center gap-2">
          <EscanearPagoPuerto expedienteId={expedienteId} />
          <Dialog modal={false} open={open} onOpenChange={setOpen}>
            <Button size="sm" onClick={openNew}><Plus className="h-4 w-4 mr-1" />Agregar</Button>
            <DialogContent>
              <DialogHeader><DialogTitle>{editingId ? "Editar costo de producto" : "Nuevo costo de producto"}</DialogTitle></DialogHeader>
              <div className="grid gap-3">
                <div className="grid gap-1.5"><Label>Concepto</Label>
                  <Select value={f.concepto} onValueChange={(v) => setF({ ...f, concepto: v, ...(editingId ? {} : { moneda: monedaDefault(v) }) })}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>{(CONCEPTOS_COSTO_ADICIONALES.includes(f.concepto) ? CONCEPTOS_COSTO_ADICIONALES : [f.concepto, ...CONCEPTOS_COSTO_ADICIONALES]).map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}</SelectContent>
                  </Select>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="grid gap-1.5"><Label>Monto real</Label><Input type="number" step="0.01" value={f.monto_real} onChange={(e) => setF({ ...f, monto_real: Number(e.target.value) })} /></div>
                  <div className="grid gap-1.5"><Label>Moneda</Label>
                    <Select value={f.moneda} onValueChange={(v) => setF({ ...f, moneda: v })}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent><SelectItem value="DOP">RD$</SelectItem><SelectItem value="USD">US$</SelectItem></SelectContent>
                    </Select>
                  </div>
                </div>
                <div className="grid gap-1.5"><Label>Observaciones</Label><Input value={f.observaciones} onChange={(e) => setF({ ...f, observaciones: e.target.value })} /></div>
              </div>
              <DialogFooter><Button onClick={() => save.mutate()} disabled={save.isPending}>Guardar</Button></DialogFooter>
            </DialogContent>
          </Dialog>
          </div>
        </CardHeader>
        <CardContent className="p-0"><TablaInterior nombre="Costos de la liquidación" alto>
          <table className="w-full text-sm">
            <thead className="text-xs text-muted-foreground border-b bg-muted/30">
              <tr><th data-tabla-id className="text-left px-4 py-2">Concepto</th><th className="text-left">Observaciones</th><th className="text-right">Monto real</th><th data-tabla-acciones className="text-right pr-4 w-24">Acciones</th></tr>
            </thead>
            <tbody>
              {servicioUsd > 0 && (
                <tr data-tabla-fila="detalle" className="border-b bg-muted/20">
                  <td data-tabla-id className="px-4 py-2">
                    <div className="flex items-center gap-2">
                      <span>Servicio Aduanero</span>
                      <Badge variant="secondary" className="text-[11px] font-normal" title="Se calcula desde los tipos de despacho en Detalle de Mercancía; no se edita aquí">Automático</Badge>
                    </div>
                  </td>
                  <td className="text-muted-foreground">Tipos de despacho (Detalle de Mercancía)</td>
                  <td className="text-right tabular-nums">
                    <div>{tasa > 0 ? fmt(servicioRd) : "—"}</div>
                    <div className="text-[11px] text-muted-foreground">{fmtUsd(servicioUsd)}{tasa > 0 ? ` × tasa ${tasa.toLocaleString("en-US", { maximumFractionDigits: 4 })}` : " · sin tasa de cambio"}</div>
                  </td>
                  <td data-tabla-acciones />
                </tr>
              )}
              <tr data-tabla-fila="detalle" className="border-b bg-muted/20">
                <td data-tabla-id className="px-4 py-2">
                  <div className="flex items-center gap-2">
                    <span>Formulario DUA</span>
                    <Badge variant="secondary" className="text-[11px] font-normal" title="Cargo fijo que se suma solo; no se carga a mano">Automático</Badge>
                  </div>
                </td>
                <td className="text-muted-foreground">Cargo fijo</td>
                <td className="text-right tabular-nums">{fmt(FORMULARIO_DUA_RD)}</td>
                <td data-tabla-acciones />
              </tr>
              {(costos ?? []).map((c: any) => {
                const reemp = filaReemplazadaPorServicio(c.concepto, servicioUsd);
                return (
                  <tr key={c.id} className={`border-b last:border-0 ${reemp ? "text-muted-foreground" : ""}`}>
                    <td data-tabla-id className="px-4 py-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className={reemp ? "line-through" : ""}>{c.concepto}</span>
                        {c.automatico && <Badge variant="secondary" className="text-[11px] font-normal" title="Importe completo de la factura e-CF con PDF en Finanzas">Automático</Badge>}
                        {reemp && <Badge variant="outline" className="text-[11px] font-normal">Reemplazada por la fila automática — no se suma</Badge>}
                      </div>
                    </td>
                    <td className="text-muted-foreground">{c.observaciones ?? "—"}</td>
                    <td className="text-right tabular-nums">{c.moneda === "USD" ? fmtUsd(Number(c.monto_real)) : fmt(Number(c.monto_real))}</td>
                    <td data-tabla-acciones className="text-right pr-4">
                      {!c.automatico && <div className="inline-flex gap-1">
                        <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => openEdit(c)} title="Editar"><Pencil className="h-3.5 w-3.5" /></Button>
                        <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive" onClick={() => { if (confirm("¿Eliminar este costo?")) del.mutate(c.id); }} title="Eliminar"><Trash2 className="h-3.5 w-3.5" /></Button>
                      </div>}
                    </td>
                  </tr>
                );
              })}
              {false && <tr><td colSpan={4} className="px-4 py-8 text-center text-muted-foreground">Sin costos de producto registrados.</td></tr>}
            </tbody>
          </table>
        </TablaInterior></CardContent>
      </Card>
    </div>
  );
}



function fmtDOP(n: number) {
  return new Intl.NumberFormat("es-DO", { style: "currency", currency: "DOP" }).format(n);
}

function LiquidacionSection({ expedienteId }: { expedienteId: string }) {
  const { data: facturas } = useQuery({
    queryKey: ["facturas", expedienteId],
    queryFn: async () => (await supabase.from("facturas").select("*").eq("expediente_id", expedienteId).is("deleted_at", null).order("created_at")).data ?? [],
  });
  const { data: gastos } = useQuery({
    queryKey: ["gastos", expedienteId],
    queryFn: async () => (await supabase.from("gastos").select("*").eq("expediente_id", expedienteId).is("deleted_at", null).order("created_at")).data ?? [],
  });

  const totalFact = (facturas ?? []).reduce((s: number, f: any) => s + Number(f.monto || 0), 0);
  const { data: costosLiq } = useQuery({
    queryKey: ["costos", expedienteId],
    queryFn: async () => (await supabase.from("costos").select("*").eq("expediente_id", expedienteId)).data ?? [],
  });
  const totalGastos = (gastos ?? []).reduce((s: number, g: any) => s + (g.es_reembolso ? -Number(g.monto || 0) : Number(g.monto || 0)), 0);
  const totalCostosReales = (costosLiq ?? []).reduce((s: number, c: any) => s + Number(c.monto_real || 0), 0);
  const utilidad = totalFact - totalCostosReales - totalGastos;
  const margen = totalFact > 0 ? (utilidad / totalFact) * 100 : 0;

  const marginColor = margen < 0 ? "text-destructive" : margen < 15 ? "text-amber-600" : "text-[var(--success)]";

  return (
    <div className="space-y-4 pt-4 border-t">
      <div className="flex items-center gap-2">
        <DollarSign className="h-5 w-5 text-primary" />
        <h3 className="font-display font-semibold text-lg">Liquidación del expediente</h3>
      </div>

      <div className="grid gap-4 md:grid-cols-5">
        <Card><CardContent className="p-4"><div className="text-xs text-muted-foreground">Total facturado</div><div className="text-xl font-display font-bold mt-1">{fmtDOP(totalFact)}</div></CardContent></Card>
        <Card><CardContent className="p-4"><div className="text-xs text-muted-foreground">Costos reales</div><div className="text-xl font-display font-bold mt-1">{fmtDOP(totalCostosReales)}</div></CardContent></Card>
        <Card><CardContent className="p-4"><div className="text-xs text-muted-foreground">Total gastos</div><div className="text-xl font-display font-bold mt-1">{fmtDOP(totalGastos)}</div></CardContent></Card>
        <Card><CardContent className="p-4"><div className="text-xs text-muted-foreground">Utilidad</div><div className={`text-xl font-display font-bold mt-1 ${marginColor}`}>{fmtDOP(utilidad)}</div></CardContent></Card>
        <Card><CardContent className="p-4"><div className="text-xs text-muted-foreground">Margen</div><div className={`text-xl font-display font-bold mt-1 ${marginColor}`}>{margen.toFixed(1)}%</div></CardContent></Card>
      </div>

      <GastosBlock expedienteId={expedienteId} gastos={gastos ?? []} />
      <FacturaEcfBlock expedienteId={expedienteId} totalFact={totalFact} />
      <FacturasBlock expedienteId={expedienteId} facturas={facturas ?? []} />
    </div>
  );
}


function FacturaEcfBlock({ expedienteId, totalFact }: { expedienteId: string; totalFact: number }) {
  const { data: exp } = useQuery({
    queryKey: ["expediente", expedienteId],
    queryFn: async () => (await supabase.from("expedientes").select("*").eq("id", expedienteId).maybeSingle()).data,
  });
  // Facturas NUEVAS se emiten al consignatario efectivo (endosado si hay endoso activo).
  // Las ya emitidas no se tocan.
  const { data: clienteEfectivo } = useQuery({
    queryKey: ["consignatario-efectivo-factura", expedienteId, (exp as any)?.cliente_id],
    enabled: !!exp,
    queryFn: async () => (await fetchConsignatarioEfectivo(expedienteId, { id: (exp as any)?.cliente_id ?? null })).cliente,
  });
  // Vincular/desvincular pasa siempre por «Vincular» (reparto por renglón, montos exactos y Auditoría).
  const [vincular, setVincular] = useState<{ facturaId: string; agregar?: string; quitar?: string } | null>(null);
  const { data: vinculadas } = useQuery({
    queryKey: ["facturas-via-transporte", expedienteId],
    queryFn: async () => {
      const [{ data: asig }, { data: trs }] = await Promise.all([
        supabase.from("facturas_ecf_asignaciones").select("factura_id,monto,facturas_ecf(id,encf,eliminado_en)").eq("expediente_id", expedienteId),
        supabase.from("transportes").select("id,numero_viaje").eq("expediente_id", expedienteId).is("eliminado_en", null),
      ]);
      const propias = new Map<string, { encf: string; monto: number }>();
      for (const a of (asig ?? []) as any[]) {
        if (!a.facturas_ecf || a.facturas_ecf.eliminado_en) continue;
        const prev = propias.get(a.factura_id);
        propias.set(a.factura_id, { encf: a.facturas_ecf.encf, monto: (prev?.monto ?? 0) + Number(a.monto || 0) });
      }
      const trIds = (trs ?? []).map((t) => t.id);
      const viaTr: { tr: string; trId: string; encf: string; monto: number }[] = [];
      if (trIds.length) {
        const { data: links } = await leerPaginado(() => supabase.from("transporte_facturas_ecf").select("transporte_id,factura_ecf_id").in("transporte_id", trIds), "transporte facturas ecf");
        const fids = [...new Set((links ?? []).map((l) => l.factura_ecf_id))];
        const { data: fs } = fids.length
          ? await supabase.from("facturas_ecf").select("id,encf,monto_total,vinculo_por_linea,eliminado_en,facturas_ecf_lineas(id,transporte_id,expediente_id,valor,itbis),facturas_ecf_asignaciones(linea_id,transporte_id,expediente_id,monto)").in("id", fids)
          : { data: [] as any[] };
        for (const l of links ?? []) {
          const f = (fs ?? []).find((x: any) => x.id === l.factura_ecf_id) as any;
          if (!f || f.eliminado_en) continue;
          viaTr.push({ tr: (trs ?? []).find((t) => t.id === l.transporte_id)?.numero_viaje ?? "Transporte", trId: l.transporte_id, encf: f.encf, monto: parteAsignada(f, { transporteId: l.transporte_id }) ?? Number(f.monto_total || 0) });
        }
      }
      return { propias: [...propias.entries()].map(([id, v]) => ({ id, ...v })), viaTr };
    },
  });
  const principal = (exp as any)?.factura_ecf_id ?? null;
  return (
    <Card className="border-primary/20">
      <CardHeader className="pb-2">
        <CardTitle className="text-sm font-semibold uppercase tracking-wide text-primary">
          Factura e-CF (DGII) — requerida para Despachar
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-2">
        <FacturaEcfSelector
          value={principal}
          expedienteNumero={(exp as any)?.numero}
          onChange={(id: string | null) => {
            if (id) setVincular({ facturaId: id, agregar: `exp:${expedienteId}` });
            else if (principal) setVincular({ facturaId: principal, quitar: `exp:${expedienteId}` });
          }}
          preload={{
            cliente_id: clienteEfectivo?.id ?? (exp as any)?.cliente_id ?? null,
            monto_total: totalFact,
            expediente_id: expedienteId,
          }}
        />
        {!principal && (
          <p className="text-xs text-amber-700">
            Sin factura vinculada: el expediente no podrá pasar a estado "Despachado".
          </p>
        )}
        {!!vinculadas?.propias.length && (
          <div className="text-xs space-y-1">
            <p className="font-medium text-muted-foreground">Facturas de este Expediente (monto asignado)</p>
            {vinculadas.propias.map((f) => (
              <div key={f.id} className="flex flex-wrap items-center gap-2">
                <span className="font-mono">{f.encf}</span>
                <span className="tabular-nums">{fmtRD(f.monto)}</span>
                <Button size="sm" variant="ghost" className="h-6 px-2" onClick={() => setVincular({ facturaId: f.id })}>Ver reparto</Button>
              </div>
            ))}
          </div>
        )}
        {!!vinculadas?.viaTr.length && (
          <div className="text-xs space-y-1">
            <p className="font-medium text-muted-foreground">Facturas de sus Transportes (no cuentan como gestión aduanal)</p>
            {vinculadas.viaTr.map((v) => (
              <div key={`${v.trId}-${v.encf}`} className="flex flex-wrap items-center gap-2 text-muted-foreground">
                <Link to="/transportes/$id" params={{ id: v.trId }} className="hover:underline">{v.tr}</Link>
                <span className="font-mono">{v.encf}</span>
                <span className="tabular-nums">{fmtRD(v.monto)}</span>
              </div>
            ))}
          </div>
        )}
      </CardContent>
      <VincularFacturaDialog
        facturaId={vincular?.facturaId ?? null}
        open={!!vincular}
        onOpenChange={(v) => { if (!v) setVincular(null); }}
        agregarDestino={vincular?.agregar}
        quitarDestino={vincular?.quitar}
      />
    </Card>
  );
}

function FacturasBlock({ expedienteId, facturas }: { expedienteId: string; facturas: any[] }) {
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const empty = { concepto: CONCEPTOS_FACTURA[0], monto: 0, fecha_emision: "", fecha_pago: "", estado: "pendiente", referencia: "", notas: "" };
  const [f, setF] = useState<any>(empty);
  const [prefillEcf, setPrefillEcf] = useState<any | null>(null);
  const { data: ecfVinculada } = useQuery({
    queryKey: ["ecf-vinculada", expedienteId],
    queryFn: async () => {
      const { data: exp } = await supabase.from("expedientes").select("factura_ecf_id").eq("id", expedienteId).maybeSingle();
      const fid = (exp as any)?.factura_ecf_id;
      if (!fid) return null;
      const { data: ecf } = await supabase.from("facturas_ecf").select("id,encf,fecha_emision,monto_total,estado").eq("id", fid).maybeSingle();
      return ecf ?? null;
    },
  });

  // La sincronización de renglones de cobro solo ocurre cuando el usuario vincula/cambia la e-CF
  // (mutación link de FacturaEcfBlock); nunca de forma automática al abrir esta ficha.

  const save = useMutation({
    mutationFn: async () => {
      const payload = {
        concepto: f.concepto, monto: Number(f.monto || 0),
        fecha_emision: f.fecha_emision || null, fecha_pago: f.fecha_pago || null,
        estado: f.estado, referencia: f.referencia || null, notas: f.notas || null,
      };
      if (editingId) {
        const { error } = await supabase.from("facturas").update({ ...payload, editada_manual: true }).eq("id", editingId);
        if (error) throw error;
      } else {
        const { error } = await supabase.from("facturas").insert({ expediente_id: expedienteId, ...payload, factura_ecf_id: prefillEcf?.id ?? null, editada_manual: !!prefillEcf });
        if (error) throw error;
      }
    },
    onSuccess: () => {
      toast.success(editingId ? "Factura actualizada" : "Factura registrada");
      qc.invalidateQueries({ queryKey: ["facturas", expedienteId] });
      qc.invalidateQueries({ queryKey: ["costos_producto", expedienteId] });
      qc.invalidateQueries({ queryKey: ["costos-producto-liq", expedienteId] });
      setOpen(false); setEditingId(null); setF(empty);
    },
    onError: (e: any) => toast.error(e.message),
  });

  useBorradorExpediente(f, open, save.isPending, () => save.mutateAsync(), save.isSuccess ? save.submittedAt : undefined,
    () => { setOpen(false); setEditingId(null); setF(empty); });

  const softDel = useMutation({
    mutationFn: async (id: string) => {
      const { data: u } = await supabase.auth.getUser();
      const { error } = await supabase.from("facturas").update({ deleted_at: new Date().toISOString(), deleted_by: u.user?.id }).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Enviada a papelera");
      for (const key of ["facturas", "costos_producto", "costos-producto-liq"]) qc.invalidateQueries({ queryKey: [key, expedienteId] });
    },
  });

  const openEdit = (r: any) => {
    setEditingId(r.id);
    setF({ concepto: r.concepto, monto: Number(r.monto || 0), fecha_emision: r.fecha_emision ?? "", fecha_pago: r.fecha_pago ?? "", estado: r.estado ?? "pendiente", referencia: r.referencia ?? "", notas: r.notas ?? "" });
    setOpen(true);
  };
  const openNew = () => {
    setEditingId(null);
    const yaVinculada = ecfVinculada && facturas.some((r: any) => r.factura_ecf_id === ecfVinculada.id);
    if (ecfVinculada && !yaVinculada) {
      setPrefillEcf(ecfVinculada);
      setF({
        ...empty,
        referencia: ecfVinculada.encf ?? "",
        fecha_emision: ecfVinculada.fecha_emision ?? "",
        monto: Number(ecfVinculada.monto_total || 0),
      });
    } else {
      setPrefillEcf(null);
      setF(empty);
    }
    setOpen(true);
  };

  const subtotal = facturas.reduce((s, r) => s + Number(r.monto || 0), 0);
  const estadoBadge = (e: string) => e === "cobrada" ? "bg-[var(--success)]/15 text-[var(--success)]" : e === "anulada" ? "bg-muted text-muted-foreground" : "bg-amber-500/15 text-amber-700";

  return (
    <Card>
      <CardHeader className="flex-row items-center justify-between">
        <CardTitle className="text-base">Facturación (cobros)</CardTitle>
        <Dialog modal={false} open={open} onOpenChange={setOpen}>
          <Button size="sm" onClick={openNew}><Plus className="h-4 w-4 mr-1" />Agregar factura</Button>
          <DialogContent fijo>
            <DialogHeader><DialogTitle>{editingId ? "Editar factura" : "Nueva factura"}</DialogTitle></DialogHeader>
            <DialogBody className="grid content-start gap-4">
            {!editingId && prefillEcf && (
              <p className="text-xs text-muted-foreground bg-muted/40 rounded-md px-3 py-2">
                Datos prellenados desde la e-CF vinculada <span className="font-medium">{prefillEcf.encf}</span>. Puedes ajustarlos antes de guardar.
              </p>
            )}
            <div className="grid gap-3">
              <div className="grid gap-1.5"><Label>Concepto</Label>
                <Select value={f.concepto} onValueChange={(v) => setF({ ...f, concepto: v })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>{CONCEPTOS_FACTURA.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="grid gap-1.5"><Label>Monto (DOP)</Label><Input type="number" step="0.01" value={f.monto} onChange={(e) => setF({ ...f, monto: e.target.value })} /></div>
                <div className="grid gap-1.5"><Label>Estado</Label>
                  <Select value={f.estado} onValueChange={(v) => setF({ ...f, estado: v })}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>{ESTADOS_FACTURA.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}</SelectContent>
                  </Select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="grid gap-1.5"><Label>Fecha emisión</Label><Input type="date" value={f.fecha_emision} onChange={(e) => setF({ ...f, fecha_emision: e.target.value })} /></div>
                <div className="grid gap-1.5"><Label>Fecha pago</Label><Input type="date" value={f.fecha_pago} onChange={(e) => setF({ ...f, fecha_pago: e.target.value })} /></div>
              </div>
              <div className="grid gap-1.5"><Label>Referencia / N° factura</Label><Input value={f.referencia} onChange={(e) => setF({ ...f, referencia: e.target.value })} /></div>
              <div className="grid gap-1.5"><Label>Notas</Label><Textarea rows={2} value={f.notas} onChange={(e) => setF({ ...f, notas: e.target.value })} /></div>
            </div>
            </DialogBody>
            <DialogFooter><Button onClick={() => save.mutate()} disabled={save.isPending}>Guardar</Button></DialogFooter>
          </DialogContent>
        </Dialog>
      </CardHeader>
      <CardContent className="p-0"><TablaInterior nombre="Facturas del Expediente" alto>
        <table className="w-full text-sm">
          <thead className="text-xs text-muted-foreground border-b bg-muted/30">
            <tr>
              <th data-tabla-id className="text-left px-4 py-2">Concepto</th>
              <th className="text-left">Referencia</th>
              <th className="text-left">Emisión</th>
              <th className="text-left">Pago</th>
              <th className="text-left">Estado</th>
              <th className="text-right">Monto</th>
              <th data-tabla-acciones className="text-right pr-4 w-24">Acciones</th>
            </tr>
          </thead>
          <tbody>
            {facturas.map((r) => (
              <tr key={r.id} className="border-b last:border-0">
                <td data-tabla-id className="px-4 py-2">{r.concepto}</td>
                <td className="text-xs text-muted-foreground">{r.referencia || "—"}</td>
                <td className="text-xs">{fmtLocalDate(r.fecha_emision)}</td>
                <td className="text-xs">{fmtLocalDate(r.fecha_pago)}</td>
                <td><Badge variant="outline" className={estadoBadge(r.estado)}>{r.estado}</Badge></td>
                <td className="text-right font-medium">{fmtDOP(Number(r.monto))}</td>
                <td data-tabla-acciones className="text-right pr-4">
                  <div className="inline-flex gap-1">
                    <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => openEdit(r)}><Pencil className="h-3.5 w-3.5" /></Button>
                    <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive" onClick={() => { if (confirm("¿Enviar esta factura a la papelera?")) softDel.mutate(r.id); }}><Trash2 className="h-3.5 w-3.5" /></Button>
                  </div>
                </td>
              </tr>
            ))}
            {facturas.length === 0 && <tr><td colSpan={7} className="px-4 py-6 text-center text-muted-foreground">Sin facturas registradas.</td></tr>}
            {facturas.length > 0 && (
              <tr data-tabla-fila="total" className="bg-muted/20 font-medium">
                <td colSpan={5} className="px-4 py-2 text-right">Subtotal</td>
                <td className="text-right">{fmtDOP(subtotal)}</td>
                <td data-tabla-acciones></td>
              </tr>
            )}
          </tbody>
        </table>
      </TablaInterior></CardContent>
    </Card>
  );
}

function GastosBlock({ expedienteId, gastos }: { expedienteId: string; gastos: any[] }) {
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const empty = {
    concepto: "", monto: 0, fecha: "", proveedor: "", es_reembolso: REEMBOLSO_INICIAL_NUEVO, notas: "",
    rnc_cedula_proveedor: "", tipo_id_proveedor: "", ncf_proveedor: "", tipo_ncf_proveedor: "",
    ncf_modificado: "", monto_facturado: 0, itbis_facturado: 0, itbis_retenido: 0, isr_retenido: 0,
    forma_pago: "",
    tipo_bienes_servicios: "" as string,
    monto_facturado_servicios: 0, monto_facturado_bienes: 0,
    tipo_retencion_isr: "" as string,
    itbis_proporcionalidad_349: 0, itbis_llevado_costo: 0,
    itbis_percibido_compras: 0, isr_percibido_compras: 0,
    impuesto_selectivo_consumo: 0, otros_impuestos_tasas: 0, monto_propina_legal: 0,
  };
  const [f, setF] = useState<any>(empty);
  const [file, setFile] = useState<File | null>(null);
  const [crearCxp, setCrearCxp] = useState(false);
  const [cxpVence, setCxpVence] = useState<string>("");
  const [conceptoOtro, setConceptoOtro] = useState(false);
  const [fiscalAbierto, setFiscalAbierto] = useState(false);

  const { data: conceptosCatalogo } = useQuery({
    queryKey: ["catalogo_conceptos_gasto", "formulario-gasto"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("catalogo_conceptos_gasto")
        .select("codigo,nombre,es_reembolso_defecto")
        .order("nombre");
      if (error) throw error;
      return (data ?? []).map((r) => ({ nombre: r.nombre, es_reembolso_defecto: !!r.es_reembolso_defecto })) as ConceptoGastoCatalogo[];
    },
    staleTime: 5 * 60_000,
  });
  const conceptosDetalle = conceptosCatalogo ?? [];
  const conceptos = conceptosDetalle.map((c) => c.nombre);

  // Abre el bloque fiscal si el proveedor elegido ya tiene RNC/NCF guardados en otro gasto.
  useEffect(() => {
    const nombre = (f.proveedor || "").trim();
    if (!open || fiscalAbierto || !nombre) return;
    let cancelado = false;
    const t = setTimeout(async () => {
      const { data } = await supabase
        .from("gastos")
        .select("id")
        .eq("proveedor", nombre)
        .is("deleted_at", null)
        .or("rnc_cedula_proveedor.not.is.null,ncf_proveedor.not.is.null")
        .limit(1);
      if (!cancelado && (data?.length ?? 0) > 0) setFiscalAbierto(true);
    }, 500);
    return () => { cancelado = true; clearTimeout(t); };
  }, [open, fiscalAbierto, f.proveedor]);




  const save = useMutation({
    mutationFn: async () => {
      let adjunto_path: string | null | undefined = undefined;
      if (file) {
        const path = `expedientes/${expedienteId}/gastos/${Date.now()}-${nombreArchivoStorage(file.name)}`;
        const { error: upErr } = await supabase.storage.from("documentos").upload(path, await optimizarArchivo(file));
        if (upErr) throw upErr;
        adjunto_path = path;
      }
      // Validaciones opcionales de formato
      const rnc = (f.rnc_cedula_proveedor || "").trim();
      if (rnc && !/^\d{9}$|^\d{11}$/.test(rnc)) throw new Error("RNC/Cédula debe tener 9 u 11 dígitos numéricos");
      const ncf = (f.ncf_proveedor || "").trim().toUpperCase();
      if (ncf && !/^[A-Z0-9]{11}$|^[A-Z0-9]{13}$/.test(ncf)) throw new Error("NCF debe tener 11 o 13 caracteres alfanuméricos");
      const ncfMod = (f.ncf_modificado || "").trim().toUpperCase();
      if (ncfMod && !/^[A-Z0-9]{11}$|^[A-Z0-9]{13}$/.test(ncfMod)) throw new Error("NCF modificado debe tener 11 o 13 caracteres alfanuméricos");

      const mfServ = Number(f.monto_facturado_servicios || 0);
      const mfBien = Number(f.monto_facturado_bienes || 0);
      const payload: any = {
        concepto: f.concepto, monto: Number(f.monto || 0),
        fecha: f.fecha || null, proveedor: f.proveedor || null,
        es_reembolso: !!f.es_reembolso, notas: f.notas || null,
        rnc_cedula_proveedor: rnc || null,
        tipo_id_proveedor: f.tipo_id_proveedor || null,
        ncf_proveedor: ncf || null,
        tipo_ncf_proveedor: f.tipo_ncf_proveedor || null,
        ncf_modificado: ncfMod || null,
        monto_facturado: mfServ + mfBien,
        monto_facturado_servicios: mfServ,
        monto_facturado_bienes: mfBien,
        itbis_facturado: Number(f.itbis_facturado || 0),
        itbis_retenido: Number(f.itbis_retenido || 0),
        isr_retenido: Number(f.isr_retenido || 0),
        forma_pago: f.forma_pago || null,
        tipo_bienes_servicios: f.tipo_bienes_servicios ? Number(f.tipo_bienes_servicios) : null,
        tipo_retencion_isr: f.tipo_retencion_isr ? Number(f.tipo_retencion_isr) : null,
        itbis_proporcionalidad_349: Number(f.itbis_proporcionalidad_349 || 0),
        itbis_llevado_costo: Number(f.itbis_llevado_costo || 0),
        itbis_percibido_compras: Number(f.itbis_percibido_compras || 0),
        isr_percibido_compras: Number(f.isr_percibido_compras || 0),
        impuesto_selectivo_consumo: Number(f.impuesto_selectivo_consumo || 0),
        otros_impuestos_tasas: Number(f.otros_impuestos_tasas || 0),
        monto_propina_legal: Number(f.monto_propina_legal || 0),
      };
      if (adjunto_path !== undefined) payload.adjunto_path = adjunto_path;

      let gastoId = editingId;
      if (editingId) {
        const { error } = await supabase.from("gastos").update(payload).eq("id", editingId);
        if (error) throw error;
      } else {
        const { data: ins, error } = await supabase.from("gastos").insert({ expediente_id: expedienteId, ...payload }).select("id").single();
        if (error) throw error;
        gastoId = ins.id;
      }

      let cxpCreada = false;
      if (crearCxp) {
        const proveedorNombre = (f.proveedor || "").trim() || (rnc || "").trim() || (f.concepto || "").trim();
        const montoCxp = (payload.monto_facturado && payload.monto_facturado > 0) ? payload.monto_facturado : Number(f.monto || 0);
        const { data: u } = await supabase.auth.getUser();
        const { error: cxpErr } = await supabase.from("cuentas_por_pagar").insert({
          gasto_id: gastoId,
          expediente_id: expedienteId,
          proveedor_nombre: proveedorNombre,
          proveedor_rnc: rnc || null,
          monto_total: montoCxp,
          moneda: "DOP",
          fecha_factura: f.fecha || null,
          fecha_vencimiento: cxpVence || null,
          estado: "pendiente",
          notas: "Generado automáticamente desde gasto",
          created_by: u.user?.id,
        });
        if (cxpErr) throw new Error(`Gasto guardado, pero falló la cuenta por pagar: ${cxpErr.message}`);
        cxpCreada = true;
      }
      return { cxpCreada };
    },
    onSuccess: (r) => {
      toast.success(
        r?.cxpCreada
          ? (editingId ? "Gasto actualizado y cuenta por pagar creada" : "Gasto registrado y cuenta por pagar creada")
          : (editingId ? "Gasto actualizado" : "Gasto registrado")
      );
      qc.invalidateQueries({ queryKey: ["gastos", expedienteId] });
      setOpen(false); setEditingId(null); setF(empty); setFile(null); setCrearCxp(false); setCxpVence(""); setFiscalAbierto(false);
    },
    onError: (e: any) => toast.error(e.message),
  });
  // Un solo punto de guardado para los botones del encabezado y del pie.
  const guardarGasto = () => { if (!save.isPending) save.mutate(); };
  const descartarGasto = () => { setOpen(false); setEditingId(null); setF(empty); setFile(null); setCrearCxp(false); setCxpVence(""); setConceptoOtro(false); setFiscalAbierto(false); };

  useBorradorExpediente([f, file?.name, crearCxp, cxpVence], open, save.isPending, () => save.mutateAsync(), save.isSuccess ? save.submittedAt : undefined,
    descartarGasto);

  const softDel = useMutation({
    mutationFn: async (id: string) => {
      const { data: u } = await supabase.auth.getUser();
      const { error } = await supabase.from("gastos").update({ deleted_at: new Date().toISOString(), deleted_by: u.user?.id }).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => { toast.success("Enviado a papelera"); qc.invalidateQueries({ queryKey: ["gastos", expedienteId] }); },
  });

  const openEdit = (r: any) => {
    setEditingId(r.id);
    setF({
      concepto: r.concepto, monto: Number(r.monto || 0), fecha: r.fecha ?? "",
      proveedor: r.proveedor ?? "", es_reembolso: !!r.es_reembolso, notas: r.notas ?? "",
      rnc_cedula_proveedor: r.rnc_cedula_proveedor ?? "",
      tipo_id_proveedor: r.tipo_id_proveedor ?? "",
      ncf_proveedor: r.ncf_proveedor ?? "",
      tipo_ncf_proveedor: r.tipo_ncf_proveedor ?? "",
      ncf_modificado: r.ncf_modificado ?? "",
      monto_facturado: Number(r.monto_facturado ?? 0),
      itbis_facturado: Number(r.itbis_facturado ?? 0),
      itbis_retenido: Number(r.itbis_retenido ?? 0),
      isr_retenido: Number(r.isr_retenido ?? 0),
      forma_pago: r.forma_pago ?? "",
      tipo_bienes_servicios: r.tipo_bienes_servicios != null ? String(r.tipo_bienes_servicios) : "",
      monto_facturado_servicios: Number(r.monto_facturado_servicios ?? 0),
      monto_facturado_bienes: Number(r.monto_facturado_bienes ?? 0),
      tipo_retencion_isr: r.tipo_retencion_isr != null ? String(r.tipo_retencion_isr) : "",
      itbis_proporcionalidad_349: Number(r.itbis_proporcionalidad_349 ?? 0),
      itbis_llevado_costo: Number(r.itbis_llevado_costo ?? 0),
      itbis_percibido_compras: Number(r.itbis_percibido_compras ?? 0),
      isr_percibido_compras: Number(r.isr_percibido_compras ?? 0),
      impuesto_selectivo_consumo: Number(r.impuesto_selectivo_consumo ?? 0),
      otros_impuestos_tasas: Number(r.otros_impuestos_tasas ?? 0),
      monto_propina_legal: Number(r.monto_propina_legal ?? 0),
    });
    setFile(null);
    setConceptoOtro(Boolean(r.concepto) && !conceptos.includes(r.concepto));
    setFiscalAbierto(tieneDatosFiscales(r));
    setOpen(true);
  };
  const openNew = () => { setEditingId(null); setF(empty); setFile(null); setCrearCxp(false); setCxpVence(""); setConceptoOtro(false); setFiscalAbierto(false); setOpen(true); };

  const subtotal = gastos.reduce((s, r) => s + (r.es_reembolso ? -Number(r.monto || 0) : Number(r.monto || 0)), 0);


  return (
    <Card>
      <CardHeader className="flex-row items-center justify-between gap-3 flex-wrap">
        <CardTitle className="text-base">Gastos operativos</CardTitle>
        <ReembolsoEstadoControl expedienteId={expedienteId} />
        <Dialog modal={false} open={open} onOpenChange={setOpen}>
          <Button size="sm" onClick={openNew}><Plus className="h-4 w-4 mr-1" />Agregar gasto</Button>
          <DialogContent fijo>
            <DialogHeader className="flex-row items-center justify-between gap-3 space-y-0">
              <DialogTitle>{editingId ? "Editar gasto" : "Nuevo gasto"}</DialogTitle>
              <Button size="sm" onClick={guardarGasto} disabled={save.isPending}>{save.isPending ? "Guardando…" : "Guardar"}</Button>
            </DialogHeader>
            <DialogBody className="grid gap-3">
              <div className="grid gap-1.5"><Label>Concepto</Label>
                <Select
                  value={(conceptoOtro || (!!f.concepto && conceptos.length > 0 && !conceptos.includes(f.concepto))) ? "__otro__" : (f.concepto || "")}
                  onValueChange={(v) => {
                    if (v === "__otro__") { setConceptoOtro(true); setF({ ...f, concepto: "" }); return; }
                    setConceptoOtro(false);
                    setF({ ...f, concepto: v, es_reembolso: reembolsoPorConcepto(v, conceptosDetalle, !!f.es_reembolso) });
                  }}
                >
                  <SelectTrigger><SelectValue placeholder="Seleccione un concepto" /></SelectTrigger>
                  <SelectContent>
                    {conceptos.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}
                    <SelectItem value="__otro__">Otro (escribir)</SelectItem>
                  </SelectContent>
                </Select>
                {(conceptoOtro || (!!f.concepto && conceptos.length > 0 && !conceptos.includes(f.concepto))) && (
                  <Input
                    autoFocus
                    placeholder="Escriba el concepto"
                    value={f.concepto}
                    onChange={(e) => setF({ ...f, concepto: e.target.value })}
                  />
                )}
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="grid gap-1.5"><Label>Monto (DOP)</Label><Input type="number" step="0.01" value={f.monto} onChange={(e) => setF({ ...f, monto: e.target.value })} /></div>
                <div className="grid gap-1.5"><Label>Fecha</Label><Input type="date" value={f.fecha} onChange={(e) => setF({ ...f, fecha: e.target.value })} /></div>
              </div>
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" checked={f.es_reembolso} onChange={(e) => setF({ ...f, es_reembolso: e.target.checked })} />
                Es reembolso (resta del total)
              </label>
              <div className="grid gap-1.5 min-w-0"><Label>Proveedor</Label>{f.concepto === "Honorarios de terceros"
                ? <GestorHonorariosSelect value={f.proveedor} onChange={(v) => setF({ ...f, proveedor: v })} />
                : <Input value={f.proveedor} onChange={(e) => setF({ ...f, proveedor: e.target.value })} />}</div>

              <Collapsible open={fiscalAbierto} onOpenChange={setFiscalAbierto} className="border rounded-md bg-muted/20">
                <div className="flex items-center justify-between gap-2 flex-wrap p-3">
                  <CollapsibleTrigger asChild>
                    <button type="button" className="group flex items-center gap-1.5 text-left text-sm font-semibold min-w-0" aria-label="Mostrar u ocultar datos fiscales del proveedor">
                      <ChevronDown className="h-4 w-4 shrink-0 -rotate-90 transition-transform motion-reduce:transition-none group-data-[state=open]:rotate-0" />
                      <span>Datos fiscales del proveedor <span className="text-xs font-normal text-muted-foreground">(opcional · Reporte 606)</span></span>
                    </button>
                  </CollapsibleTrigger>
                  <EscanearFacturaButton onExtracted={(d) => { setFiscalAbierto(true); setF((prev: any) => ({
                    ...prev,
                    proveedor: prev.proveedor || d.proveedor_nombre || "",
                    concepto: prev.concepto || d.concepto || "",
                    fecha: d.fecha || prev.fecha,
                    rnc_cedula_proveedor: d.rnc_cedula_proveedor ?? prev.rnc_cedula_proveedor,
                    tipo_id_proveedor: d.tipo_id_proveedor ?? prev.tipo_id_proveedor,
                    ncf_proveedor: d.ncf_proveedor ?? prev.ncf_proveedor,
                    ncf_modificado: d.ncf_modificado ?? prev.ncf_modificado,
                    monto_facturado_servicios: d.monto_facturado_servicios ?? prev.monto_facturado_servicios,
                    monto_facturado_bienes: d.monto_facturado_bienes ?? prev.monto_facturado_bienes,
                    itbis_facturado: d.itbis_facturado ?? prev.itbis_facturado,
                  })); }} />
                </div>
                <CollapsibleContent className="space-y-3 px-3 pb-3">
                <div className="grid grid-cols-2 gap-3">
                  <div className="grid gap-1.5">
                    <Label>Tipo ID</Label>
                    <Select value={f.tipo_id_proveedor || "__none"} onValueChange={(v) => setF({ ...f, tipo_id_proveedor: v === "__none" ? "" : v })}>
                      <SelectTrigger><SelectValue placeholder="—" /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="__none">—</SelectItem>
                        <SelectItem value="RNC">RNC</SelectItem>
                        <SelectItem value="CEDULA">Cédula</SelectItem>
                        <SelectItem value="PASAPORTE">Pasaporte</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="grid gap-1.5">
                    <Label>RNC / Cédula</Label>
                    <Input value={f.rnc_cedula_proveedor} onChange={(e) => setF({ ...f, rnc_cedula_proveedor: e.target.value.replace(/\D/g, "") })} placeholder="9 u 11 dígitos" maxLength={11} />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="grid gap-1.5">
                    <Label>NCF</Label>
                    <Input value={f.ncf_proveedor} onChange={(e) => setF({ ...f, ncf_proveedor: e.target.value.toUpperCase() })} placeholder="11 o 13 caracteres" maxLength={13} />
                  </div>
                  <div className="grid gap-1.5">
                    <Label>Tipo NCF</Label>
                    <Input value={f.tipo_ncf_proveedor} onChange={(e) => setF({ ...f, tipo_ncf_proveedor: e.target.value })} placeholder="Ej: 01, 02, 11…" />
                  </div>
                </div>
                <div className="grid gap-1.5">
                  <Label>NCF modificado (si aplica)</Label>
                  <Input value={f.ncf_modificado} onChange={(e) => setF({ ...f, ncf_modificado: e.target.value.toUpperCase() })} placeholder="NCF original modificado por nota crédito/débito" maxLength={13} />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="grid gap-1.5">
                    <Label>Tipo bienes / servicios (606)</Label>
                    <Select value={f.tipo_bienes_servicios || "__none"} onValueChange={(v) => setF({ ...f, tipo_bienes_servicios: v === "__none" ? "" : v })}>
                      <SelectTrigger><SelectValue placeholder="—" /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="__none">—</SelectItem>
                        {TIPOS_BIENES_SERVICIOS.map(o => <SelectItem key={o.v} value={String(o.v)}>{o.l}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="grid gap-1.5">
                    <Label>Tipo retención ISR</Label>
                    <Select value={f.tipo_retencion_isr || "__none"} onValueChange={(v) => setF({ ...f, tipo_retencion_isr: v === "__none" ? "" : v })}>
                      <SelectTrigger><SelectValue placeholder="—" /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="__none">—</SelectItem>
                        {TIPOS_RETENCION_ISR.map(o => <SelectItem key={o.v} value={String(o.v)}>{o.l}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="grid gap-1.5"><Label>Monto facturado servicios</Label><Input type="number" step="0.01" value={f.monto_facturado_servicios} onChange={(e) => setF({ ...f, monto_facturado_servicios: e.target.value })} /></div>
                  <div className="grid gap-1.5"><Label>Monto facturado bienes</Label><Input type="number" step="0.01" value={f.monto_facturado_bienes} onChange={(e) => setF({ ...f, monto_facturado_bienes: e.target.value })} /></div>
                  <div className="grid gap-1.5"><Label>ITBIS facturado</Label><Input type="number" step="0.01" value={f.itbis_facturado} onChange={(e) => setF({ ...f, itbis_facturado: e.target.value })} /></div>
                  <div className="grid gap-1.5"><Label>ITBIS retenido</Label><Input type="number" step="0.01" value={f.itbis_retenido} onChange={(e) => setF({ ...f, itbis_retenido: e.target.value })} /></div>
                  <div className="grid gap-1.5"><Label>ISR retenido</Label><Input type="number" step="0.01" value={f.isr_retenido} onChange={(e) => setF({ ...f, isr_retenido: e.target.value })} /></div>
                </div>
                <div className="text-xs text-muted-foreground">
                  Monto facturado total: <b>{(Number(f.monto_facturado_servicios || 0) + Number(f.monto_facturado_bienes || 0)).toFixed(2)}</b>
                </div>
                <div className="grid gap-1.5">
                  <Label>Forma de pago</Label>
                  <Select value={f.forma_pago || "__none"} onValueChange={(v) => setF({ ...f, forma_pago: v === "__none" ? "" : v })}>
                    <SelectTrigger><SelectValue placeholder="—" /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="__none">—</SelectItem>
                      <SelectItem value="efectivo">Efectivo</SelectItem>
                      <SelectItem value="cheque_transferencia">Cheque / Transferencia</SelectItem>
                      <SelectItem value="tarjeta">Tarjeta</SelectItem>
                      <SelectItem value="credito">Crédito</SelectItem>
                      <SelectItem value="permuta">Permuta</SelectItem>
                      <SelectItem value="nota_credito">Nota de crédito</SelectItem>
                      <SelectItem value="mixto">Mixto</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="rounded border bg-background/60 p-3 space-y-2">
                  <label className="flex items-start gap-2 text-sm">
                    <input type="checkbox" className="mt-1" checked={crearCxp} onChange={(e) => setCrearCxp(e.target.checked)} />
                    <span>También crear cuenta por pagar vinculada a este proveedor</span>
                  </label>
                  {crearCxp && (
                    <div className="grid gap-1.5">
                      <Label className="text-xs">Fecha de vencimiento del pago (opcional)</Label>
                      <Input type="date" value={cxpVence} onChange={(e) => setCxpVence(e.target.value)} />
                    </div>
                  )}
                </div>
                <details className="rounded border bg-background/60">
                  <summary className="cursor-pointer text-xs font-medium px-3 py-2 select-none">Detalles fiscales avanzados (opcional)</summary>
                  <div className="p-3 space-y-2 border-t">
                    <div className="grid grid-cols-2 gap-3">
                      <div className="grid gap-1.5"><Label className="text-xs">ITBIS sujeto proporcionalidad (Art. 349)</Label><Input type="number" step="0.01" value={f.itbis_proporcionalidad_349} onChange={(e) => setF({ ...f, itbis_proporcionalidad_349: e.target.value })} /></div>
                      <div className="grid gap-1.5"><Label className="text-xs">ITBIS llevado al costo</Label><Input type="number" step="0.01" value={f.itbis_llevado_costo} onChange={(e) => setF({ ...f, itbis_llevado_costo: e.target.value })} /></div>
                      <div className="grid gap-1.5"><Label className="text-xs">ITBIS percibido en compras</Label><Input type="number" step="0.01" value={f.itbis_percibido_compras} onChange={(e) => setF({ ...f, itbis_percibido_compras: e.target.value })} /></div>
                      <div className="grid gap-1.5"><Label className="text-xs">ISR percibido en compras</Label><Input type="number" step="0.01" value={f.isr_percibido_compras} onChange={(e) => setF({ ...f, isr_percibido_compras: e.target.value })} /></div>
                      <div className="grid gap-1.5"><Label className="text-xs">Impuesto Selectivo al Consumo</Label><Input type="number" step="0.01" value={f.impuesto_selectivo_consumo} onChange={(e) => setF({ ...f, impuesto_selectivo_consumo: e.target.value })} /></div>
                      <div className="grid gap-1.5"><Label className="text-xs">Otros impuestos / tasas</Label><Input type="number" step="0.01" value={f.otros_impuestos_tasas} onChange={(e) => setF({ ...f, otros_impuestos_tasas: e.target.value })} /></div>
                      <div className="grid gap-1.5"><Label className="text-xs">Monto propina legal</Label><Input type="number" step="0.01" value={f.monto_propina_legal} onChange={(e) => setF({ ...f, monto_propina_legal: e.target.value })} /></div>
                    </div>
                  </div>
                </details>
                </CollapsibleContent>
              </Collapsible>
              <div className="grid gap-1.5"><Label>Adjunto</Label><Input type="file" onChange={(e) => setFile(e.target.files?.[0] ?? null)} /></div>
              <div className="grid gap-1.5"><Label>Notas</Label><Textarea rows={2} value={f.notas} onChange={(e) => setF({ ...f, notas: e.target.value })} /></div>
            </DialogBody>
            <DialogFooter className="gap-2 sm:gap-0">
              <Button variant="outline" onClick={descartarGasto} disabled={save.isPending}>Cancelar</Button>
              <Button onClick={guardarGasto} disabled={save.isPending}>{save.isPending ? "Guardando…" : "Guardar"}</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </CardHeader>
      <CardContent className="p-0"><TablaInterior nombre="Gastos del Expediente" alto>
        <table className="w-full text-sm">
          <thead className="text-xs text-muted-foreground border-b bg-muted/30">
            <tr>
              <th data-tabla-id className="text-left px-4 py-2">Concepto</th>
              <th className="text-left">Notas</th>
              <th className="text-left">Proveedor</th>
              <th className="text-left">Fecha</th>
              <th className="text-left">Adjunto</th>
              <th className="text-right">Monto</th>
              <th data-tabla-acciones className="text-right pr-4 w-24">Acciones</th>
            </tr>
          </thead>
          <tbody>
            {gastos.map((r: any) => (
              <tr key={r.id} className="border-b last:border-0">
                <td data-tabla-id className="px-4 py-2">{r.concepto}{r.es_reembolso && <Badge variant="outline" className="ml-2 text-xs">reembolso</Badge>}{r.concepto === "Honorarios de terceros" && (
                  <Badge variant={r.pago_estado === "pagado" ? "secondary" : "outline"} className="ml-2 text-xs font-normal" title={r.fecha_pago ? `Pagado el ${fmtLocalDate(r.fecha_pago)}` : "Pago al gestor pendiente"}>
                    {r.pago_estado === "pagado" ? `Pagado ${fmtLocalDate(r.fecha_pago)}` : "Pago pendiente"}
                  </Badge>
                )}</td>
                <td className="text-xs text-muted-foreground max-w-[220px]">
                  {r.notas ? <span className="block truncate" title={r.notas}>{r.notas}</span> : "—"}
                </td>
                <td className="text-xs text-muted-foreground">{r.proveedor || "—"}</td>
                <td className="text-xs">{fmtLocalDate(r.fecha)}</td>
                <td>{r.adjunto_path ? <DocumentoPreviewButton path={r.adjunto_path} variant="link" size="sm" className="h-auto p-0" icon={<FileText className="h-3.5 w-3.5 mr-1" />} label="Ver" /> : <span className="text-xs text-muted-foreground">—</span>}</td>
                <td className={`text-right font-medium ${r.es_reembolso ? "text-[var(--success)]" : ""}`}>{r.es_reembolso ? "−" : ""}{fmtDOP(Number(r.monto))}</td>
                <td data-tabla-acciones className="text-right pr-4">
                  <div className="inline-flex gap-1">
                    <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => openEdit(r)}><Pencil className="h-3.5 w-3.5" /></Button>
                    <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive" onClick={() => { if (confirm("¿Enviar este gasto a la papelera?")) softDel.mutate(r.id); }}><Trash2 className="h-3.5 w-3.5" /></Button>
                  </div>
                </td>
              </tr>
            ))}
            {gastos.length === 0 && <tr><td colSpan={7} className="px-4 py-6 text-center text-muted-foreground">Sin gastos registrados.</td></tr>}
            {gastos.length > 0 && (
              <tr data-tabla-fila="total" className="bg-muted/20 font-medium">
                <td colSpan={5} className="px-4 py-2 text-right">Subtotal (neto)</td>
                <td className="text-right">{fmtDOP(subtotal)}</td>
                <td data-tabla-acciones></td>
              </tr>
            )}
          </tbody>
        </table>
      </TablaInterior></CardContent>
    </Card>
  );
}


const AUDITORIA_PASO = 100;

function TabAuditoria({ expedienteId }: { expedienteId: string }) {
  // Se muestran las últimas 100 líneas con el total real; «Ver más» trae otras 100 cada vez.
  const [limite, setLimite] = useState(AUDITORIA_PASO);
  const { data: resultado, error, isLoading, isFetching } = useQuery({
    queryKey: ["auditoria", expedienteId, limite],
    placeholderData: (previo) => previo,
    queryFn: async () => {
      const [directas, almacenamiento] = await Promise.all([
        supabase.from("auditoria").select("*", { count: "exact" }).eq("entidad_id", expedienteId).order("created_at", { ascending: false }).order("id").limit(limite),
        supabase.from("auditoria").select("*", { count: "exact" }).eq("entidad", "almacenamiento").filter("cambios->>rutas", "ilike", `%${expedienteId}/%`).order("created_at", { ascending: false }).order("id").limit(limite),
      ]);
      if (directas.error) throw directas.error;
      if (almacenamiento.error) throw almacenamiento.error;
      const filas = combinarAuditoriasExpediente(directas.data ?? [], almacenamiento.data ?? [], limite);
      // Con las dos lecturas completas, el total es lo que hay en pantalla (una línea puede venir por las dos vías).
      const todoLeido = (directas.data?.length ?? 0) < limite && (almacenamiento.data?.length ?? 0) < limite;
      return { filas, total: todoLeido ? filas.length : Math.max(filas.length, (directas.count ?? 0) + (almacenamiento.count ?? 0)) };
    },
  });
  const data = resultado?.filas ?? [];
  const total = resultado?.total ?? 0;
  const nombresAud = useNombresUsuarios(data.map((a: any) => a.usuario_id));
  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0">
        <CardTitle className="text-base">Bitácora</CardTitle>
        {total > 0 && (
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <span aria-live="polite">{total > data.length ? `Últimas ${data.length} de ${total}` : `${total} ${total === 1 ? "línea" : "líneas"}`}</span>
            {total > data.length && (
              <Button variant="outline" size="sm" className="h-7 text-xs" disabled={isFetching} onClick={() => setLimite((n) => n + AUDITORIA_PASO)}>
                {isFetching ? "Cargando…" : "Ver más"}
              </Button>
            )}
          </div>
        )}
      </CardHeader>
      <CardContent className="p-0 overflow-auto max-h-[70vh]">
        <table className="w-full text-sm">
          <thead className="sticky-table-header text-xs text-muted-foreground border-b bg-muted/30">
            <tr><th className="text-left px-4 py-2">Fecha</th><th className="text-left">Usuario</th><th className="text-left">Entidad</th><th className="text-left">Acción</th></tr>
          </thead>
          <tbody>
            {data.map((a: any) => {
              const descripcion = describirAuditoria(a);
              const etiquetaPrueba = etiquetaPruebaAuditoria(a, data);
              return (
                <tr key={a.id} className="border-b last:border-0">
                  <td className="px-4 py-2 text-xs whitespace-nowrap">{fmtFechaHora(a.created_at)}</td>
                  <td className="text-xs">{a.usuario_id ? nombresAud[a.usuario_id] ?? "Usuario" : <span className="text-muted-foreground">—</span>}</td>
                  <td className="text-xs text-muted-foreground">{a.entidad}</td>
                  <td className={`text-xs ${descripcion === a.accion ? "font-mono" : ""}`} title={a.cambios?.archivo_anterior ? `Anterior: ${a.cambios.archivo_anterior}\nNuevo: ${a.cambios.archivo_nuevo ?? ""}` : undefined}>
                    {descripcion}{etiquetaPrueba && descripcion !== etiquetaPrueba ? <span className="block text-[11px] text-muted-foreground">{etiquetaPrueba}</span> : null}
                  </td>
                </tr>
              );
            })}
            {isLoading && <tr><td colSpan={4} className="px-4 py-8 text-center text-muted-foreground">Cargando Bitácora…</td></tr>}
            {error && <tr><td colSpan={4} className="px-4 py-8 text-center text-destructive">No se pudo cargar la Bitácora: {error instanceof Error ? error.message : "error desconocido"}</td></tr>}
            {!isLoading && !error && data.length === 0 && <tr><td colSpan={4} className="px-4 py-8 text-center text-muted-foreground">Sin registros aún.</td></tr>}
          </tbody>
        </table>
      </CardContent>
    </Card>
  );
}

function TabPermisosExp({ expedienteId }: { expedienteId: string }) {
  const [editor, setEditor] = useState<string | null>(null);
  const registro = useGuardadoExpediente();
  const { data } = useQuery({
    queryKey: ["permisos-por-expediente", expedienteId],
    queryFn: async () => (await supabase.from("permisos").select("*").eq("expediente_id", expedienteId).is("eliminado_en", null).order("created_at", { ascending: false })).data ?? [],
  });
  const TIPOS: Record<string, string> = { sanitario:"Sanitario", fitosanitario:"Fitosanitario", zoosanitario:"Zoosanitario", indocal:"INDOCAL", ambiental:"Ambiental", agricola:"Agrícola", ministerio_salud:"Ministerio de Salud", otro:"Otro" };
  const ESTADOS: Record<string, string> = { solicitado:"Solicitado", pendiente_pago:"Pendiente de Pago", en_tramite:"En trámite", aprobado:"Aprobado", rechazado:"Rechazado", vencido:"Vencido" };
  return (
    <Card>
      <CardHeader className="flex-row items-center justify-between">
        <CardTitle className="text-base">Permisos VUCE vinculados ({data?.length ?? 0})</CardTitle>
        <Button asChild size="sm"><Link to="/permisos/nuevo" search={{ expediente: expedienteId }}><Plus className="h-4 w-4 mr-1" /> Agregar Permiso VUCE</Link></Button>
      </CardHeader>
      {editor && <PermisoForm key={editor} mode="edit" id={editor} expedienteId={expedienteId} embedded onSaved={() => setEditor(null)} />}
      <CardContent className="p-0">
        {(!data || data.length === 0) ? (
          <div className="px-4 py-8 text-center text-muted-foreground text-sm">Sin permisos VUCE vinculados.</div>
        ) : (
          <TablaInterior nombre="Permisos VUCE del Expediente"><table className="w-full text-sm">
            <thead className="text-xs text-muted-foreground border-b bg-muted/20">
              <tr>
                <th data-tabla-id className="text-left px-4 py-2">N° Permiso VUCE</th>
                <th className="text-left">Tipo</th>
                <th className="text-left">Institución</th>
                <th className="text-left">Estado</th>
                <th className="text-left">Aprobado</th>
                <th className="text-left">Emisión</th>
                <th className="text-left">Vence</th>
                <th data-tabla-acciones><span className="sr-only">Acciones</span></th>
              </tr>
            </thead>
            <tbody>
              {data.map((p: any) => (
                <tr key={p.id} className="border-b last:border-0 hover:bg-muted/40">
                  <td data-tabla-id className="px-4 py-2 font-medium">
                    <Link to="/permisos/$id" params={{ id: p.id }} className="text-primary hover:underline">{p.numero}</Link>
                  </td>
                  <td className="text-muted-foreground">{TIPOS[p.tipo] ?? "—"}</td>
                  <td className="text-muted-foreground">{p.institucion_emisora ?? "—"}</td>
                  <td><Badge variant="outline">{p.estado_vuce ?? ESTADOS[p.estado] ?? p.estado}</Badge></td>
                  <td className="text-xs text-muted-foreground">{fmtLocalDate(p.fecha_aprobacion)}</td>
                  <td className="text-xs text-muted-foreground">{fmtLocalDate(p.fecha_emision)}</td>
                  <td className="text-xs text-muted-foreground">{fmtLocalDate(p.fecha_vencimiento)}</td>
                  <td data-tabla-acciones className="px-4 py-2 text-right">
                    <Button variant="ghost" size="sm" disabled={registro?.hayCambios && editor !== p.id} onClick={() => setEditor(p.id)}>Editar</Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table></TablaInterior>
        )}
      </CardContent>
    </Card>
  );
}

function TabTransportesExp({ expedienteId }: { expedienteId: string }) {
  const [editor, setEditor] = useState<string | null>(null);
  const registro = useGuardadoExpediente();
  const { data } = useQuery({
    queryKey: ["transportes-por-expediente", expedienteId],
    queryFn: async () => (await supabase.from("transportes").select("*").eq("expediente_id", expedienteId).is("eliminado_en", null).order("created_at", { ascending: false })).data ?? [],
  });
  const TIPOS: Record<string, string> = { maritimo:"Marítimo", aereo:"Aéreo", terrestre:"Terrestre" };
  const ESTADOS: Record<string, string> = { programado:"Programado", en_transito:"En tránsito", entregado:"Entregado", retrasado:"Retrasado" };
  return (
    <Card>
      <CardHeader className="flex-row items-center justify-between">
        <CardTitle className="text-base">Transportes vinculados ({data?.length ?? 0})</CardTitle>
        <Button asChild size="sm"><Link to="/transportes/nuevo" search={{ expediente: expedienteId }}><Plus className="h-4 w-4 mr-1" /> Agregar Transporte</Link></Button>
      </CardHeader>
      {editor && <TransporteForm key={editor} mode="edit" id={editor} expedienteId={expedienteId} embedded onSaved={() => setEditor(null)} />}
      <CardContent className="p-0">
        {(!data || data.length === 0) ? (
          <div className="px-4 py-8 text-center text-muted-foreground text-sm">Sin transportes vinculados.</div>
        ) : (
          <TablaInterior nombre="Transportes del Expediente"><table className="w-full text-sm">
            <thead className="text-xs text-muted-foreground border-b bg-muted/20">
              <tr>
                <th data-tabla-id className="text-left px-4 py-2">N° Viaje</th>
                <th className="text-left">Tipo</th>
                <th className="text-left">Transportista</th>
                <th className="text-left">Placa / Ctn</th>
                <th className="text-left">Salida</th>
                <th className="text-left">ETA</th>
                <th className="text-left">Estado</th>
                <th data-tabla-acciones><span className="sr-only">Acciones</span></th>
              </tr>
            </thead>
            <tbody>
              {data.map((t: any) => (
                <tr key={t.id} className="border-b last:border-0 hover:bg-muted/40">
                  <td data-tabla-id className="px-4 py-2 font-medium">
                    <Link to="/transportes/$id" params={{ id: t.id }} className="text-primary hover:underline">{t.numero_viaje}</Link>
                  </td>
                  <td className="text-muted-foreground">{TIPOS[t.tipo] ?? "—"}</td>
                  <td>{t.transportista ?? "—"}</td>
                  <td className="text-xs text-muted-foreground tabular-nums">{t.placa_contenedor ?? "—"}</td>
                  <td className="text-xs text-muted-foreground">{fmtLocalDate(t.fecha_salida)}</td>
                  <td className="text-xs">{fmtLocalDate(t.eta)}</td>
                  <td><Badge variant="outline">{ESTADOS[t.estado] ?? t.estado}</Badge></td>
                  <td data-tabla-acciones className="px-4 py-2 text-right">
                    <Button variant="ghost" size="sm" disabled={registro?.hayCambios && editor !== t.id} onClick={() => setEditor(t.id)}>Editar</Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table></TablaInterior>
        )}
      </CardContent>
    </Card>
  );
}

const UNIDADES_MEDIDA = ["Kilogramos", "Unidades", "Litros", "Toneladas", "Metros", "Cajas", "Sacos", "Otros"];


// Fuerza el % gravamen que corresponde según la preferencia comercial del expediente
function pickPctFromTasa(
  tasa: any | null | undefined,
  preferenciaComercial: string,
): { pct: number | null; usedPreferencial: boolean } {
  if (!tasa) return { pct: null, usedPreferencial: false };
  const hasPref = tasa.pct_gravamen_preferencial != null;
  const acuerdo = (tasa.acuerdo_preferencial || "").trim().toLowerCase();
  const prefExp = (preferenciaComercial || "").trim().toLowerCase();
  // Coincidencia con el nombre del catálogo de Acuerdos, tolerante a etiquetas históricas
  // (ej. "EPA (Unión Europea)" guardado antes de existir el catálogo de acuerdos).
  const match = hasPref && acuerdo && prefExp && (acuerdo === prefExp || prefExp.includes(acuerdo) || acuerdo.includes(prefExp));
  if (match) return { pct: Number(tasa.pct_gravamen_preferencial), usedPreferencial: true };
  if (tasa.pct_gravamen != null) return { pct: Number(tasa.pct_gravamen), usedPreferencial: false };
  return { pct: null, usedPreferencial: false };
}

function MercanciaItemsBlock({
  expedienteId,
  seguro,
  flete,
  otros,
  preferenciaComercial,
  tasaCambioUsada,
  paisOrigen,
  paisOrigenCodigo,
  servicioAduaneroUsd = 0,
  esExportacion = false,
  disabled = false,
  localItems,
  onLocalItemsChange,
}: {
  expedienteId: string;
  seguro: number;
  flete: number;
  otros: number;
  preferenciaComercial: string;
  tasaCambioUsada?: number | string | null;
  paisOrigen?: string;
  paisOrigenCodigo?: string;
  servicioAduaneroUsd?: number;
  /** Exportación: habilita los campos extra de producto para la Declaración de Exportación. */
  esExportacion?: boolean;
  disabled?: boolean;
  /** Modo creación: líneas en memoria (aún sin Expediente en la base). */
  localItems?: any[];
  onLocalItemsChange?: (items: any[]) => void;
}) {
  const susp = useImpuestosSusp();
  const qc = useQueryClient();
  const local = !!onLocalItemsChange;
  const { data: itemsDb } = useQuery({
    queryKey: ["mercancia-items", expedienteId],
    enabled: !local,
    queryFn: async () => (await supabase.from("mercancia_items").select("*").eq("expediente_id", expedienteId).is("deleted_at", null).order("item_no")).data ?? [],
  });
  const items: any[] = local ? (localItems ?? []) : (itemsDb ?? []);
  const renumerar = (arr: any[]) => arr.map((it, i) => ({ ...it, item_no: i + 1 }));

  const codigos = useMemo(() => Array.from(new Set(((items ?? []) as any[]).map((it) => (it.codigo_arancelario || "").trim()).filter(Boolean))), [items]);
  const { data: tasas } = useQuery({
    queryKey: ["tasas-por-codigos", codigos.join("|")],
    enabled: codigos.length > 0,
    queryFn: async () => {
      const { data } = await supabase.from("catalogo_tasas_arancelarias").select("*").in("codigo_arancelario", codigos);
      return data ?? [];
    },
  });
  const tasaByCodigo = useMemo(() => {
    const m = new Map<string, any>();
    (tasas ?? []).forEach((t: any) => m.set(t.codigo_arancelario, t));
    return m;
  }, [tasas]);

  const [open, setOpen] = useState(false);
  const [verExport, setVerExport] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const emptyForm = {
    codigo_arancelario: "", detalle_producto: "", unidad_medida: "", unidad_codigo: "",
    cantidad: "", peso: "", valor_fob: "",
    pct_gravamen: "", aplica_isc: false as boolean, pct_isc: "", pct_itbis: "", itbis_proindustria: false as boolean,
    product_code: "", cod_marca: "", marca: "", cod_modelo: "", modelo: "", especificaciones: "",
    estado_producto_codigo: "",
    product_year: "", tiene_certificado_origen: false as boolean, certificado_origen_numero: "",
    es_organico: false as boolean, grado_alcohol: "",
    pais_origen: "", pais_origen_codigo: "",
  };

  const [f, setF] = useState(emptyForm);
  const [tasaBloqueada, setTasaBloqueada] = useState(false);
  const [confirmarDesbloqueo, setConfirmarDesbloqueo] = useState(false);
  const [valorUnitario, setValorUnitario] = useState("");
  const valorUnitarioRef = useRef(valorUnitario);
  useEffect(() => { valorUnitarioRef.current = valorUnitario; }, [valorUnitario]);
  useEffect(() => {
    if (!open) return;
    if (f.valor_fob === "" && f.cantidad === "") return;
    const vu = unitFob(f.valor_fob, f.cantidad);
    const n = Number(vu);
    if (!isFinite(n)) return;
    const next = n.toFixed(4);
    if (next !== valorUnitarioRef.current) setValorUnitario(next);
  }, [open, f.valor_fob, f.cantidad]);


  const totalFob = (items ?? []).reduce((s: number, it: any) => s + (Number(it.valor_fob) || 0), 0);
  const fmt = (n: number) => n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const tasaCambioNum = Number(tasaCambioUsada) || 0;
  const rd = (n: number) => tasaCambioNum > 0 ? fmt(n * tasaCambioNum) : "—";

  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ["mercancia-items", expedienteId] });
    qc.invalidateQueries({ queryKey: ["tasas-por-codigos"] });
  };

  // Auto-alimenta el catálogo con lo que digitó el usuario (solo si no existe o no está verificado; RLS bloquea las verificadas)
  const autoLearnTasa = async (codigo: string, pctGravamen: number | null, aplicaIsc: boolean, pctIsc: number | null, pctItbis: number | null = null) => {
    if (!codigo) return;
    const existing = tasaByCodigo.get(codigo);
    if (existing?.verificado) return; // no tocar verificadas
    const prefExp = (preferenciaComercial || "").trim();
    const usePref = !!prefExp && prefExp.toLowerCase() !== "ninguna";
    const payload: any = {
      codigo_arancelario: codigo,
      aplica_isc: !!aplicaIsc,
      pct_isc: aplicaIsc ? pctIsc : null,
      pct_itbis: pctItbis,
      origen_expediente_id: expedienteId,
    };
    if (pctGravamen != null) {
      if (usePref) {
        payload.pct_gravamen_preferencial = pctGravamen;
        payload.acuerdo_preferencial = prefExp;
        if (existing?.pct_gravamen != null) payload.pct_gravamen = existing.pct_gravamen;
      } else {
        payload.pct_gravamen = pctGravamen;
      }
    }
    await supabase.from("catalogo_tasas_arancelarias").upsert(payload, { onConflict: "codigo_arancelario" });
  };

  const guardar = useMutation({
    mutationFn: async () => {
      const codigo = (f.codigo_arancelario || "").trim();
      const payload: any = {
        codigo_arancelario: codigo || null,
        detalle_producto: f.detalle_producto || null,
        unidad_medida: f.unidad_medida || null,
        unidad_codigo: f.unidad_codigo || null,
        cantidad: f.cantidad === "" ? 0 : Number(f.cantidad),
        peso: f.peso === "" ? 0 : Number(f.peso),
        valor_fob: f.valor_fob === "" ? 0 : Math.round(Number(f.valor_fob) * 100) / 100,
        valor_fob_4d: f.valor_fob === "" ? 0 : Number(f.valor_fob),
        pct_gravamen: f.pct_gravamen === "" ? null : Number(f.pct_gravamen),
        aplica_isc: !!f.aplica_isc,
        pct_isc: f.aplica_isc && f.pct_isc !== "" ? Number(f.pct_isc) : null,
        pct_itbis: f.itbis_proindustria ? 9 : (f.pct_itbis === "" ? null : Number(f.pct_itbis)),
        itbis_proindustria: !!f.itbis_proindustria,
        product_code: f.product_code?.trim() || null,
        cod_marca: f.cod_marca?.trim() || null,
        marca: f.marca?.trim() || null,
        cod_modelo: f.cod_modelo?.trim() || null,
        modelo: f.modelo?.trim() || null,
        especificaciones: f.especificaciones?.trim() || null,
        estado_producto_codigo: f.estado_producto_codigo?.trim() || null,
        product_year: f.product_year === "" ? null : Number(f.product_year),
        tiene_certificado_origen: !!f.tiene_certificado_origen,
        certificado_origen_numero: f.certificado_origen_numero?.trim() || null,
        es_organico: !!f.es_organico,
        grado_alcohol: f.grado_alcohol === "" ? null : Number(f.grado_alcohol),
        pais_origen: f.pais_origen?.trim() || null,
        pais_origen_codigo: f.pais_origen_codigo?.trim() || null,
      };

      if (local) {
        const next = editingId
          ? items.map((it) => (it.id === editingId ? { ...it, ...payload } : it))
          : [...items, { ...payload, id: crypto.randomUUID() }];
        onLocalItemsChange!(renumerar(next));
        return;
      }
      if (editingId) {
        const { error } = await supabase.from("mercancia_items").update(payload).eq("id", editingId);
        if (error) throw error;
      } else {
        const nextNo = ((items ?? []).reduce((m: number, it: any) => Math.max(m, it.item_no || 0), 0)) + 1;
        const { error } = await supabase.from("mercancia_items").insert({ ...payload, expediente_id: expedienteId, item_no: nextNo });
        if (error) throw error;
      }
      await autoLearnTasa(codigo, payload.pct_gravamen, payload.aplica_isc, payload.pct_isc, f.itbis_proindustria ? null : (payload.pct_itbis ?? null));
    },
    onSuccess: () => { toast.success(editingId ? "Ítem actualizado" : "Ítem agregado"); setOpen(false); setEditingId(null); setF(emptyForm); setValorUnitario(""); if (!local) invalidate(); },
    onError: (e: any) => toast.error(e.message),
  });

  useBorradorExpediente(f, open && !local, guardar.isPending, () => guardar.mutateAsync(), guardar.isSuccess ? guardar.submittedAt : undefined,
    () => { setOpen(false); setEditingId(null); setF(emptyForm); setValorUnitario(""); }, true);

  const eliminar = useMutation({
    mutationFn: async (id: string) => {
      if (local) {
        onLocalItemsChange!(renumerar(items.filter((it) => it.id !== id)));
        return;
      }
      const { data: userRes } = await supabase.auth.getUser();
      const { error } = await supabase.from("mercancia_items").update({ deleted_at: new Date().toISOString(), deleted_by: userRes.user?.id ?? null }).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => { toast.success(local ? "Ítem eliminado" : "Ítem movido a papelera"); if (!local) invalidate(); },
    onError: (e: any) => toast.error(e.message),
  });

  const duplicar = useMutation({
    mutationFn: async (it: any) => {
      const nextNo = ((items ?? []).reduce((m: number, itm: any) => Math.max(m, itm.item_no || 0), 0)) + 1;
      const { deleted_at, deleted_by, created_at, updated_at, id, item_no, expediente_id, ...resto } = it;
      if (local) {
        onLocalItemsChange!(renumerar([...items, { ...resto, id: crypto.randomUUID() }]));
        return;
      }
      const { error } = await supabase.from("mercancia_items").insert({
        ...resto,
        expediente_id: expedienteId,
        item_no: nextNo,
      });
      if (error) throw error;
    },
    onSuccess: () => { toast.success("Línea duplicada"); if (!local) invalidate(); },
    onError: (e: any) => toast.error(e.message),
  });

  const startNew = () => {
    setEditingId(null);
    // Precarga el país de origen del Expediente como valor por defecto (editable por línea).
    setF({ ...emptyForm, pais_origen: paisOrigen ?? "", pais_origen_codigo: paisOrigenCodigo ?? "" });
    setTasaBloqueada(false); setValorUnitario(""); setOpen(true);
  };
  const startEdit = (it: any) => {
    setEditingId(it.id);
    setF({
      codigo_arancelario: it.codigo_arancelario ?? "",
      detalle_producto: it.detalle_producto ?? "",
      unidad_medida: it.unidad_medida ?? "",
      unidad_codigo: it.unidad_codigo ?? "",
      cantidad: it.cantidad != null ? String(it.cantidad) : "",
      peso: it.peso != null ? String(it.peso) : "",
      valor_fob: (it.valor_fob_4d ?? it.valor_fob) != null ? Number(it.valor_fob_4d ?? it.valor_fob).toFixed(4) : "",
      pct_gravamen: it.pct_gravamen != null ? String(it.pct_gravamen) : "",
      aplica_isc: !!it.aplica_isc,
      pct_isc: it.pct_isc != null ? String(it.pct_isc) : "",
      pct_itbis: it.pct_itbis != null ? String(it.pct_itbis) : "",
      itbis_proindustria: !!it.itbis_proindustria,
      product_code: it.product_code ?? "",
      cod_marca: it.cod_marca ?? "",
      marca: it.marca ?? "",
      cod_modelo: it.cod_modelo ?? "",
      modelo: it.modelo ?? "",
      especificaciones: it.especificaciones ?? "",
      estado_producto_codigo: it.estado_producto_codigo ?? "",
      pais_origen: it.pais_origen ?? "",
      pais_origen_codigo: it.pais_origen_codigo ?? "",
      product_year: it.product_year != null ? String(it.product_year) : "",
      tiene_certificado_origen: !!it.tiene_certificado_origen,
      certificado_origen_numero: it.certificado_origen_numero ?? "",
      es_organico: !!it.es_organico,
      grado_alcohol: it.grado_alcohol != null ? String(it.grado_alcohol) : "",
    });
    const vu = unitFob(it.valor_fob_4d ?? it.valor_fob, it.cantidad);
    setValorUnitario(isFinite(Number(vu)) ? Number(vu).toFixed(4) : "");
    setTasaBloqueada(false);
    setOpen(true);
  };


  // Cuando el usuario digita/pega un código en el diálogo y aún no tiene % gravamen, sugerir desde catálogo
  const onCodigoBlur = async (codigo: string) => {
    const c = (codigo || "").trim();
    if (!c || tasaBloqueada) return;
    const tasa = await buscarSugerenciasProducto(qc, c, { ...f, aplica_isc: f.aplica_isc ? true : undefined });
    setF((prev) => prev.codigo_arancelario.trim() !== c ? prev : ({
      ...prev,
      pct_gravamen: prev.pct_gravamen || tasa.pct_gravamen,
      aplica_isc: prev.aplica_isc || tasa.aplica_isc,
      pct_isc: prev.pct_isc || tasa.pct_isc,
      pct_itbis: prev.itbis_proindustria ? "9" : (prev.pct_itbis || tasa.pct_itbis),
    }));
  };

  return (
    <div className="grid gap-3 pt-2 border-t">
      <div className="flex items-center justify-between pt-2">
        <div className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Detalle de mercancía</div>
        <Button size="sm" variant="outline" onClick={startNew} disabled={disabled}><Plus className="h-4 w-4 mr-1" />Agregar ítem</Button>
      </div>
      <AvisoRegimenSuspensivo expedienteId={expedienteId} />
      <TablaInterior nombre="Detalle de mercancía" alto className="rounded-md border">
        <table className="w-full text-sm min-w-[1400px]">
            <thead className="bg-muted/50 text-[10.5px] uppercase tracking-wide text-muted-foreground">
              <tr>
                <th className="px-2 py-2 text-left w-10">#</th>
                <th className="px-2 py-2 text-left">Cód. Arancel</th>
                <th data-tabla-id className="px-2 py-2 text-left">Detalle</th>
                <th className="px-2 py-2 text-left">Unidad</th>
                <th className="px-2 py-2 text-left">País de Origen</th>
                <th className="px-2 py-2 text-right">Cantidad</th>
                <th className="px-2 py-2 text-right">Peso</th>
                <th className="px-2 py-2 text-right">FOB (US$)</th>
                <th className="px-2 py-2 text-right">Valor Unit.</th>
                <th className="px-2 py-2 text-right bg-amber-50">% Grav.</th>
                <th className="px-2 py-2 text-center bg-amber-50">ISC?</th>
                <th className="px-2 py-2 text-right bg-amber-50">% ISC</th>
                  <th className="px-2 py-2 text-right bg-slate-50">CIF línea (RD$)</th>
                  <th className="px-2 py-2 text-right bg-slate-50">Gravamen (RD$)</th>
                  <th className="px-2 py-2 text-right bg-slate-50">Selectivo</th>
                  <th className="px-2 py-2 text-right bg-slate-50">ITBIS (RD$)</th>
                  <th className="px-2 py-2 text-right bg-emerald-50">Total imp. (RD$)</th>
                  <th data-tabla-acciones className="px-2 py-2 text-right w-20"><span className="sr-only">Acciones</span></th>
                </tr>
              </thead>
              <tbody>
                {(items ?? []).length === 0 ? (
                  <tr><td colSpan={18} className="px-3 py-6 text-center text-xs text-muted-foreground">Sin ítems. Agrega el primero.</td></tr>
                ) : (items ?? []).map((it: any) => {
                  const c = calcImpuestosLinea(
                    Number(it.valor_fob) || 0, totalFob, seguro, flete, otros,
                    it.pct_gravamen, it.aplica_isc, it.pct_isc, it.pct_itbis, susp.suspendido,
                  );
                  const tasa = tasaByCodigo.get((it.codigo_arancelario || "").trim());
                  const unverifiedHint = tasa && !tasa.verificado && it.pct_gravamen != null;
                  return (
                    <tr key={it.id} className="border-t">
                      <td className="px-2 py-2 tabular-nums text-muted-foreground">{it.item_no}</td>
                      <td className="px-2 py-2 tabular-nums font-mono text-xs">
                        <div className="flex items-center gap-1">
                          <span>{it.codigo_arancelario || "—"}</span>
                          {local && it.codigo_sugerido_ia && it.codigo_arancelario === it.codigo_sugerido_ia && (
                            <TooltipProvider><Tooltip><TooltipTrigger asChild>
                              <span tabIndex={0} aria-label="Código sugerido por IA — verificar antes de declarar" className="inline-flex text-warning"><AlertTriangle className="h-3.5 w-3.5" /></span>
                            </TooltipTrigger><TooltipContent>Código sugerido por IA — verificar antes de declarar</TooltipContent></Tooltip></TooltipProvider>
                          )}
                          {unverifiedHint && (
                            <span title="Tasa sugerida por historial; aún no verificada por Administrador." className="inline-flex">
                              <AlertTriangle className="h-3.5 w-3.5 text-amber-500" />
                            </span>
                          )}
                        </div>
                      </td>
                      <td data-tabla-id className="px-2 py-2 max-w-[220px] truncate" title={it.detalle_producto || ""}>{it.detalle_producto || "—"}</td>
                      <td className="px-2 py-2 text-xs">{it.unidad_medida || "—"}</td>
                      <td className="px-2 py-2 text-xs">{it.pais_origen || "—"}</td>
                      <td className="px-2 py-2 text-right tabular-nums">{Number(it.cantidad || 0).toLocaleString("en-US")}</td>
                      <td className="px-2 py-2 text-right tabular-nums">{Number(it.peso || 0).toLocaleString("en-US")}</td>
                      <td className="px-2 py-2 text-right tabular-nums">{fmt(Number(it.valor_fob || 0))}</td>
                      <td className="px-2 py-2 text-right tabular-nums text-xs">{(() => {
                        const vu = Number(unitFob(it.valor_fob, it.cantidad));
                        return isFinite(vu) ? vu.toLocaleString("en-US", { minimumFractionDigits: 4, maximumFractionDigits: 4 }) : "—";
                      })()}</td>
                      <td className="px-2 py-2 text-right tabular-nums bg-amber-50/40">{susp.suspendido ? <span className="text-muted-foreground text-xs">N/A</span> : it.pct_gravamen != null ? `${Number(it.pct_gravamen)}%` : <span className="text-amber-600 text-xs">—</span>}</td>
                      <td className="px-2 py-2 text-center bg-amber-50/40 text-xs">{it.aplica_isc ? "Sí" : "No"}</td>
                      <td className="px-2 py-2 text-right tabular-nums bg-amber-50/40">{susp.suspendido ? "N/A" : it.aplica_isc && it.pct_isc != null ? `${Number(it.pct_isc)}%` : "—"}</td>
                      <td className="px-2 py-2 text-right tabular-nums bg-slate-50/50">{rd(c.cifLinea)}</td>
                      <td className="px-2 py-2 text-right tabular-nums bg-slate-50/50">{rd(c.gravamen)}</td>
                      <td className="px-2 py-2 text-right tabular-nums bg-slate-50/50">{fmt(c.selectivo)}</td>
                      <td className="px-2 py-2 text-right tabular-nums bg-slate-50/50">
                        <div className="flex items-center justify-end gap-1">
                          {it.itbis_proindustria && (
                            <span title={Number(it.pct_gravamen) > 0 ? "ITBIS Reducido PROINDUSTRIA (9%). Este beneficio requiere que la partida tenga 0% de Arancel según la Ley 242-20 — verificar elegibilidad antes de aplicar." : "ITBIS Reducido PROINDUSTRIA (9%)"} className={`rounded px-1 text-[9px] font-semibold ${Number(it.pct_gravamen) > 0 ? "bg-amber-200 text-amber-900" : "bg-emerald-100 text-emerald-800"}`}>9% PRO{Number(it.pct_gravamen) > 0 ? " ⚠" : ""}</span>
                          )}
                          {rd(c.itbis)}
                        </div>
                      </td>
                      <td className="px-2 py-2 text-right tabular-nums bg-emerald-50/60 font-semibold">{rd(c.total)}</td>
                    <td data-tabla-acciones className="px-2 py-2 text-right whitespace-nowrap">
                      <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => startEdit(it)} disabled={disabled} title="Editar"><Pencil className="h-3.5 w-3.5" /></Button>
                      <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => duplicar.mutate(it)} disabled={disabled} title="Duplicar línea"><Copy className="h-3.5 w-3.5" /></Button>
                      <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive" onClick={() => eliminar.mutate(it.id)} disabled={disabled} title="Eliminar"><Trash2 className="h-3.5 w-3.5" /></Button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
            {(items ?? []).length > 0 && (
              <tfoot>
                <tr className="border-t bg-muted/30">
                  <td colSpan={2}></td><td data-tabla-id className="px-2 py-2 text-left text-[10.5px] font-semibold uppercase tracking-wide text-muted-foreground">Totales</td><td colSpan={2}></td>
                  <td className="px-2 py-2 text-right tabular-nums font-semibold">
                    {(items ?? []).reduce((s, it) => s + (Number(it.cantidad) || 0), 0).toLocaleString("en-US")}
                  </td>
                  <td className="px-2 py-2 text-right tabular-nums font-semibold">
                    {(items ?? []).reduce((s, it) => s + (Number(it.peso) || 0), 0).toLocaleString("en-US")}
                  </td>
                  <td className="px-2 py-2 text-right tabular-nums font-semibold">{fmt(totalFob)}</td>
                  <td colSpan={8}></td>
                  <td className="px-2 py-2 text-right tabular-nums font-semibold bg-emerald-50/60">
                  {(() => {
                    const tasaCambio = Number(tasaCambioUsada) || 0;
                    const totalImpuestosUSD =
                      (items ?? []).reduce((s: number, it: any) => s + calcImpuestosLinea(Number(it.valor_fob) || 0, totalFob, seguro, flete, otros, it.pct_gravamen, it.aplica_isc, it.pct_isc, it.pct_itbis, susp.suspendido).total, 0)
                      + (Number(servicioAduaneroUsd) || 0);
                    const totalImpuestosDOP = tasaCambio > 0 ? totalImpuestosUSD * tasaCambio + FORMULARIO_DUA_RD : null;
                    return totalImpuestosDOP != null
                      ? `RD$ ${totalImpuestosDOP.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
                      : <span className="text-amber-600 text-xs">Sin tasa de cambio</span>;
                  })()}
                </td>
                <td data-tabla-acciones></td>
              </tr>
            </tfoot>
          )}
        </table>
      </TablaInterior>
      <p className="text-[11px] text-muted-foreground">
        Prorrateo: <b>CIF línea</b> = FOB línea + (Seguro+Flete+Otros) × (FOB línea / Total FOB). Ajusta % Gravamen / ISC al editar el ítem; el sistema guardará esa tasa en el catálogo para futuros expedientes.
        <span className="inline-flex items-center gap-1 ml-2"><AlertTriangle className="h-3 w-3 text-amber-500" /> = tasa aprendida, sin verificar por Admin.</span>
      </p>

      <Dialog modal={false} open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader><DialogTitle>{editingId ? "Editar ítem" : "Nuevo ítem"}</DialogTitle></DialogHeader>
          <div className="rounded-md border bg-muted/30 p-3">
            <DgaProductoSearch
              onSelect={async (p, reusarCodigo) => {
                const partida = (p.partida_arancelaria ?? "").trim();
                const tasas = await buscarSugerenciasProducto(qc, partida, p);
                // Solo se bloquean las tasas cuando el producto del catálogo trae
                // gravamen o ISC propios. Las sugerencias oficiales no se bloquean.
                const tieneTasaFija =
                  p.pct_gravamen != null || (p.aplica_isc === true && p.pct_isc != null);
                setF((prev) => ({
                  ...prev,
                  ...datosProductoHistorico(p, reusarCodigo, tasas),
                  pct_itbis: prev.itbis_proindustria ? "9" : tasas.pct_itbis,
                }));
                setTasaBloqueada(tieneTasaFija);
                // Si el histórico trae país, intenta mapearlo al catálogo DGA de países.
                // Sin coincidencia exacta se conserva el valor actual (por defecto, el del Expediente).
                const paisCatalogo = (p.pais ?? "").trim();
                if (paisCatalogo) {
                  void (async () => {
                    const patron = patronSinTildes(paisCatalogo);
                    if (!patron) return;
                    const { data } = await supabase.from("dga_paises").select("codigo, pais").ilike("pais", patron).limit(20);
                    const match = (data ?? []).find((r: any) => normalizarNombre(r.pais) === normalizarNombre(paisCatalogo));
                    if (match) setF((prev) => ({ ...prev, pais_origen: match.pais ?? "", pais_origen_codigo: match.codigo ?? "" }));
                  })();
                }
                toast.success(reusarCodigo ? "Producto copiado con su ProductCode" : "Datos copiados — SIGA asignará un ProductCode nuevo");
              }}
            />

          </div>
          <div className="grid gap-3 md:grid-cols-2">

            <div className="grid gap-1.5">
              <Label>Código Arancelario</Label>
              <Input
                value={f.codigo_arancelario}
                onChange={(e) => setF({ ...f, codigo_arancelario: e.target.value })}
                onBlur={(e) => onCodigoBlur(e.target.value)}
                placeholder="0402.10.90"
              />
              {local && items.find((it) => it.id === editingId)?.codigo_sugerido_ia === f.codigo_arancelario && f.codigo_arancelario && (
                <span className="text-[11px] flex items-center gap-1 text-warning"><AlertTriangle className="h-3 w-3" />Código sugerido por IA — verificar antes de declarar</span>
              )}
              {(() => {
                const c = (f.codigo_arancelario || "").trim();
                const t = c ? tasaByCodigo.get(c) : null;
                if (!c) return null;
                if (!t) return <span className="text-[11px] text-slate-500">Código nuevo — se agregará al catálogo al guardar.</span>;
                return (
                  <span className={`text-[11px] flex items-center gap-1 ${t.verificado ? "text-emerald-700" : "text-amber-700"}`}>
                    {t.verificado ? <ShieldCheck className="h-3 w-3" /> : <AlertTriangle className="h-3 w-3" />}
                    {t.verificado ? "Tasa verificada por Admin." : "Tasa sugerida (sin verificar)."}
                  </span>
                );
              })()}
            </div>
            <div className="grid gap-1.5">
              <Label>Unidad de Medida</Label>
              <CatalogCombobox
                table="catalogo_unidades"
                value={f.unidad_medida}
                codigo={f.unidad_codigo}
                onChange={(nombre, codigo) => setF({ ...f, unidad_medida: nombre, unidad_codigo: codigo })}
                placeholder="Selecciona unidad (catálogo DGA)"
              />
            </div>
            <div className="grid gap-1.5 md:col-span-2">
              <Label>Detalle del Producto</Label>
              <Textarea rows={2} value={f.detalle_producto} onChange={(e) => setF({ ...f, detalle_producto: e.target.value })} />
            </div>
            <div className="grid gap-1.5">
              <Label>Cantidad</Label>
              <Input type="text" inputMode="decimal" value={f.cantidad} onChange={(e) => { const v = e.target.value.replace(",", "."); if (v === "" || /^\d*\.?\d*$/.test(v)) setF({ ...f, cantidad: v }); }} placeholder="0" />
            </div>
            <div className="grid gap-1.5">
              <Label>Peso</Label>
              <Input type="text" inputMode="decimal" value={f.peso} onChange={(e) => { const v = e.target.value.replace(",", "."); if (v === "" || /^\d*\.?\d*$/.test(v)) setF({ ...f, peso: v }); }} placeholder="0" />
            </div>
            <div className="grid gap-1.5">
              <Label>Valor FOB (US$)</Label>
              <Input type="text" inputMode="decimal" value={f.valor_fob}
                onChange={(e) => { const v = e.target.value.replace(/,/g, ""); if (v === "" || /^\d*\.?\d{0,4}$/.test(v)) setF({ ...f, valor_fob: v }); }}
                onBlur={(e) => { const v = e.target.value; if (v !== "" && !isNaN(Number(v))) setF({ ...f, valor_fob: Number(v).toFixed(4) }); }}
                placeholder="0.0000" />
            </div>
            <div className="grid gap-1.5">
              <Label>Valor Unitario (US$)</Label>
              <Input type="text" inputMode="decimal" value={valorUnitario}
                onChange={(e) => { const v = e.target.value.replace(/,/g, ""); if (v === "" || /^\d*\.?\d{0,4}$/.test(v)) setValorUnitario(v); }}
                onBlur={(e) => {
                  const v = e.target.value;
                  if (v !== "" && !isNaN(Number(v)) && Number(f.cantidad) > 0) {
                    const nuevoFobTotal = (Math.round(Number(v) * Number(f.cantidad) * 10000) / 10000).toFixed(4);
                    setF({ ...f, valor_fob: nuevoFobTotal });
                    setValorUnitario(Number(v).toFixed(4));
                  }
                }}
                placeholder="0.0000" />
              <p className="text-[11px] text-muted-foreground">
                El Valor FOB se ajusta automáticamente al editar el Valor Unitario (4 decimales).
              </p>
            </div>


            <div className="md:col-span-2 border-t pt-3 mt-1">
              <div className="text-xs font-semibold uppercase tracking-wide text-muted-foreground mb-2">Impuestos de la línea</div>
              <ArancelProductoAviso codigo={f.codigo_arancelario} />
              <div className="grid gap-3 md:grid-cols-4">
                <div className="grid gap-1.5">
                  <Label>% Gravamen</Label>
                  <Input type="text" inputMode="decimal" value={f.pct_gravamen} disabled={tasaBloqueada}
                    onChange={(e) => { const v = e.target.value.replace(",", "."); if (v === "" || /^\d*\.?\d*$/.test(v)) setF({ ...f, pct_gravamen: v }); }}
                    placeholder="0" />
                </div>
                <div className="grid gap-1.5">
                  <Label>¿Aplica ISC?</Label>
                  <div className="h-9 flex items-center gap-2">
                    <Switch checked={f.aplica_isc} disabled={tasaBloqueada} onCheckedChange={(v) => setF({ ...f, aplica_isc: v, pct_isc: v ? f.pct_isc : "" })} />
                    <span className="text-sm text-muted-foreground">{f.aplica_isc ? "Sí" : "No"}</span>
                  </div>
                </div>
                {f.aplica_isc && (
                  <div className="grid gap-1.5">
                    <Label>% Selectivo (ISC)</Label>
                    <Input type="text" inputMode="decimal" value={f.pct_isc} disabled={tasaBloqueada}
                      onChange={(e) => { const v = e.target.value.replace(",", "."); if (v === "" || /^\d*\.?\d*$/.test(v)) setF({ ...f, pct_isc: v }); }}
                      placeholder="0" />
                  </div>
                )}
                <div className="grid gap-1.5">
                  <Label>% ITBIS</Label>
                  <Input type="text" inputMode="decimal" value={f.itbis_proindustria ? "9" : f.pct_itbis} disabled={tasaBloqueada || f.itbis_proindustria}
                    onChange={(e) => { const v = e.target.value.replace(",", "."); if (v === "" || /^\d*\.?\d*$/.test(v)) setF({ ...f, pct_itbis: v }); }}
                    placeholder="18" />
                </div>
                <div className="grid gap-1.5 sm:col-span-2">
                  <div className="flex items-center gap-2">
                    <Switch id="itbis-proindustria" checked={!!f.itbis_proindustria}
                      onCheckedChange={(v) => setF({ ...f, itbis_proindustria: v, pct_itbis: v ? "9" : "" })} />
                    <Label htmlFor="itbis-proindustria" className="cursor-pointer">ITBIS Reducido — PROINDUSTRIA (9%)</Label>
                  </div>
                  {f.itbis_proindustria && Number(f.pct_gravamen || 0) > 0 && (
                    <p className="text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded px-2 py-1 flex items-start gap-1">
                      <AlertTriangle className="h-3.5 w-3.5 mt-0.5 shrink-0 text-amber-600" />
                      Este beneficio requiere que la partida tenga 0% de Arancel según la Ley 242-20 — verificar elegibilidad antes de aplicar.
                    </p>
                  )}
                </div>
              </div>
              {tasaBloqueada ? (
                <p className="text-[11px] text-amber-700 mt-2 flex items-center gap-1 flex-wrap">
                  <ShieldCheck className="h-3 w-3" /> Tasa fija del catálogo DGA —
                  <button type="button" className="underline font-medium" onClick={() => setConfirmarDesbloqueo(true)}>
                    Editar manualmente
                  </button>
                </p>
              ) : (
                <p className="text-[11px] text-muted-foreground mt-2">Sugerencia: tasa del producto, Arancel oficial y, solo si no hay partida oficial, historial. ITBIS sin dato queda vacío.</p>
              )}
              <AlertDialog open={confirmarDesbloqueo} onOpenChange={setConfirmarDesbloqueo}>
                <AlertDialogContent>
                  <AlertDialogHeader>
                    <AlertDialogTitle>¿Cambiar la tasa fija?</AlertDialogTitle>
                    <AlertDialogDescription>
                      ¿Seguro que quieres cambiar la tasa fija de este producto? Esto no modifica el catálogo, solo esta línea.
                    </AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel>Cancelar</AlertDialogCancel>
                    <AlertDialogAction onClick={() => { setTasaBloqueada(false); setConfirmarDesbloqueo(false); }}>Sí, editar</AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
            </div>

            <div className="md:col-span-2 border-t pt-3 mt-1">
              <div className="text-xs font-semibold uppercase tracking-wide text-muted-foreground mb-2">Datos del producto (SIGA)</div>
              <div className="grid gap-3 md:grid-cols-2">
                <div className="grid gap-1.5">
                  <Label>ProductCode</Label>
                  <Input value={f.product_code} onChange={(e) => setF({ ...f, product_code: e.target.value })} placeholder="Vacío = SIGA asigna uno nuevo" />
                </div>
                <div className="grid gap-1.5">
                  <Label>Cód. Marca</Label>
                  <Input value={f.cod_marca} onChange={(e) => setF({ ...f, cod_marca: e.target.value })} />
                </div>
                <div className="grid gap-1.5">
                  <Label>Marca</Label>
                  <Input value={f.marca} onChange={(e) => setF({ ...f, marca: e.target.value })} />
                </div>
                <div className="grid gap-1.5">
                  <Label>Cód. Modelo</Label>
                  <Input value={f.cod_modelo} onChange={(e) => setF({ ...f, cod_modelo: e.target.value })} />
                </div>
                <div className="grid gap-1.5">
                  <Label>Modelo</Label>
                  <Input value={f.modelo} onChange={(e) => setF({ ...f, modelo: e.target.value })} />
                </div>
                <div className="grid gap-1.5">
                  <Label>Estado del Producto</Label>
                  <CatalogCombobox
                    table="catalogo_estados_producto"
                    codigo={f.estado_producto_codigo}
                    onChange={(_n, codigo) => setF({ ...f, estado_producto_codigo: codigo })}
                    placeholder="Selecciona estado (catálogo DGA)"
                  />
                </div>
                <div className="grid gap-1.5 md:col-span-2">
                  <Label>País de Origen (producto)</Label>
                  <DgaCombobox
                    table="dga_paises"
                    value={f.pais_origen}
                    codigo={f.pais_origen_codigo}
                    onChange={(nombre, codigo) => setF({ ...f, pais_origen: nombre, pais_origen_codigo: codigo })}
                    placeholder="País de origen del producto"
                  />
                  <p className="text-[11px] text-muted-foreground">Por defecto el país del Expediente; cámbialo si este producto viene de otro país.</p>
                </div>
                <div className="grid gap-1.5 md:col-span-2">
                  <Label>Especificaciones</Label>
                  <Textarea rows={2} value={f.especificaciones} onChange={(e) => setF({ ...f, especificaciones: e.target.value })} />
                </div>
              </div>
            </div>

            {esExportacion && (
              <div className="md:col-span-2 border-t pt-3 mt-1">
                <Button type="button" variant="outline" size="sm" onClick={() => setVerExport((v) => !v)}>
                  {verExport ? "Ocultar detalles de exportación" : "Más detalles de exportación"}
                </Button>
                {verExport && (
                  <div className="grid gap-3 md:grid-cols-2 mt-3">
                    <div className="grid gap-1.5">
                      <Label>Año del producto</Label>
                      <Input type="number" value={f.product_year} onChange={(e) => setF({ ...f, product_year: e.target.value })} />
                    </div>
                    <div className="grid gap-1.5">
                      <Label>Grado de alcohol (%)</Label>
                      <Input type="number" step="0.01" value={f.grado_alcohol} onChange={(e) => setF({ ...f, grado_alcohol: e.target.value })} />
                    </div>
                    <div className="flex items-center gap-3">
                      <Switch checked={f.tiene_certificado_origen} onCheckedChange={(v) => setF({ ...f, tiene_certificado_origen: v, certificado_origen_numero: v ? f.certificado_origen_numero : "" })} />
                      <Label>¿Tiene certificado de origen?</Label>
                    </div>
                    <div className="grid gap-1.5">
                      <Label>N° de certificado de origen</Label>
                      <Input value={f.certificado_origen_numero} onChange={(e) => setF({ ...f, certificado_origen_numero: e.target.value })} disabled={!f.tiene_certificado_origen} />
                    </div>
                    <div className="flex items-center gap-3">
                      <Switch checked={f.es_organico} onCheckedChange={(v) => setF({ ...f, es_organico: v })} />
                      <Label>¿Es orgánico?</Label>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>Cancelar</Button>
            <Button onClick={() => guardar.mutate()} disabled={guardar.isPending}>{guardar.isPending ? "Guardando…" : (editingId ? "Actualizar" : "Agregar")}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function LiquidacionEstimadaBlock({
  exp, seguro, flete, otros, servicioAduaneroUsd = 0, disabled = false,
}: { exp: any; seguro: number; flete: number; otros: number; servicioAduaneroUsd?: number; disabled?: boolean }) {
  const susp = useImpuestosSusp();
  const { data: items } = useQuery({
    queryKey: ["mercancia-items", exp.id],
    queryFn: async () => (await supabase.from("mercancia_items").select("*").eq("expediente_id", exp.id).is("deleted_at", null).order("item_no")).data ?? [],
  });
  const totalFob = (items ?? []).reduce((s: number, it: any) => s + (Number(it.valor_fob) || 0), 0);
  const totalCif = totalFob + seguro + flete + otros;
  const totals = (items ?? []).reduce((acc: any, it: any) => {
    const c = calcImpuestosLinea(Number(it.valor_fob) || 0, totalFob, seguro, flete, otros, it.pct_gravamen, it.aplica_isc, it.pct_isc, it.pct_itbis, susp.suspendido);
    acc.gravamen += c.gravamen; acc.selectivo += c.selectivo; acc.itbis += c.itbis; acc.total += c.total;
    return acc;
  }, { gravamen: 0, selectivo: 0, itbis: 0, total: 0 });
  const fmt = (n: number) => n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const anyPct = (items ?? []).some((it: any) => it.pct_gravamen != null || it.aplica_isc);

  const tc = useTasaCambioForExpediente(exp);
  const [rateInput, setRateInput] = useState("");
  const [editandoTasa, setEditandoTasa] = useState(false);
  const qcTasa = useQueryClient();
  const tasa = tc.tasa;
  const rd = (n: number) => tasa != null ? fmt(n * tasa) : "—";
  const servicioUsd = Number(servicioAduaneroUsd) || 0;
  const duaUsd = tasa != null && tasa > 0 ? FORMULARIO_DUA_RD / tasa : 0;

  const mostrarCaptura = !tc.congelado && (tc.needsCapture || editandoTasa);

  // Actualizar la tasa congelada a la vigente en la fecha de Presentación Definitiva (editable).
  const [actTasa, setActTasa] = useState<{ fecha: string; valor: string; oficial: number | null } | null>(null);
  const [actGuardando, setActGuardando] = useState(false);
  const cargarTasaFecha = async (fecha: string) => {
    if (!fecha) { setActTasa((p) => p && { ...p, fecha, oficial: null }); return; }
    const { data, error } = await supabase.from("catalogo_tasas_cambio").select("tasa").eq("fecha", fecha).maybeSingle();
    if (error) { toast.error(error.message); return; }
    const oficial = data?.tasa != null ? Number(data.tasa) : null;
    setActTasa((p) => ({ fecha, valor: oficial != null ? oficial.toFixed(4) : (p?.valor ?? ""), oficial }));
  };
  const iniciarActualizarTasa = async () => {
    // Por defecto: hoy (día de la presentación definitiva); se puede cambiar.
    await cargarTasaFecha(hoyRDISO());
  };
  const confirmarActualizarTasa = async () => {
    if (!actTasa) return;
    const valor = Number(actTasa.valor);
    if (!actTasa.fecha) { toast.error("Selecciona la fecha de Presentación Definitiva."); return; }
    if (!(valor > 0)) { toast.error("Ingresa una tasa válida."); return; }
    setActGuardando(true);
    try {
      if (actTasa.oficial == null) {
        const { error } = await supabase.from("catalogo_tasas_cambio").upsert({ fecha: actTasa.fecha, tasa: valor }, { onConflict: "fecha" });
        if (error) throw error;
      }
      const { error } = await supabase.from("expedientes")
        .update({ tasa_cambio_usada: valor, fecha_tasa_manual: actTasa.fecha, tasa_cambio_congelada: true } as any)
        .eq("id", exp.id);
      if (error) throw error;
      toast.success(`Liquidación recalculada con tasa RD$ ${valor.toFixed(4)} del ${fmtLocalDate(actTasa.fecha)}`);
      setActTasa(null);
      qcTasa.invalidateQueries({ queryKey: ["expediente", exp.id] });
      qcTasa.invalidateQueries({ queryKey: ["catalogo_tasas_cambio"] });
    } catch (e: any) {
      toast.error(e.message ?? "No se pudo actualizar la tasa");
    } finally {
      setActGuardando(false);
    }
  };

  return (
    <div className="grid gap-4 pt-4 border-t">
      {actTasa && (
        <div className="rounded-lg border border-primary/40 bg-primary/5 p-4 grid gap-3">
          <div className="font-semibold text-sm">Actualizar tasa a la fecha de Presentación Definitiva</div>
          <p className="text-xs text-muted-foreground">
            {actTasa.oficial != null
              ? <>Tasa oficial registrada para ese día: RD$ {actTasa.oficial.toFixed(4)}. Puedes corregirla si la Declaración usó otra; la corrección se aplica solo a este expediente.</>
              : <>No hay tasa oficial registrada para ese día. Ingrésala; se guardará en el catálogo y en este expediente.</>}
            {tasa != null && <> Tasa actual del expediente: RD$ {tasa.toFixed(4)}.</>}
            {" "}Al confirmar, el CIF, los impuestos y el Total a Pagar en RD$ se recalculan y la tasa queda congelada de nuevo.
          </p>
          <div className="flex flex-wrap items-end gap-3">
            <div className="grid gap-1">
              <Label className="text-xs">Fecha de Presentación Definitiva</Label>
              <Input type="date" className="w-44" value={actTasa.fecha} onChange={(e) => cargarTasaFecha(e.target.value)} />
            </div>
            <div className="grid gap-1">
              <Label className="text-xs">RD$ por US$ 1.00</Label>
              <Input className="w-40 font-mono tabular-nums" inputMode="decimal" value={actTasa.valor}
                onChange={(e) => { const v = e.target.value.replace(/[$,\s]/g, ""); if (v === "" || /^\d*\.?\d{0,4}$/.test(v)) setActTasa({ ...actTasa, valor: v }); }} />
            </div>
            <a href="https://www.aduanas.gob.do/tasa-de-cambio/" target="_blank" rel="noopener noreferrer" className="text-xs text-primary underline flex items-center gap-1 pb-2.5">
              Ver tasa oficial <ExternalLink className="h-3 w-3" />
            </a>
            <div className="ml-auto flex gap-2">
              <Button variant="ghost" size="sm" onClick={() => setActTasa(null)} disabled={actGuardando}>Cancelar</Button>
              <Button size="sm" onClick={confirmarActualizarTasa} disabled={actGuardando || !actTasa.valor}>
                {actGuardando ? "Actualizando…" : "Actualizar y recalcular"}
              </Button>
            </div>
          </div>
        </div>
      )}
      {!tc.congelado && (
        <div className="flex flex-wrap items-end gap-3">
          <div className="grid gap-1">
            <Label className="text-xs">Fecha de la operación (para la tasa)</Label>
            {disabled ? (
              <span className="flex h-9 w-44 items-center text-[13px] text-foreground" data-fecha-operacion-lectura>
                {tc.fecha ? tc.fecha.split("-").reverse().join("/") : "—"}
              </span>
            ) : (
            <Input
              type="date"
              className="w-44"
              value={tc.fecha}
              disabled={disabled}
              onChange={async (e) => {
                if (disabled) return;
                const v = e.target.value;
                if (!v) return;
                const { error } = await supabase.from("expedientes").update({ fecha_tasa_manual: v } as any).eq("id", exp.id);
                if (error) { toast.error(error.message); return; }
                toast.success("Fecha de tasa actualizada");
                qcTasa.invalidateQueries({ queryKey: ["expediente", exp.id] });
              }}
            />
            )}
          </div>
          {!mostrarCaptura && (
            <Button
              variant="outline"
              size="sm"
              disabled={disabled}
              onClick={() => { if (disabled) return; setRateInput(tasa != null ? tasa.toFixed(4) : ""); setEditandoTasa(true); }}
            >
              Editar tasa
            </Button>
          )}
        </div>
      )}

      {mostrarCaptura && (
        <div id="tasa-oficial-captura" className="rounded-lg border border-amber-400 bg-amber-50 p-4">
          <div className="flex items-center gap-2 mb-2">
            <AlertTriangle className="h-4 w-4 text-amber-700" />
            <div className="font-semibold text-sm text-amber-900">
              {tc.needsCapture ? "Tasa de Cambio requerida" : "Editar Tasa de Cambio"}
            </div>
          </div>
          <p className="text-xs text-amber-900 mb-3">
            {tc.needsCapture ? (
              <>No existe una Tasa Oficial DGA para <b>{tc.fechaLabel}</b>. Ingrésala una sola vez y quedará
              guardada en el catálogo para todos los expedientes de ese día.</>
            ) : (
              <>Actualizarás la Tasa Oficial DGA de <b>{tc.fechaLabel}</b> en el catálogo y en este expediente.</>
            )}
          </p>
          <div className="flex flex-wrap items-end gap-3">
            <div className="grid gap-1">
              <Label className="text-xs">RD$ por US$ 1.00</Label>
              <Input
                className="w-40 font-mono tabular-nums"
                inputMode="decimal"
                placeholder="59.4100"
                value={rateInput}
                disabled={disabled}
                onChange={(e) => { if (disabled) return; const v = e.target.value.replace(/[$,\s]/g, ""); if (v === "" || /^\d*\.?\d{0,4}$/.test(v)) setRateInput(v); }}
              />
            </div>
            <a href="https://www.aduanas.gob.do/tasa-de-cambio/" target="_blank" rel="noopener noreferrer" className="text-xs text-blue-700 underline flex items-center gap-1 pb-2.5">
              Ver tasa oficial en aduanas.gob.do <ExternalLink className="h-3 w-3" />
            </a>
            <div className="ml-auto flex items-center gap-2">
              {editandoTasa && (
                <Button variant="ghost" size="sm" onClick={() => { setEditandoTasa(false); setRateInput(""); }} disabled={disabled}>
                  Cancelar
                </Button>
              )}
              <Button
                size="sm"
                disabled={disabled || tc.guardar.isPending || !rateInput || Number(rateInput) <= 0}
                onClick={() => tc.guardar.mutate(Number(rateInput), {
                  onSuccess: () => { toast.success(`Tasa RD$ ${rateInput} guardada para ${tc.fechaLabel}`); setRateInput(""); setEditandoTasa(false); },
                  onError: (e: any) => toast.error(e.message),
                })}
              >
                {tc.guardar.isPending ? "Guardando…" : "Guardar tasa"}
              </Button>
            </div>
          </div>
        </div>
      )}

      <div className="rounded-lg border border-amber-300/60 bg-amber-50/60 overflow-hidden">
        <div className="px-4 py-3 border-b border-amber-200 flex items-center gap-2 flex-wrap">
          <AlertTriangle className="h-4 w-4 text-amber-600" />
          <div className="font-semibold text-amber-900 text-sm">Liquidación de Impuestos — <span className="uppercase">Estimada</span></div>
          <span className="ml-auto text-right text-[11px] leading-tight">
            {tasa != null ? (
              <>
                <div className="text-amber-900 font-semibold"><span className="text-destructive">*</span> Tasa Oficial: RD$ {tasa.toFixed(4)} / US$1</div>
                <div className="text-amber-800">
                  {tc.fechaLabel}
                  {tc.origen === "congelada" && <span className="ml-1 inline-flex items-center gap-1 text-emerald-700"><ShieldCheck className="h-3 w-3" />congelada</span>}
                  {tc.congelado && !disabled && (
                    <button type="button" className="ml-2 underline text-primary font-medium" onClick={iniciarActualizarTasa}>
                      Actualizar tasa
                    </button>
                  )}
                </div>
              </>
            ) : (
              <span className="text-amber-800"><span className="text-destructive">*</span> Tasa Oficial DGA no capturada</span>
            )}
          </span>
        </div>
        {(() => {
          type Fila = { l: string; u: React.ReactNode; r: React.ReactNode; sub?: boolean };
          const grupos: { titulo: string; filas: Fila[] }[] = [
            { titulo: "CIF", filas: [
              { l: "Total FOB", u: fmt(totalFob), r: rd(totalFob) },
              { l: "Seguro", u: fmt(seguro), r: rd(seguro) },
              { l: "Flete", u: fmt(flete), r: rd(flete) },
              { l: "Otros", u: fmt(otros), r: rd(otros) },
              { l: "Total CIF", u: fmt(totalCif), r: rd(totalCif), sub: true },
            ]},
            { titulo: "Impuestos", filas: [
              { l: "Total Gravamen", u: fmt(totals.gravamen), r: rd(totals.gravamen) },
              { l: "Total Selectivo (ISC)", u: fmt(totals.selectivo), r: rd(totals.selectivo) },
              { l: "Total ITBIS", u: fmt(totals.itbis), r: rd(totals.itbis) },
              { l: "Total de Impuestos", u: fmt(totals.gravamen + totals.selectivo + totals.itbis), r: rd(totals.gravamen + totals.selectivo + totals.itbis), sub: true },
            ]},
            { titulo: "Servicio Aduanero / DUA", filas: [
              { l: "Servicio Aduanero", u: fmt(servicioUsd), r: rd(servicioUsd) },
              { l: "Formulario DUA (RD$258.26 fijo)", u: tasa != null ? fmt(duaUsd) : "—", r: fmt(FORMULARIO_DUA_RD) },
              { l: "Total Servicios DGA", u: fmt(servicioUsd + duaUsd), r: tasa != null ? fmt((servicioUsd + duaUsd) * tasa) : "—", sub: true },
            ]},
          ];
          return (
            <div className="text-sm tabular-nums">
              <div className="grid grid-cols-1 lg:grid-cols-3 lg:divide-x divide-amber-200">
                {grupos.map((g) => (
                  <table key={g.titulo} className="w-full border-t border-amber-200 lg:border-t-0">
                    <thead className="bg-amber-100/40 text-[11px] uppercase text-amber-900">
                      <tr>
                        <th className="text-left px-3 py-1.5 font-semibold">{g.titulo}</th>
                        <th className="text-right px-2 py-1.5 font-medium">US$</th>
                        <th className="text-right px-3 py-1.5 font-medium">RD$</th>
                      </tr>
                    </thead>
                    <tbody>
                      {g.filas.map((f) => (
                        <tr key={f.l} className={f.sub ? "border-t border-amber-200 bg-amber-100/30 font-semibold" : "border-t border-amber-200/60"}>
                          <td className={`px-3 py-1.5 ${f.sub ? "" : "text-muted-foreground"}`}>{f.l}</td>
                          <td className="text-right px-2 whitespace-nowrap">{f.u}</td>
                          <td className="text-right px-3 whitespace-nowrap">{f.r}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                ))}
              </div>
              <div className="grid grid-cols-[minmax(0,1fr)_auto_auto] gap-x-6 items-center border-t-2 border-primary bg-primary text-primary-foreground font-bold px-4 py-2.5">
                <span className="text-sm">TOTAL A PAGAR</span>
                <span className="text-right text-base whitespace-nowrap">US$ {fmt(totals.total + servicioUsd + duaUsd)}</span>
                <span className="text-right text-base whitespace-nowrap">RD$ {tasa != null ? fmt((totals.total + servicioUsd) * tasa + FORMULARIO_DUA_RD) : "—"}</span>
              </div>
            </div>
          );
        })()}
        {!anyPct && (
          <div className="px-4 py-2 text-[11px] text-amber-800 italic border-t border-amber-200">
            Aún no has capturado % Gravamen ni Selectivo en las líneas. Edita cada ítem para calcular impuestos.
          </div>
        )}
      </div>
    </div>
  );
}

function AvisoRegimenSuspensivo({ expedienteId }: { expedienteId: string }) {
  const susp = useImpuestosSusp();
  const qc = useQueryClient();
  const { data: roles } = useMyRoles();
  const { user } = useCurrentUser();
  const puede = (roles ?? []).some((r) => ["admin", "operaciones"].includes(r));
  const [busy, setBusy] = useState(false);
  if (!susp.suspensivo || !expedienteId) return null;
  const toggle = async () => {
    const activar = !susp.override;
    const msg = activar
      ? "¿Habilitar captura manual de impuestos en este expediente de régimen suspensivo? Úsalo solo si la DGA los exige."
      : "¿Desactivar el override? Los impuestos volverán a mostrarse en cero.";
    if (!window.confirm(msg)) return;
    setBusy(true);
    const { error } = await supabase.from("expedientes").update({
      impuestos_override_manual: activar,
      impuestos_override_at: activar ? new Date().toISOString() : null,
      impuestos_override_por: activar ? user?.id ?? null : null,
    }).eq("id", expedienteId);
    if (!error) {
      await supabase.from("auditoria").insert({ entidad: "expedientes", entidad_id: expedienteId, accion: activar ? "override_impuestos_on" : "override_impuestos_off" });
    }
    setBusy(false);
    if (error) { toast.error(error.message); return; }
    toast.success(activar ? "Captura manual de impuestos habilitada" : "Override desactivado");
    refrescarExpediente(qc, expedienteId);
  };
  return (
    <div className={cn("flex flex-wrap items-center justify-between gap-2 rounded-md border px-3 py-2 text-sm", susp.override ? "border-primary/40 bg-primary/5" : "border-amber-300 bg-amber-50 text-amber-900")}>
      <span className="font-medium">
        {susp.override ? "Impuestos capturados manualmente (override) en régimen suspensivo" : "⚠ Régimen suspensivo de impuestos — Solo aplica Servicio Aduanero"}
      </span>
      {puede && (
        <Button type="button" size="sm" variant="outline" disabled={busy} onClick={toggle}>
          {susp.override ? "Quitar override" : "Capturar impuestos manualmente (excepción DGA)"}
        </Button>
      )}
    </div>
  );
}

function PinesDesdeCostos({ expedienteId }: { expedienteId?: string }) {
  const { data: permisosVuce = [] } = useQuery({
    queryKey: ["permisos", expedienteId], enabled: !!expedienteId,
    queryFn: async () => { const r = await supabase.from("permisos").select("id,numero,estado").eq("expediente_id", expedienteId ?? ""); if (r.error) throw r.error; return r.data ?? []; },
  });
  const { data: filas = [] } = useQuery({
    queryKey: ["costos_producto", expedienteId],
    enabled: !!expedienteId,
    queryFn: () => expedienteId ? leerCostosMercancia(expedienteId) : Promise.resolve([]),
  });
  const linea = (etiqueta: string, tipo: "almacenaje" | "contenedor") => {
    const rs = (filas as any[]).filter((c) => esConceptoPagoPuerto(c.concepto, tipo));
    if (!rs.length) return <div><span className="font-medium">{etiqueta}:</span> <span className="text-muted-foreground">Sin registro en Costos</span></div>;
    return <div><span className="font-medium">{etiqueta}:</span> {rs.map((c, i) => {
      const { monto, detalle } = resumenPagoPuerto(c.monto_real, c.moneda, c.observaciones);
      const secundario = monto ? detalle : detalle || "registrado";
      return <span key={c.id ?? i}>{i ? "; " : ""}{monto && <span className="font-semibold tabular-nums">{monto}</span>}{monto && secundario && " · "}{secundario}</span>;
    })}</div>;
  };
  return (
    <div className="rounded-md border bg-muted/30 px-3 py-2 text-xs space-y-0.5">
      {linea("Almacenaje", "almacenaje")}
      {linea("Contenedor", "contenedor")}
      {permisosVuce.map(p => {
        const costo = costoDelPermiso(filas, p.numero ?? "");
        const resumen = costo ? resumenPagoPuerto(costo.monto_real, costo.moneda, costo.observaciones) : null;
        return <div key={p.id}><span className="font-medium">Permiso VUCE {p.numero}:</span> {resumen ? <><span className="font-semibold tabular-nums">{resumen.monto}</span>{resumen.detalle && ` · ${resumen.detalle}`}</> : <span className="text-muted-foreground">Sin registro en Costos</span>}</div>;
      })}
      <div className="text-[11px] text-muted-foreground">Solo lectura — se registra en «Costo de mercancía (para Liquidación)», pestaña Costos.</div>
    </div>
  );
}

function ResultadoOficialBlock({ exp, form, set, servicioAduaneroUsd = 0, disabled = false }: { exp: any; form: any; set: (k: string, v: any) => void; servicioAduaneroUsd?: number; disabled?: boolean }) {
  const susp = useImpuestosSusp();
  const tc = useTasaCambioForExpediente(exp);
  // Estimado total en US$: recalculado a partir de items — para simplicidad, tomamos del form (mercancía se recalcula por línea).
  const { data: items } = useQuery({
    queryKey: ["mercancia-items", exp.id],
    queryFn: async () => (await supabase.from("mercancia_items").select("*").eq("expediente_id", exp.id).is("deleted_at", null)).data ?? [],
  });
  const flete = Number(form.flete) || 0;
  const otros = Number(form.otros) || 0;
  const totalFob = (items ?? []).reduce((s: number, it: any) => s + (Number(it.valor_fob) || 0), 0);
  const seguro = seguroEfectivo(form, totalFob);
  const estimadoUsd = (items ?? []).reduce((acc: number, it: any) => {
    const c = calcImpuestosLinea(Number(it.valor_fob) || 0, totalFob, seguro, flete, otros, it.pct_gravamen, it.aplica_isc, it.pct_isc, it.pct_itbis, susp.suspendido);
    return acc + c.total;
  }, 0);
  const servicioUsd = Number(servicioAduaneroUsd) || 0;
  const estimadoRd = tc.tasa != null ? (estimadoUsd + servicioUsd) * tc.tasa + FORMULARIO_DUA_RD : null;
  const oficialRd = form.liq_oficial_total === "" || form.liq_oficial_total == null ? null : Number(form.liq_oficial_total);
  const dif = oficialRd != null && estimadoRd != null ? oficialRd - estimadoRd : null;
  const fmt = (n: number) => n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  return (
    <TarjetaCampos data-resultado-oficial-dga titulo={<span className="inline-flex items-center gap-2"><FileCheck className="h-4 w-4" aria-hidden="true" />Resultado oficial DGA</span>} nota="Opcional · al recibir la liquidación" columnas={4} lectura={disabled}
      previo={<div className="tc-previo"><AvisoRegimenSuspensivo expedienteId={exp?.id} /></div>}
      pie={<div className="tc-pie">
      <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
      {/* Cotejo de envío de valores */}
      <div className="flex items-center gap-3">
        {disabled ? <span className="text-[13px]">Valores enviados: <span className="font-medium">{form.valores_enviados ? "Sí" : "No"}</span></span> : <><Switch
          id="valores-enviados"
          checked={!!form.valores_enviados}
          disabled={disabled}
          onCheckedChange={(v) => {
            set("valores_enviados", v);
            set("valores_enviados_at", v ? new Date().toISOString() : null);
          }}
        />
        <Label htmlFor="valores-enviados" className="cursor-pointer">Valores enviados</Label></>}
        {form.valores_enviados && form.valores_enviados_at && (
          <span className="text-xs text-muted-foreground">
            {new Date(form.valores_enviados_at).toLocaleString("es-DO", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" })}
          </span>
        )}
      </div>
      <div className="flex-1 min-w-[280px]"><PinesDesdeCostos expedienteId={exp?.id} /></div>
      </div>
      <div className="grid gap-1 text-xs text-muted-foreground">
        {estimadoRd != null && (
          <>
            <div>Estimado (RD$): <span className="font-mono tabular-nums text-foreground">{fmt(estimadoRd)}</span></div>
            <div>Incluye Servicio Aduanero: <span className="font-mono tabular-nums text-foreground">RD$ {fmt(servicioUsd * (tc.tasa ?? 0))}</span> y Formulario DUA (RD$258.26 fijo).</div>
          </>
        )}
        {dif != null && (
          <div>
            Diferencia vs. estimado:{" "}
            <span className={`font-semibold tabular-nums ${dif >= 0 ? "text-destructive" : "text-emerald-700"}`}>
              {dif >= 0 ? "+" : "−"} RD$ {fmt(Math.abs(dif))}
            </span>
          </div>
        )}
        {tc.congelado && (
          <div className="inline-flex items-center gap-1 text-emerald-700">
            <ShieldCheck className="h-3 w-3" /> Tasa RD$ {tc.tasa?.toFixed(4)} congelada para trazabilidad histórica.
          </div>
        )}
      </div>
      </div>}>
      <div className={CLASE_CAMPO_TEXTO}>
        <Label>N.º Liquidación SIGA</Label>
        {disabled ? <ValorLectura>{form.liq_siga_numero || "—"}</ValorLectura> : <Input value={form.liq_siga_numero || ""} onChange={(e) => { set("liq_siga_numero", e.target.value); if (!form.liq_siga_estado) set("liq_siga_estado", "Registrada"); }} placeholder="LIQ-2026-000123" disabled={disabled} />}
      </div>
      <div className={CLASE_CAMPO_TEXTO}>
        <Label>Estado</Label>
        {disabled ? <ValorLectura>{form.liq_siga_estado || "—"}</ValorLectura> : <Select value={form.liq_siga_estado || undefined} onValueChange={(v) => set("liq_siga_estado", v)} disabled={disabled}>
          <SelectTrigger><SelectValue placeholder="Selecciona estado" /></SelectTrigger>
          <SelectContent>
            {Array.from(new Set(["Registrada", "Registrado/Aceptado", "Inspeccionada", "Pagada", "Liberada", "Con observación", "Rectificada", ...(form.liq_siga_estado ? [form.liq_siga_estado] : [])])).map((s) => <SelectItem key={s} value={s}>{s}</SelectItem>)}
          </SelectContent>
        </Select>}
      </div>
      <div className={CLASE_CAMPO_TEXTO}>
        <Label>PIN pago DGA</Label>
        {disabled ? <ValorLectura>{form.liq_siga_pin_pago || "—"}</ValorLectura> : <Input value={form.liq_siga_pin_pago || ""} onChange={(e) => set("liq_siga_pin_pago", e.target.value)} placeholder="PIN de pago" disabled={disabled} />}
      </div>
      <div className={CLASE_CAMPO_TEXTO}>
        <Label>Fecha de registro</Label>
        {disabled ? <ValorLectura>{fechaLectura(form.liq_siga_registro_at)}</ValorLectura> : <Input
          type="datetime-local"
          value={form.liq_siga_registro_at || ""}
          onChange={(e) => {
            const v = e.target.value;
            set("liq_siga_registro_at", v);
            // Autocompleta la vigencia (registro + 96 h) solo si está vacía.
            if (v && !form.liq_siga_termino_at) set("liq_siga_termino_at", terminoPin(v));
          }}
          disabled={disabled}
        />}
      </div>
      <div className={CLASE_CAMPO_TEXTO}>
        <Label>Fecha de Término<AyudaCampo nombre="Información de la fecha de término">Vigencia del PIN: 96 horas exactas desde la fecha de registro. Editable.</AyudaCampo></Label>
        {disabled ? <ValorLectura>{fechaLectura(form.liq_siga_termino_at)}</ValorLectura> : <Input type="datetime-local" value={form.liq_siga_termino_at || ""} onChange={(e) => set("liq_siga_termino_at", e.target.value)} disabled={disabled} />}
        <div className="flex flex-wrap items-center gap-2 text-[11px] text-muted-foreground empty:hidden">
          <BadgeVigenciaPinDga terminoAt={localInputToIso(form.liq_siga_termino_at)} fechaPago={form.liq_siga_fecha_pago || null} />
        </div>
      </div>
      <div className={CLASE_CAMPO_TEXTO}>
        <Label>Fecha de pago</Label>
        {disabled ? <ValorLectura>{fechaLectura(form.liq_siga_fecha_pago)}</ValorLectura> : <Input type="date" value={form.liq_siga_fecha_pago || ""} onChange={(e) => set("liq_siga_fecha_pago", e.target.value)} disabled={disabled} />}
      </div>
      <CampoTarjeta etiqueta="Total oficial (RD$)" numerico total>
        {disabled ? <ValorLectura className="font-semibold">{oficialRd != null ? fmt(oficialRd) : "—"}</ValorLectura> : <Input type="text" inputMode="decimal" value={form.liq_oficial_total ?? ""}
            onChange={(e) => {
              if (disabled) return;
              // Limpia cualquier valor pegado (ej. "RD$ 38,532.98" o "2,169,442.46" desde SIGA)
              // dejando solo el número, detectando si la coma es miles o decimal.
              const raw = e.target.value.replace(/[^\d.,]/g, "");
              const lastComma = raw.lastIndexOf(",");
              const lastDot = raw.lastIndexOf(".");
              let v = raw;
              if (lastComma !== -1 && lastDot !== -1) {
                // Conviven ambos separadores: el que aparece más a la derecha es el decimal.
                const sepMiles = lastComma > lastDot ? "." : ",";
                v = raw.split(sepMiles).join("");
                if (lastComma > lastDot) v = v.replace(",", ".");
              } else if (lastComma !== -1) {
                // Solo comas: decimal si tras la última coma hay 1-2 dígitos ("38,5"); miles si 3 ("2,169").
                const digitos = raw.length - lastComma - 1;
                if (digitos === 1 || digitos === 2) v = raw.replace(",", ".");
                else v = raw.split(",").join("");
              } else if (lastDot !== -1) {
                // Solo puntos: varios grupos de exactamente 3 dígitos ("2.169.442") es formato de miles.
                const grupos = raw.split(".");
                if (grupos.length > 2 && grupos.slice(1).every((g) => g.length === 3)) v = raw.split(".").join("");
              }
              const dot = v.indexOf(".");
              if (dot !== -1) v = v.slice(0, dot) + "." + v.slice(dot + 1).replace(/\./g, "").slice(0, 2);
              if (v === "" || /^\d*\.?\d{0,2}$/.test(v)) set("liq_oficial_total", v);
            }}
            placeholder="0.00" className="tabular-nums" disabled={disabled} />}
      </CampoTarjeta>
    </TarjetaCampos>
  );
}


function CotizacionServiciosExpedienteButton({ exp }: { exp: any }) {
  const { data: roles } = useMyRoles();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const canEdit = (roles ?? []).some((r) =>
    ["admin", "finanzas", "operaciones", "agente_aduanal", "contabilidad"].includes(r),
  );

  const { data: cot } = useQuery({
    queryKey: ["cotserv-expediente", exp.id],
    queryFn: async () => {
      const { data } = await supabase
        .from("cotizaciones_servicios")
        .select("id,numero,factura_id, facturas_ecf(id,encf)")
        .eq("expediente_id", exp.id)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();
      return data;
    },
  });

  const crear = useMutation({
    mutationFn: async () => {
      // Evita duplicados: si ya existe (creada desde otro punto de entrada), se reutiliza.
      const { data: existente } = await supabase
        .from("cotizaciones_servicios").select("id").eq("expediente_id", exp.id)
        .order("created_at", { ascending: false }).limit(1).maybeSingle();
      if (existente) return existente.id as string;
      const [{ count: nCostos }, { count: nGastos }] = await Promise.all([
        supabase.from("costos").select("id", { count: "exact", head: true }).eq("expediente_id", exp.id),
        supabase.from("gastos").select("id", { count: "exact", head: true }).eq("expediente_id", exp.id).is("deleted_at", null),
      ]);
      if (!nCostos && !nGastos &&
        !confirm("Este Expediente no tiene costos ni gastos registrados aún — la cotización puede salir incompleta. ¿Crearla de todos modos?")) {
        throw new Error("__cancelado__");
      }
      const { data: u } = await supabase.auth.getUser();
      const { data, error } = await supabase
        .from("cotizaciones_servicios")
        .insert({
          expediente_id: exp.id,
          cliente_id: exp.cliente_id ?? null,
          notas: `Expediente ${exp.numero}`,
          estado: "borrador",
          creado_por: u.user?.id ?? null,
        } as any)
        .select("id")
        .single();
      if (error) throw error;
      return data.id as string;
    },
    onSuccess: (cotId) => {
      toast.success("Cotización de servicios creada — agrega las líneas");
      qc.invalidateQueries({ queryKey: ["cotserv-expediente", exp.id] });
      qc.invalidateQueries({ queryKey: ["cotizaciones-servicios"] });
      navigate({ to: "/admin/cotizaciones-servicios", search: { editar: cotId } });
    },
    onError: (e: any) => { if (e?.message !== "__cancelado__") toast.error(e.message ?? "No se pudo crear la cotización"); },
  });

  if (!canEdit) return null;

  if (cot?.factura_id) {
    return (
      <Button
        variant="outline"
        size="sm"
        onClick={() => navigate({ to: "/admin/facturacion", search: { editar: cot.factura_id! } })}
      >
        <ExternalLink className="h-4 w-4 mr-1" />
        Ver Factura {(cot as any).facturas_ecf?.encf || ""}
      </Button>
    );
  }

  if (cot) {
    return (
      <Button
        variant="outline"
        size="sm"
        onClick={() => navigate({ to: "/admin/cotizaciones-servicios", search: { editar: cot.id } })}
      >
        <ExternalLink className="h-4 w-4 mr-1" />
        Ver Cotización de Servicios {cot.numero}
      </Button>
    );
  }

  return (
    <Button variant="outline" size="sm" disabled={crear.isPending} onClick={() => crear.mutate()}>
      <FileText className="h-4 w-4 mr-1" />
      Crear Cotización de Servicios
    </Button>
  );
}

function PreLiquidacionPdfButton({ exp }: { exp: any }) {
  const { user } = useCurrentUser();
  return <PdfGeneradoPreviewButton
    confirmarCambiosExpediente
    etiqueta="Pre-Liquidación (PDF)"
    titulo={`Pre-Liquidación · ${exp.numero}`}
    generar={async () => {
    // Siempre leer datos frescos de la base para que el PDF refleje los últimos cambios
    const [itemsRes, expRes, contRes] = await Promise.all([
      supabase
        .from("mercancia_items")
        .select("*")
        .eq("expediente_id", exp.id)
        .is("deleted_at", null)
        .order("item_no"),
      supabase.from("expedientes").select("*, clientes(nombre, rnc)").eq("id", exp.id).maybeSingle(),
      supabase.from("expediente_contenedores").select("*").eq("expediente_id", exp.id).order("item_no"),
    ]);

    const list = itemsRes.data ?? [];
    const expData: any = await conConsignatarioEfectivo(expRes.data ? { ...exp, ...expRes.data } : exp);
    const contenedoresList = (contRes.data ?? []).map((c: any) => ({
      item_no: c.item_no,
      numero: c.numero_contenedor,
      sello1: c.sello1,
      tipo: c.tipo_contenedor,
    }));
    if (list.length === 0) throw new Error("El expediente no tiene ítems de mercancía.");

    const impuestosSuspendidos = (await esRegimenSuspensivo(expData.regimen_aduanero)) && !expData.impuestos_override_manual;
    const { doc } = await buildPreLiquidacionPdf({
      impuestosSuspendidos,
      infoCols: [
        [
          ["N° Expediente", expData.numero ?? "—"],
          ["BL/AWB", expData.bl_awb ?? "—"],
          ["Régimen", expData.regimen_aduanero ?? "—"],
          ["Estado", ESTADO_LABEL[expData.estado ?? ""] ?? (expData.estado ?? "—")],
        ],
        [
          ["Depósito/Puerto arribo", expData.puerto_arribo ?? "—"],
          ["País de procedencia", expData.pais_procedencia ?? expData.pais_procedencia_codigo ?? expData.pais_origen ?? "—"],
          ["Manifiesto / DUA", expData.numero_dua ?? "—"],
          ["Fecha de llegada", expData.fecha_compromiso ? fmtLocalDate(expData.fecha_compromiso) : "—"],
        ],
        [
          ["Importador", expData.clientes?.nombre ?? "—"],
          ["RNC/Documento", expData.clientes?.rnc ?? "—"],
          ["Agente Aduanero", "Francisco Enerio Lopez Martinez (072-08)"],
          ["Suplidor", expData.suplidor ?? "—"],
        ],
      ],
      items: (list as any[]).map((it) => ({ ...it, origen: it.pais_origen || expData.pais_origen || "—" })),
      seguro: seguroEfectivo(expData, (list as any[]).reduce((s, it) => s + (Number(it.valor_fob) || 0), 0)),
      flete: Number(expData.flete) || 0,
      otros: Number(expData.otros) || 0,
      tasaCambio: Number(expData.tasa_cambio_usada) || 0,
      usuarioEmail: user?.email ?? null,
      totalFobOverride: Number(expData.total_fob) || null,
      totalCifOverride: Number(expData.total_cif) || null,
      pesoBruto: expData.peso_bruto ?? null,
      pesoNeto: expData.peso_neto ?? null,
      contenedores: contenedoresList.length
        ? contenedoresList.map((c) => ({ item_no: c.item_no, numero: c.numero, sello1: c.sello1, tipo: c.tipo }))
        : (expData.numeros_contenedores ?? null),
      servicioAduaneroUsd: await servicioAduaneroDeExpediente(expData),
    });

    const nombre = `PRE-LIQUIDACION DE EXP. ${expData.numero ?? "expediente"}_${new Date().toISOString().slice(0, 10)}.pdf`;
    doc.setProperties({ title: nombre.replace(/\.pdf$/, "") });
    return documentoPdfGenerado(doc, nombre, `Pre-Liquidación · ${expData.numero ?? "Sin número"} · ${nombre}`, { expedienteId: exp.id });
    }}
  />;
}

function LiquidacionFinalPdfButton({
  exp,
  list,
  calcFila,
  gastosAdicionales,
  gastosAdicionalesUsdDirecto,
  servicioUsd,
  tasaCambio,
  costosProducto,
}: {
  exp: any;
  list: any[];
  calcFila: (it: any) => any;
  gastosAdicionales: number;
  gastosAdicionalesUsdDirecto: number;
  servicioUsd: number;
  tasaCambio: number;
  costosProducto: any[];
}) {
  const { user } = useCurrentUser();
  const qcLiq = useQueryClient();
  return <PdfGeneradoPreviewButton
    confirmarCambiosExpediente
    etiqueta="Liquidación Final (PDF)"
    titulo={`Liquidación Final · ${exp.numero}`}
    generar={async () => {
    if (list.length === 0) throw new Error("El expediente no tiene ítems de mercancía.");
    // Al generar la Liquidación Final se congela la tasa: un ajuste posterior del catálogo no debe mover el costo por unidad.
    if (!exp.tasa_cambio_congelada && tasaCambio > 0) {
      const { error: eTasa } = await supabase
        .from("expedientes")
        .update({ tasa_cambio_congelada: true, tasa_cambio_usada: tasaCambio })
        .eq("id", exp.id);
      if (eTasa) throw new Error(`No se pudo congelar la tasa de cambio: ${eTasa.message}`);
      qcLiq.invalidateQueries({ queryKey: ["expediente", exp.id] });
    }
    const { jsPDF } = await import("jspdf");
    const autoTable = (await import("jspdf-autotable")).default;

    const nf = (n: number) => n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    // Convierte un valor en USD a RD$ usando la tasa de cambio del expediente.
    // Devuelve "—" si no hay tasa cargada (0/null) para evitar RD$0.00 engañosos.
    const rd = (usd: number | null | undefined) => {
      if (usd == null) return "—";
      if (!tasaCambio || tasaCambio <= 0) return "—";
      return nf(usd * tasaCambio);
    };

    const doc = new jsPDF({ orientation: "landscape", unit: "pt", format: "a4" });
    const pageW = doc.internal.pageSize.getWidth();
    const pageH = doc.internal.pageSize.getHeight();
    const M = 32;

    const finalizadaEn = list.find((it) => it.liquidacion_final_en)?.liquidacion_final_en ?? null;

    doc.setFontSize(13); doc.setFont("helvetica", "bold");
    doc.text("ADECOMEX SRL — Gestión y Logística", M, 40);
    doc.setFontSize(11);
    doc.text("LIQUIDACIÓN FINAL DE PRODUCTO", M, 58);
    doc.setFontSize(8); doc.setFont("helvetica", "normal"); doc.setTextColor(100);
    const expLabel = "N° Expediente: ";
    doc.text(expLabel, M, 70);
    doc.setFont("helvetica", "bold"); doc.setTextColor(190, 30, 44);
    const numeroExp = exp.numero ?? "—";
    doc.text(numeroExp, M + doc.getTextWidth(expLabel), 70);
    doc.setFont("helvetica", "normal"); doc.setTextColor(100);
    const clienteEf = (await fetchConsignatarioEfectivo(exp.id, exp.clientes ?? null)).cliente;
    doc.text(`   |   Cliente: ${clienteEf?.nombre ?? "—"}${clienteEf?.rnc ? ` (RNC ${clienteEf.rnc})` : ""}`, M + doc.getTextWidth(expLabel) + doc.getTextWidth(numeroExp), 70);
    doc.text(
      `Generado: ${new Date().toLocaleString("es-DO")}   |   Usuario: ${user?.email ?? "—"}`,
      M,
      82,
    );
    if (finalizadaEn) {
      doc.setTextColor(16, 122, 87); doc.setFont("helvetica", "bold");
      doc.text(`Finalizada el ${new Date(finalizadaEn).toLocaleString("es-DO")}`, M, 94);
    } else {
      doc.setTextColor(180, 40, 40); doc.setFont("helvetica", "bold");
      doc.text("BORRADOR — liquidación aún no finalizada", M, 94);
    }
    doc.setFont("helvetica", "normal"); doc.setTextColor(0);

    const r = calcularResultadosLiquidacion({ exp, list, calcFila, gastosAdicionales, gastosAdicionalesUsdDirecto, servicioUsd, tasaCambio, costosProducto });
    const t = r.totales;
    const { margenTotal, margenPct, hayVenta } = r;
    const body = r.productos.map(({ c, descripcion, pais, margenUnit, pct }) => [
      descripcion, pais, nf(c.cant),
      rd(c.est.gravamen), rd(c.gr), rd(c.est.selectivo), rd(c.ir), rd(c.est.itbis), rd(c.tr),
      nf(c.costoUnit),
      c.cv == null ? "—" : nf(c.cv),
      margenUnit == null ? "—" : nf(margenUnit),
      pct == null ? "—" : `${pct.toFixed(1)}%`,
    ]);
    const headMain = [
      "Descripción", "País de Origen", "Cantidad", "Gravamen Est. (RD$)", "Gravamen Real (RD$)", "ISC Est. (RD$)", "ISC Real (RD$)",
      "ITBIS Est. (RD$)", "ITBIS Real (RD$)", "Costo Unit. Real", "Costo de Venta", "Margen Unit.", "% Margen",
    ];
    const footMain = [
      "TOTALES", "", nf(t.cant), rd(t.gEst), rd(t.gReal), rd(t.iEst), rd(t.iReal),
      rd(t.tEst), rd(t.tReal), "", "", nf(margenTotal), `${margenPct.toFixed(1)}%`,
    ];
    const nCols = hayVenta ? 13 : 10;
    const destacado = { fillColor: [254, 243, 199] as [number, number, number], textColor: 20, fontStyle: "bold" as const, fontSize: 8 };

    autoTable(doc, {
      startY: 106,
      head: [headMain.slice(0, nCols)],
      body: body.map((r) => r.slice(0, nCols)),
      foot: [footMain.slice(0, nCols)],
      theme: "grid",
      headStyles: { fillColor: [30, 58, 138], fontSize: 7 },
      bodyStyles: { fontSize: 6.8 },
      footStyles: { fillColor: [226, 232, 240], textColor: 20, fontStyle: "bold", fontSize: 7 },
      columnStyles: {
        0: { cellWidth: 130 }, 1: { cellWidth: 50 },
        2: { halign: "right" }, 3: { halign: "right" }, 4: { halign: "right" },
        5: { halign: "right" }, 6: { halign: "right" }, 7: { halign: "right" },
        8: { halign: "right" }, 9: { halign: "right", ...destacado }, 10: { halign: "right" },
        11: { halign: "right" }, 12: { halign: "right" },
      },
      didParseCell: (d: any) => {
        if (d.column.index === 9 && d.section === "head") { d.cell.styles.fillColor = [180, 83, 9]; d.cell.styles.fontSize = 7.5; }
      },
      margin: { left: M, right: M },
    });

    // --- Desglose del Costo Unitario Real por componente ---
    const td = r.totalesDesglose;
    const bodyDesglose = r.desglose.map((d) => [
      d.descripcion, nf(d.cant), nf(d.fobU), nf(d.segU), nf(d.fleU), nf(d.otrU),
      rd(d.cifU), d.grU == null ? "—" : rd(d.grU), d.irU == null ? "—" : rd(d.irU),
      nf(d.gpU), nf(d.costoUnit),
    ]);

    autoTable(doc, {
      startY: (doc as any).lastAutoTable.finalY + 12,
      head: [[
        "Desglose del Costo Unitario Real por Producto", "Cantidad", "FOB Unit.", "Seguro Unit.",
        "Flete Unit.", "Otros Unit.", "CIF Unit. (RD$)", "Gravamen Real Unit. (RD$)", "ISC Real Unit. (RD$)",
        "Gastos Prod. Unit.", "Costo Unit. Real",
      ]],
      body: bodyDesglose,
      foot: [[
        "TOTALES", nf(td.cant), nf(td.fob), nf(td.seg), nf(td.fle), nf(td.otr),
        rd(td.cif), rd(td.gr), rd(td.ir), nf(td.gp), nf(td.cu),
      ]],
      theme: "grid",
      headStyles: { fillColor: [30, 58, 138], fontSize: 7 },
      bodyStyles: { fontSize: 6.8 },
      footStyles: { fillColor: [226, 232, 240], textColor: 20, fontStyle: "bold", fontSize: 7 },
      columnStyles: {
        0: { cellWidth: 150 },
        1: { halign: "right" }, 2: { halign: "right" }, 3: { halign: "right" },
        4: { halign: "right" }, 5: { halign: "right" }, 6: { halign: "right" },
        7: { halign: "right" }, 8: { halign: "right" }, 9: { halign: "right" },
        10: { halign: "right" },
      },
      margin: { left: M, right: M },
    });

    // --- Summary block: 3 tables side-by-side, always trying to fit on page 1 ---
    const COL_W = 250;
    const GAP = 14;
    let summaryStartY = (doc as any).lastAutoTable.finalY + 10;
    const availH = pageH - 40 - summaryStartY;
    // tallest block is the costos table: header + rows + footer
    const maxRows = Math.max(8, (r.costosMercancia.length || 1) + 1);
    // shrink typography progressively so the block fits in the remaining space
    let fs = 8;
    let cellPad = 3;
    const blockH = (f: number, p: number) => (maxRows + 1) * (f + p * 2 + 2) + 4;
    while (fs > 5.5 && blockH(fs, cellPad) > availH) {
      fs -= 0.5;
      if (cellPad > 1.2) cellPad -= 0.4;
    }
    if (blockH(fs, cellPad) > availH) {
      doc.addPage();
      summaryStartY = 50;
      fs = 8;
      cellPad = 3;
    }
    const sStyles = { fontSize: fs, cellPadding: cellPad } as any;
    const sHead = { fillColor: [30, 58, 138] as [number, number, number], fontSize: fs, cellPadding: cellPad };

    autoTable(doc, {
      startY: summaryStartY,
      pageBreak: "avoid",
      head: [["Componentes de la Inversión (US$)", ""]],
      body: [
        ["FOB Total", nf(r.componentes.fobTotal)],
        ["Seguro Total", nf(r.componentes.seguro)],
        ["Flete Total", nf(r.componentes.flete)],
        ["Otros Total", nf(r.componentes.otros)],
        ["Gravamen Real Total", nf(r.componentes.gravamenReal)],
        ["Servicio Aduanero", nf(r.componentes.servicioUsd)],
        ["Formulario DUA (RD$258.26 fijo)", tasaCambio > 0 ? nf(FORMULARIO_DUA_RD / tasaCambio) : "s/t"],
        ["ISC Real Total", nf(r.componentes.iscReal)],
        ["Costo de Mercancía (USD, sin Servicio Aduanero)", nf(r.componentes.costoMercanciaUsd)],
        ["INVERSIÓN TOTAL", nf(r.componentes.inversionTotal)],
      ],
      theme: "grid",
      headStyles: sHead,
      bodyStyles: sStyles,
      columnStyles: { 0: { fontStyle: "bold", textColor: 90, cellWidth: 140 }, 1: { halign: "right" } },
      margin: { left: M, right: M },
      tableWidth: COL_W,
    });
    const componentesFinalY = (doc as any).lastAutoTable.finalY;

    autoTable(doc, {
      startY: summaryStartY,
      pageBreak: "avoid",
      head: [["Costo de Mercancía", "DOP", "USD"]],
      body: r.costosMercancia.length
        ? r.costosMercancia.map((c) => [
            `${c.concepto}${c.reemplazada ? " (reemplazada, no se suma)" : ""}`,
            c.dop == null ? "s/t" : nf(c.dop),
            c.usd == null ? "s/t" : nf(c.usd),
          ])
        : [["Sin costos registrados", "—", "—"]],
      foot: [[
        "TOTAL",
        nf(r.costosTotal.dop),
        r.costosTotal.usd == null ? "s/t" : nf(r.costosTotal.usd),
      ]],
      theme: "grid",
      headStyles: sHead,
      bodyStyles: sStyles,
      footStyles: { fillColor: [226, 232, 240], textColor: 20, fontStyle: "bold", fontSize: fs, cellPadding: cellPad },
      columnStyles: { 0: { cellWidth: 110 }, 1: { halign: "right" }, 2: { halign: "right" } },
      margin: { left: M + COL_W + GAP, right: M },
      tableWidth: COL_W,
    });
    const costosFinalY = (doc as any).lastAutoTable.finalY;

    autoTable(doc, {
      startY: summaryStartY,
      pageBreak: "avoid",
      head: [["Resumen final (US$)", ""]],
      body: hayVenta
        ? [
            ["Inversión total", nf(t.inv)],
            ["Valor de venta esperado", nf(t.venta)],
            ["Margen esperado total", `${nf(margenTotal)} (${margenPct.toFixed(1)}%)`],
          ]
        : [
            ["Inversión total", nf(t.inv)],
            [{ content: "Precio de venta aún no asignado — este costo real es la base para fijarlo.", colSpan: 2, styles: { fontStyle: "italic", textColor: 80, halign: "left" } }],
          ],
      theme: "grid",
      headStyles: sHead,
      bodyStyles: sStyles,
      columnStyles: { 0: { fontStyle: "bold", textColor: 90, cellWidth: 130 }, 1: { halign: "right" } },
      margin: { left: M + (COL_W + GAP) * 2, right: M },
      tableWidth: COL_W,
    });
    const resumenFinalY = (doc as any).lastAutoTable.finalY;
    (doc as any).lastAutoTable.finalY = Math.max(componentesFinalY, costosFinalY, resumenFinalY);


    const nota =
      "El ITBIS no se incluye en el Costo Unitario Real por ser crédito fiscal recuperable. " +
      "Los montos en DOP se convierten a USD con la tasa de cambio registrada en el Expediente (exp.tasa_cambio_usada).";
    let notaY = (doc as any).lastAutoTable.finalY + 36;
    doc.setFontSize(7.5); doc.setTextColor(110);
    const lines = doc.splitTextToSize(nota, pageW - M * 2);
    if (notaY + lines.length * 10 > pageH - 40) { doc.addPage(); notaY = 50; }
    doc.text(lines, M, notaY);
    doc.setTextColor(0);

    const pages = doc.getNumberOfPages();
    for (let i = 1; i <= pages; i++) {
      doc.setPage(i);
      doc.setFontSize(8); doc.setTextColor(120);
      doc.text(`Página ${i} de ${pages}`, pageW - M, pageH - 20, { align: "right" });
    }

    const nombre = `LIQUIDACION FINAL DE EXP. ${exp.numero ?? "expediente"}_${new Date().toISOString().slice(0, 10)}.pdf`;
    doc.setProperties({ title: nombre.replace(/\.pdf$/, "") });
    return documentoPdfGenerado(doc, nombre, `Liquidación Final · ${exp.numero ?? "Sin número"} · ${nombre}`, { expedienteId: exp.id });
    }}
  />;
}


// ---------------------------------------------------------------------------
// Liquidación Final por producto → entrada a Almacén
// ---------------------------------------------------------------------------
function LiquidacionFinalSection({ exp, draft, setDraft }: { exp: any; draft: Record<string, Record<string, string>>; setDraft: Dispatch<SetStateAction<Record<string, Record<string, string>>>> }) {
  const susp = useImpuestosSusp();
  const qc = useQueryClient();
  const { user } = useCurrentUser();
  const { data: roles } = useMyRoles();
  const isAdmin = (roles ?? []).some((r) => r === "admin");
  const canEdit = (roles ?? []).some((r) => ["admin", "finanzas", "operaciones", "agente_aduanal", "contabilidad"].includes(r));

  const { data: items } = useQuery({
    queryKey: ["mercancia-items", exp.id],
    queryFn: async () =>
      (await supabase.from("mercancia_items").select("*").eq("expediente_id", exp.id).is("deleted_at", null).order("item_no")).data ?? [],
  });

  const { data: costosAdic } = useQuery({
    queryKey: ["costos-producto-liq", exp.id],
    queryFn: () => leerCostosMercancia(exp.id),
  });
  // Servicio Aduanero (pago a la DGA) es costo de mercancía: suma al costo por unidad.
  const { data: filasServLiq = [] } = useFilasServicioAduanero(exp.id);
  const { data: tarifasLiq = [] } = useTarifasServicioAduanero();
  const servicioLiqUsd = totalServicioUsd(filasServLiq, tarifasLiq);
  // Las mismas claves de Transportes/Finanzas mantienen las lecturas actualizadas al editar allí.
  const { data: transportesLiq = [] } = useQuery({
    queryKey: ["transportes-por-expediente", exp.id],
    queryFn: async () => {
      const { data, error } = await supabase.from("transportes").select("*").eq("expediente_id", exp.id).is("eliminado_en", null).order("created_at", { ascending: false });
      if (error) throw error;
      return data ?? [];
    },
  });
  const { data: gastosLiq = [] } = useQuery({
    queryKey: ["gastos", exp.id],
    queryFn: async () => {
      const { data, error } = await supabase.from("gastos").select("*").eq("expediente_id", exp.id).is("deleted_at", null).order("created_at");
      if (error) throw error;
      return data ?? [];
    },
  });
  const filasAdic = [...(costosAdic ?? []), ...costosAutomaticosLiquidacion(transportesLiq, gastosLiq)];
  const gastosAdicionales = totalCostoMercanciaRd(filasAdic.filter((c) => c.moneda !== "USD"), servicioLiqUsd);
  const gastosAdicionalesUsdDirecto = totalCostoMercanciaRd(filasAdic.filter((c) => c.moneda === "USD"), servicioLiqUsd);
  const tasaCambio = Number(exp.tasa_cambio_usada) || 0;
  const faltaTasa = gastosAdicionales > 0 && tasaCambio <= 0;
  // Formulario DUA (cargo fijo) se suma automáticamente al costo real, como el Servicio Aduanero.
  const gastosAdicionalesUSD = (tasaCambio > 0 ? (gastosAdicionales + FORMULARIO_DUA_RD) / tasaCambio : 0) + servicioLiqUsd + gastosAdicionalesUsdDirecto;

  const { data: almacenes } = useQuery({
    queryKey: ["almacenes-activos"],
    queryFn: async () =>
      (await (supabase.from("almacenes" as any) as any).select("id,nombre,ubicacion").eq("activo", true).order("nombre")).data ?? [],
  });
  const { data: stockExistente } = useQuery({
    queryKey: ["almacen-stock-exp", exp.id],
    queryFn: async () =>
      (await (supabase.from("almacen_stock" as any) as any).select("almacen_id").eq("expediente_id", exp.id).limit(1)).data ?? [],
  });
  const [almacenId, setAlmacenId] = useState<string>("");
  useEffect(() => {
    const prev = (stockExistente ?? [])[0]?.almacen_id;
    if (prev && !almacenId) setAlmacenId(prev);
  }, [stockExistente]);

  const list = (items ?? []) as any[];
  const flete = Number(exp.flete) || 0;
  const otros = Number(exp.otros) || 0;
  const totalFob = list.reduce((s, it) => s + (Number(it.valor_fob) || 0), 0);
  const seguro = seguroEfectivo(exp, totalFob);


  const finalizado = list.length > 0 && list.every((it) => it.liquidacion_final_en);
  const [reabierto, setReabierto] = useState(false);
  const editable = canEdit && (!finalizado || reabierto);

  // Estimado de la línea: la misma fórmula de la ficha Generales (calcImpuestosLinea).
  const estLinea = (it: any) =>
    calcImpuestosLinea(
      Number(it.valor_fob) || 0, totalFob, seguro, flete, otros,
      it.pct_gravamen, it.aplica_isc, it.pct_isc, it.pct_itbis, susp.suspendido,
    );
  const val = (it: any, campo: string) => {
    const d = draft[it.id]?.[campo];
    if (d !== undefined) return d;
    const v = it[campo];
    if (v == null || v === "") {
      // Sin monto guardado, Grav./ISC/ITBIS Real arrancan con su columna «Est»; el usuario puede editarlos.
      const precargado = valorRealInicial(campo, v, estLinea(it));
      if (precargado !== null) return precargado;
    }
    return v == null ? "" : String(v);
  };
  const num = (it: any, campo: string) => {
    const v = val(it, campo);
    return v === "" ? null : Number(v);
  };
  const setVal = (id: string, campo: string, v: string) =>
    setDraft((p) => ({ ...p, [id]: { ...(p[id] ?? {}), [campo]: v } }));
  const setVals = (id: string, campos: Record<string, string>) =>
    setDraft((p) => ({ ...p, [id]: { ...(p[id] ?? {}), ...campos } }));
  const pctComun = gananciaComunGuardada(list);
  const porcentajesActuales = list.map(it => draft[it.id]?.pct_ganancia_venta ?? (it.pct_ganancia_venta == null ? (pctComun == null ? "" : String(pctComun)) : String(it.pct_ganancia_venta)));
  const porcentajeSuperior = porcentajesActuales.every(v => v === porcentajesActuales[0]) ? porcentajesActuales[0] ?? "" : "";
  const aplicarPctComun = (v: string) => setDraft(prev => aplicarGananciaTodos(prev, list.map(it => it.id), v));
  const modoVenta = (it: any): "directo" | "pct" =>
    (draft[it.id]?.modo_venta as any) ?? (it.pct_ganancia_venta != null || (pctComun != null && !(Number(it.costo_venta_unitario) > 0)) ? "pct" : "directo");

  // Adaptación exclusivamente visual: PDF, inventario y persistencia siguen usando US$.
  const tasaValida = Number.isFinite(tasaCambio) && tasaCambio > 0;
  const rd = (usd: number | null) => impuestoPantallaRd(usd, tasaCambio);
  const valRd = (it: any, campo: string) => {
    const monto = rd(num(it, campo));
    return monto == null ? "" : String(monto);
  };
  const setValRd = (id: string, campo: string, monto: string) => {
    const usd = impuestoEditadoUsd(monto, tasaCambio);
    if (usd !== null) setVal(id, campo, usd);
  };

  const nf = (n: number | null, decimales = 2) =>
    n == null ? "—" : n.toLocaleString("en-US", { minimumFractionDigits: decimales, maximumFractionDigits: decimales });

  const calcFila = (it: any) => {
    const fob = Number(it.valor_fob) || 0;
    const est = estLinea(it);
    const cant = Number(it.cantidad) || 0;
    const shareLinea = totalFob > 0 ? fob / totalFob : 0;
    const gastosAdicLinea = gastosAdicionalesUSD * shareLinea;
    const gr = num(it, "gravamen_real");
    const ir = num(it, "isc_real");
    const tr = num(it, "itbis_real");
    const costoUnit = costoUnitarioReal(est.cifLinea, gr ?? 0, ir ?? 0, gastosAdicionalesUSD, shareLinea, cant);
    const modo = modoVenta(it);
    const pct = modo === "pct" ? (draft[it.id]?.pct_ganancia_venta !== undefined ? num(it, "pct_ganancia_venta") : num(it, "pct_ganancia_venta") ?? pctComun) : null;
    // En modo %, el precio se deriva siempre del costo en vivo (también al cargar con un % guardado),
    // salvo que el usuario lo haya ajustado a mano en esta sesión (cv_auto === "").
    const manual = draft[it.id]?.cv_auto === "";
    const auto = modo === "pct" && !manual ? precioVentaPorGanancia(costoUnit, pct) : null;
    const cv = auto ?? num(it, "costo_venta_unitario");
    return { fob, est, cant, gr, ir, tr, cv, costoUnit, gastosAdicLinea, pct };
  };

  const completo = !!almacenId && list.length > 0 && list.every((it) => {
    const c = calcFila(it);
    return c.gr != null && c.ir != null && c.tr != null;
  });

  const Diff = ({ real, est }: { real: number | null; est: number }) => {
    if (real == null) return <span className="text-muted-foreground">—</span>;
    const d = Number((real - est).toFixed(2)) || 0; // diferencia en centavos: la precarga igual a «Est» da 0.00 exacto
    const cls = d > 0 ? "text-destructive font-medium" : "text-emerald-600 font-medium";
    return <span className={cls}>{d > 0 ? "+" : ""}{nf(d)}</span>;
  };

  // Tras finalizar, el Costo de Venta se sigue pudiendo cargar sin reabrir la liquidación.
  const guardarVenta = useMutation({
    mutationFn: async ({ itemId, valor, pct }: { itemId: string; valor: number | null; pct: number | null }) => {
      const { error: e1 } = await supabase.from("mercancia_items").update({ costo_venta_unitario: valor, pct_ganancia_venta: pct } as any).eq("id", itemId);
      if (e1) throw e1;
      const { error: e2 } = await (supabase.from("almacen_stock" as any) as any).update({ costo_venta_unitario: valor }).eq("mercancia_item_id", itemId);
      if (e2) throw e2;
    },
    onSuccess: async (_, variables) => {
      toast.success("Costo de Venta guardado");
      await qc.invalidateQueries({ queryKey: ["mercancia-items", exp.id] });
      setDraft((prev) => { const next = { ...prev }; delete next[variables.itemId]; return next; });
    },
    onError: (e: any) => toast.error(e.message),
  });

  const finalizar = useMutation({
    mutationFn: async () => {
      const ahora = new Date().toISOString();
      for (const it of list) {
        const c = calcFila(it);
        const { error: e1 } = await supabase
          .from("mercancia_items")
          .update({
            gravamen_real: c.gr,
            isc_real: c.ir,
            itbis_real: c.tr,
            costo_venta_unitario: c.cv,
            pct_ganancia_venta: c.pct,
            liquidacion_final_en: ahora,
            liquidacion_final_por: user?.id ?? null,
          } as any)
          .eq("id", it.id);
        if (e1) throw e1;

        const { error: e2 } = await (supabase.from("almacen_stock" as any) as any).upsert(
          {
            expediente_id: exp.id,
            mercancia_item_id: it.id,
            producto: it.detalle_producto ?? "Producto",
            codigo_arancelario: it.codigo_arancelario ?? null,
            unidad: it.unidad_medida ?? null,
            pais_origen: (it as any).pais_origen ?? null,
            cantidad: c.cant,
            cantidad_disponible: c.cant,
            almacen_id: almacenId || null,
            costo_unitario_real: Number(c.costoUnit.toFixed(2)),
            costo_venta_unitario: c.cv,
            fecha_entrada: ahora,
            creado_por: user?.id ?? null,
          },
          { onConflict: "mercancia_item_id" },
        );
        if (e2) throw e2;
      }
      await supabase.from("auditoria").insert({
        entidad: "expedientes",
        entidad_id: exp.id,
        accion: `liquidacion_final:${exp.numero}`,
      });
    },
    onSuccess: () => {
      toast.success("Liquidación final registrada y enviada a Almacén");
      setDraft({});
      setReabierto(false);
      qc.invalidateQueries({ queryKey: ["mercancia-items", exp.id] });
    },
    onError: (e: any) => toast.error(e.message),
  });

  const guardarBorrador = useMutation({
    mutationFn: async () => {
      for (const it of list.filter((it) => draft[it.id])) {
        const c = calcFila(it);
        const payload = { gravamen_real: c.gr, isc_real: c.ir, itbis_real: c.tr, costo_venta_unitario: c.cv, pct_ganancia_venta: c.pct };
        const { error } = await supabase.from("mercancia_items").update(payload).eq("id", it.id);
        if (error) throw error;
        if (it.liquidacion_final_en) {
          const { error: stockError } = await supabase.from("almacen_stock").update({ costo_venta_unitario: c.cv ?? undefined }).eq("mercancia_item_id", it.id);
          if (stockError) throw stockError;
        }
      }
    },
    onSuccess: async () => { await qc.invalidateQueries({ queryKey: ["mercancia-items", exp.id] }); setDraft({}); toast.success("Cambios de Liquidación guardados"); },
    onError: (e: any) => toast.error(e.message),
  });
  useEditorExpediente(canEdit && Object.keys(draft).length > 0, guardarBorrador.isPending || guardarVenta.isPending || finalizar.isPending, () => guardarBorrador.mutateAsync(), undefined, () => setDraft({}), true);

  return (
    <Card>
      <CardHeader className="pb-3 border-b flex-row items-center justify-between gap-3 flex-wrap">
        <div>
          <CardTitle className="text-sm font-semibold uppercase tracking-wide text-primary">Liquidación Final</CardTitle>
          <p className="text-xs text-muted-foreground">
            Montos reales pagados a la DGA por producto, comparados contra el estimado. Da entrada formal a Almacén.
          </p>
        </div>
        <div className="flex items-center gap-2">
          {finalizado && <Badge variant="outline" className="text-emerald-600 border-emerald-600/40">Finalizada</Badge>}
          <LiquidacionFinalPdfButton
            exp={exp}
            list={list}
            calcFila={calcFila}
            gastosAdicionales={gastosAdicionales}
            gastosAdicionalesUsdDirecto={gastosAdicionalesUsdDirecto}
            servicioUsd={servicioLiqUsd}
            tasaCambio={tasaCambio}
            costosProducto={filasAdic}
          />
          {finalizado && isAdmin && !reabierto && (
            <Button variant="outline" size="sm" onClick={() => setReabierto(true)}>Reabrir liquidación</Button>
          )}
          {editable && (
            <Button size="sm" disabled={!completo || finalizar.isPending} onClick={() => finalizar.mutate()}>
              <FileCheck className="h-4 w-4 mr-1" />
              Finalizar Liquidación y Enviar a Almacén
            </Button>
          )}
        </div>
      </CardHeader>
      <CardContent className="pt-4 overflow-x-auto">
        {list.length === 0 ? (
          <p className="text-sm text-muted-foreground">El expediente no tiene ítems de mercancía.</p>
        ) : (
          <>
          <div className={`mb-3 rounded-md border px-3 py-2 flex items-center justify-between gap-3 flex-wrap ${faltaTasa ? "border-destructive/50 bg-destructive/10" : "bg-muted/40"}`}>
            <div>
              <div className="text-xs font-medium">Gastos adicionales prorrateados (Costos del Producto)</div>
              {faltaTasa && (
                <div className="text-[11px] font-medium text-destructive mt-1">
                  Falta la tasa de cambio del Expediente — estos gastos no se están sumando al Costo Unit. Real.
                </div>
              )}
            </div>
            <div className="text-sm font-semibold tabular-nums">
              DOP {nf(gastosAdicionales)}{" "}
              <span className="text-muted-foreground font-normal">
                ({faltaTasa ? "sin tasa" : `USD ${nf(gastosAdicionalesUSD)}`}
                {servicioLiqUsd > 0 ? ` · incl. Servicio Aduanero USD ${nf(servicioLiqUsd)}` : ""})
              </span>
            </div>
          </div>
          <div className="mb-3 flex items-center gap-2 flex-wrap">
            <Label className="text-xs">Almacén de destino *</Label>
            <Select value={almacenId} onValueChange={setAlmacenId} disabled={!editable}>
              <SelectTrigger className="h-8 w-64 text-xs"><SelectValue placeholder="Seleccionar almacén…" /></SelectTrigger>
              <SelectContent>
                {(almacenes ?? []).map((a: any) => (
                  <SelectItem key={a.id} value={a.id}>{a.nombre}{a.ubicacion ? ` — ${a.ubicacion}` : ""}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            {!almacenId && <span className="text-[11px] text-muted-foreground">Requerido para finalizar la liquidación.</span>}
          </div>
          <div className="space-y-3 text-xs">
              {list.length > 1 && <div className="flex items-center gap-3 flex-wrap border-b pb-3">
                <Label htmlFor="ganancia-comun">% Ganancia sobre costo · todos los productos</Label>
                <ImporteLiquidacionInput id="ganancia-comun" aria-label="% ganancia sobre costo todos los productos" value={porcentajeSuperior} onValueChange={aplicarPctComun} disabled={!canEdit} />
              </div>}
              {list.map((it) => {
                const c = calcFila(it);
                const margenResumen = margenSobreVenta(c.costoUnit, c.cv);
                const pendiente = ["gravamen_real", "isc_real", "itbis_real"].some((campo) => {
                  const valor = draft[it.id]?.[campo] ?? it[campo];
                  return valor == null || valor === "";
                });
                const bloques = [
                  { label: "Gravamen", campo: "gravamen_real", est: c.est.gravamen, real: c.gr },
                  { label: "ISC", campo: "isc_real", est: c.est.selectivo, real: c.ir },
                  { label: "ITBIS", campo: "itbis_real", est: c.est.itbis, real: c.tr },
                ];
                return (
                  <Collapsible key={it.id} defaultOpen={false} className="rounded-md border" data-producto-liquidacion={it.item_no}>
                    <div className="overflow-x-auto">
                      <CollapsibleTrigger asChild>
                        <Button type="button" variant="ghost" aria-label={`Producto línea ${it.item_no}: ${it.detalle_producto ?? "—"}`} className="group h-auto min-h-12 w-full min-w-[850px] justify-start rounded-md px-3 py-2 text-xs font-normal">
                          <ChevronDown className="h-4 w-4 shrink-0 -rotate-90 transition-transform motion-reduce:transition-none group-data-[state=open]:rotate-0" />
                          <span className="min-w-0 flex-1 truncate text-left font-medium text-[13px]" title={it.detalle_producto ?? "—"}>{it.detalle_producto ?? "—"}</span>
                          {pendiente && <Badge variant="outline" className="shrink-0 border-warning text-warning">Pendiente</Badge>}
                          <span className="w-32 shrink-0 text-right tabular-nums"><span className="text-muted-foreground">Cant.: </span>{nf(c.cant)} <span title={it.unidad_medida ?? ""}>{it.unidad_medida ?? ""}</span></span>
                          <span className="w-40 shrink-0 text-right tabular-nums"><span className="text-muted-foreground">Costo Unit. US$: </span>{nf(c.costoUnit, 4)}</span>
                          <span className="w-40 shrink-0 text-right tabular-nums"><span className="text-muted-foreground">Venta US$: </span>{nf(c.cv, 4)}</span>
                          <span className="w-28 shrink-0 text-right tabular-nums"><span className="text-muted-foreground">Margen: </span>{margenResumen == null ? "—" : `${nf(margenResumen)}%`}</span>
                        </Button>
                      </CollapsibleTrigger>
                    </div>
                    <CollapsibleContent className="border-t p-3">
                    <div className="mb-2 text-muted-foreground">{it.codigo_arancelario ?? "—"}</div>
                    <div className="overflow-x-auto">
                    <div className="grid min-w-[540px] grid-cols-3 gap-3">
                      {bloques.map((b) => (
                        <div key={b.campo} className="space-y-1.5">
                          <div className="font-medium">{b.label} (RD$)</div>
                          <div className="flex items-center gap-2">
                            <span className="text-muted-foreground">Real</span>
                            {editable && tasaValida ? (
                              <ImporteLiquidacionInput aria-label={`${b.label === "Gravamen" ? "Grav." : b.label} Real línea ${it.item_no}`} value={valRd(it, b.campo)}
                                onValueChange={(v) => setValRd(it.id, b.campo, v)} />
                            ) : <span className="tabular-nums">{nf(rd(b.real))}</span>}
                          </div>
                          <div className="flex flex-wrap justify-between gap-1 tabular-nums">
                            <span><span className="text-muted-foreground">Est. </span>{nf(rd(Number(b.est.toFixed(2))))}</span>
                            <span><span className="text-muted-foreground">Dif. </span><Diff real={rd(b.real)} est={rd(Number(b.est.toFixed(2))) ?? 0} /></span>
                          </div>
                        </div>
                      ))}
                    </div>
                    </div>
                    {(() => {
                      const puedeVenta = editable || (finalizado && canEdit);
                      const modo = modoVenta(it);
                      const margen = margenSobreVenta(c.costoUnit, c.cv);
                      // Conserva el autoguardado histórico tras finalizar y limpia ese borrador al confirmar.
                      const guardarSiFinalizado = () => {
                        if (editable || !finalizado) return;
                        const actualCv = it.costo_venta_unitario == null ? null : Number(it.costo_venta_unitario);
                        const actualPct = it.pct_ganancia_venta == null ? null : Number(it.pct_ganancia_venta);
                        if (c.cv !== actualCv || c.pct !== actualPct) guardarVenta.mutate({ itemId: it.id, valor: c.cv, pct: c.pct });
                      };
                      return (
                        <div className="mt-3 pt-2 border-t grid grid-cols-2 md:grid-cols-4 gap-3">
                          <div>
                            <div className="text-muted-foreground">Costo Unit. Real (US$)</div>
                            <div className="font-medium tabular-nums h-8 flex items-center">{nf(c.costoUnit, 4)}</div>
                          </div>
                          <div>
                            <div className="text-muted-foreground">Precio de venta</div>
                            {puedeVenta ? (
                              <Select value={modo} onValueChange={(v) => setVals(it.id, v === "pct" ? { modo_venta: v, cv_auto: "1" } : { modo_venta: v, cv_auto: "" })}>
                                <SelectTrigger className="h-8 w-48 text-xs" aria-label={`Modo de precio línea ${it.item_no}`}><SelectValue /></SelectTrigger>
                                <SelectContent>
                                  <SelectItem value="directo">Precio directo</SelectItem>
                                  <SelectItem value="pct">% de ganancia sobre costo</SelectItem>
                                </SelectContent>
                              </Select>
                            ) : <div className="h-8 flex items-center">{modo === "pct" ? "% de ganancia sobre costo" : "Precio directo"}</div>}
                          </div>
                          {modo === "pct" && (
                            <div>
                              <div className="text-muted-foreground" title="Markup: Costo de Venta = Costo Unit. Real × (1 + % ÷ 100). No es el % Margen, que se calcula sobre el precio de venta.">
                                % Ganancia sobre costo (markup)
                              </div>
                              {puedeVenta ? (
                                <ImporteLiquidacionInput aria-label={`% ganancia sobre costo línea ${it.item_no}`} value={c.pct == null ? "" : String(c.pct)}
                                  onValueChange={(v) => setVals(it.id, { pct_ganancia_venta: v, cv_auto: "1" })}
                                  onBlur={guardarSiFinalizado} />
                              ) : <div className="tabular-nums h-8 flex items-center">{c.pct == null ? "—" : `${nf(c.pct)}%`}</div>}
                            </div>
                          )}
                          <div>
                            <div className="text-muted-foreground">Costo de Venta (US$)</div>
                            {puedeVenta ? (
                              <ImporteLiquidacionInput aria-label={`Costo de Venta línea ${it.item_no}`} value={c.cv == null ? "" : String(c.cv)} decimalScale={4}
                                onValueChange={(v) => setVals(it.id, { costo_venta_unitario: v, cv_auto: "", modo_venta: "directo" })}
                                onBlur={guardarSiFinalizado} />
                            ) : <div className="tabular-nums h-8 flex items-center">{nf(c.cv, 4)}</div>}
                            <div className="text-[11px] text-muted-foreground mt-0.5">
                              % Margen sobre venta: {margen == null ? "—" : `${nf(margen)}%`}
                            </div>
                          </div>
                        </div>
                      );
                    })()}
                    </CollapsibleContent>
                  </Collapsible>
                );
              })}
          </div>
          </>
        )}
        {editable && !completo && list.length > 0 && (
          <p className="mt-3 text-xs text-muted-foreground">
            Completa Gravamen Real, ISC Real, ITBIS Real en todos los productos y selecciona un almacén para poder finalizar.
          </p>
        )}
        <details className="mt-3 rounded-md border px-3 py-2 group">
          <summary className="cursor-pointer select-none text-xs font-medium">ℹ️ Cómo se calcula esto</summary>
        <div className="mt-3 space-y-3 text-[11px] text-muted-foreground">
          <div>
            <p className="font-bold">Gastos adicionales prorrateados (Costos del Producto)</p>
            <p>Suma de los montos reales de «Costo de mercancía» (Gestión Aduanal, Tasa Servicio Aduanero, Almacenaje, Demora de contenedor, Uso de Chasis, Flete Terrestre, Cargos Locales, Cargos THC, Gastos en Puerto, Comisiones Bancarias, Transporte local, Otros), más el Servicio Aduanero y el Formulario DUA (RD$258.26) automáticos. Se convierte a US$ con la tasa del expediente y se prorratea por línea según su participación en el FOB total.</p>
          </div>
          <div>
            <p className="font-bold">Flete internacional y Seguro aquí son costos ADICIONALES</p>
            <p>No corrigen ni reemplazan el Flete Total/Seguro Total ya capturados a nivel del Expediente — cargarlos aquí para ese fin los sumaría dos veces. Aranceles e ITBIS nunca se cargan en "Costo de mercancía": se capturan por producto arriba (Gravamen Real / ITBIS Real).</p>
          </div>
          <div>
            <p className="font-bold">Costo Unitario Real</p>
            <p>Incluye FOB + prorrateo de flete, seguro y otros + Gravamen e ISC reales + prorrateo de gastos adicionales (todo en US$). El ITBIS no se incluye, por ser crédito fiscal recuperable.</p>
          </div>
        </div>
        </details>
        {list.length > 0 && (
          <ResultadosLiquidacionView
            r={calcularResultadosLiquidacion({
              exp, list, calcFila, gastosAdicionales, gastosAdicionalesUsdDirecto, servicioUsd: servicioLiqUsd, tasaCambio, costosProducto: filasAdic,
            })}
            tasaCambio={tasaCambio}
          />
        )}
      </CardContent>
    </Card>
  );
}

/** Vista en pantalla de los resultados; usa exactamente el mismo cálculo que el PDF. */
function ResultadosLiquidacionView({ r, tasaCambio }: { r: ReturnType<typeof calcularResultadosLiquidacion>; tasaCambio: number }) {
  const nf = (n: number | null | undefined, decimales = 2) =>
    n == null ? "—" : n.toLocaleString("en-US", { minimumFractionDigits: decimales, maximumFractionDigits: decimales });
  const rd = (usd: number | null | undefined) => (usd == null || !tasaCambio || tasaCambio <= 0 ? "—" : nf(usd * tasaCambio));
  const t = r.totales;
  const th = "py-1.5 px-2 text-right font-medium";
  const td = "py-1.5 px-2 text-right tabular-nums";
  return (
    <div className="mt-6 border-t pt-4 space-y-4">
      <div>
        <h3 className="text-sm font-semibold uppercase tracking-wide text-primary">Resultados de la Liquidación</h3>
        <p className="text-[11px] text-muted-foreground">Mismos datos del PDF, actualizados al momento.</p>
      </div>
      <TablaInterior nombre="Resultados de la Liquidación">
        <table className="w-full text-xs">
          <thead>
            <tr className="border-b text-muted-foreground">
              <th data-tabla-id className="py-1.5 pr-2 text-left font-medium">Producto</th>
              <th className={th}>Cantidad</th>
              <th className={th}>CIF Unit. (RD$)</th>
              <th className={th}>Gravamen Real (RD$)</th>
              <th className={th}>ISC Real (RD$)</th>
              <th className={th}>ITBIS Real (RD$)</th>
              <th className={`${th} bg-accent text-accent-foreground`}>Costo Unit. Real (US$)</th>
              {r.hayVenta && <><th className={th}>Costo de Venta</th><th className={th}>Margen Unit.</th><th className={th}>% Margen</th></>}
            </tr>
          </thead>
          <tbody>
            {r.productos.map((p, i) => (
              <tr key={i} className="border-b last:border-0">
                <td data-tabla-id className="py-1.5 pr-2 max-w-[220px] truncate">{p.descripcion}</td>
                <td className={td}>{nf(p.c.cant)}</td>
                <td className={td}>{rd(p.cifUnit)}</td>
                <td className={td}>{rd(p.c.gr)}</td>
                <td className={td}>{rd(p.c.ir)}</td>
                <td className={td}>{rd(p.c.tr)}</td>
                <td className={`${td} font-semibold bg-accent/50`}>{nf(p.c.costoUnit, 4)}</td>
                {r.hayVenta && <>
                  <td className={td}>{nf(p.c.cv, 4)}</td>
                  <td className={td}>{nf(p.margenUnit)}</td>
                  <td className={td}>{p.pct == null ? "—" : `${p.pct.toFixed(1)}%`}</td>
                </>}
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr className="border-t font-semibold">
              <td data-tabla-id className="py-1.5 pr-2">TOTALES</td>
              <td className={td}>{nf(t.cant)}</td>
              <td className={td}></td>
              <td className={td}>{rd(t.gReal)}</td>
              <td className={td}>{rd(t.iReal)}</td>
              <td className={td}>{rd(t.tReal)}</td>
              <td className={td}></td>
              {r.hayVenta && <><td className={td}></td><td className={td}>{nf(r.margenTotal)}</td><td className={td}>{r.margenPct.toFixed(1)}%</td></>}
            </tr>
          </tfoot>
        </table>
      </TablaInterior>
      <div className="grid gap-4 md:grid-cols-3">
        <div className="rounded-md border p-3">
          <div className="text-xs font-semibold mb-2">Componentes de la Inversión (US$)</div>
          {([
            ["FOB Total", r.componentes.fobTotal],
            ["Seguro Total", r.componentes.seguro],
            ["Flete Total", r.componentes.flete],
            ["Otros Total", r.componentes.otros],
            ["Gravamen Real Total", r.componentes.gravamenReal],
            ["Servicio Aduanero", r.componentes.servicioUsd],
            ["Formulario DUA (RD$258.26 fijo)", tasaCambio > 0 ? FORMULARIO_DUA_RD / tasaCambio : null],
            ["ISC Real Total", r.componentes.iscReal],
            ["Costo de Mercancía (sin Servicio Aduanero)", r.componentes.costoMercanciaUsd],
          ] as [string, number | null][]).map(([k, v]) => (
            <div key={k} className="flex justify-between text-xs py-0.5"><span className="text-muted-foreground">{k}</span><span className="tabular-nums">{v == null ? "s/t" : nf(v)}</span></div>
          ))}
          <div className="flex justify-between text-xs pt-1 mt-1 border-t font-semibold"><span>INVERSIÓN TOTAL</span><span className="tabular-nums">{nf(r.componentes.inversionTotal)}</span></div>
        </div>
        <div className="rounded-md border p-3">
          <div className="text-xs font-semibold mb-2 grid grid-cols-[1fr_auto_auto] gap-3"><span>Costo de Mercancía</span><span className="text-right w-20">DOP</span><span className="text-right w-20">USD</span></div>
          {r.costosMercancia.length === 0 ? (
            <div className="text-xs text-muted-foreground">Sin costos registrados</div>
          ) : r.costosMercancia.map((c, i) => (
            <div key={i} className={`grid grid-cols-[1fr_auto_auto] gap-3 text-xs py-0.5 ${c.reemplazada ? "text-muted-foreground line-through" : ""}`}>
              <span className="min-w-0 break-words">{c.concepto}{c.reemplazada ? " (reemplazada)" : ""}</span>
              <span className="text-right w-20 tabular-nums">{c.dop == null ? "s/t" : nf(c.dop)}</span>
              <span className="text-right w-20 tabular-nums">{c.usd == null ? "s/t" : nf(c.usd)}</span>
            </div>
          ))}
          <div className="grid grid-cols-[1fr_auto_auto] gap-3 text-xs pt-1 mt-1 border-t font-semibold">
            <span>TOTAL</span>
            <span className="text-right w-20 tabular-nums">{nf(r.costosTotal.dop)}</span>
            <span className="text-right w-20 tabular-nums">{r.costosTotal.usd == null ? "s/t" : nf(r.costosTotal.usd)}</span>
          </div>
        </div>
        <div className="rounded-md border p-3">
          <div className="text-xs font-semibold mb-2">Resumen final (US$)</div>
          <div className="flex justify-between text-xs py-0.5"><span className="text-muted-foreground">Inversión total</span><span className="tabular-nums font-semibold">{nf(t.inv)}</span></div>
          {r.hayVenta ? (
            <>
              <div className="flex justify-between text-xs py-0.5"><span className="text-muted-foreground">Valor de venta esperado</span><span className="tabular-nums">{nf(t.venta)}</span></div>
              <div className="flex justify-between text-xs py-0.5"><span className="text-muted-foreground">Margen esperado total</span><span className="tabular-nums">{nf(r.margenTotal)} ({r.margenPct.toFixed(1)}%)</span></div>
            </>
          ) : (
            <p className="text-xs italic text-muted-foreground mt-1">Precio de venta aún no asignado — este costo real es la base para fijarlo.</p>
          )}
        </div>
      </div>
    </div>
  );
}

function ForzarRegresoEstadoDialog({
  estadoActual,
  pendiente,
  onConfirm,
  sinTrigger = false,
  solicitud = 0,
}: {
  estadoActual: string;
  sinTrigger?: boolean;
  solicitud?: number;
  pendiente: boolean;
  onConfirm: (estado: string, motivo: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [destino, setDestino] = useState<string>("");
  const [motivo, setMotivo] = useState("");
  const anteriores = ESTADO_ORDEN.filter((e) => estadoIndex(e) < estadoIndex(estadoActual));
  useEffect(() => { if (solicitud > 0) setOpen(true); }, [solicitud]);

  return (
    <Dialog
      open={open}
      onOpenChange={(v) => {
        setOpen(v);
        if (!v) { setDestino(""); setMotivo(""); }
      }}
    >
      {!sinTrigger && <DialogTrigger asChild>
        <Button variant="ghost" size="icon" aria-label="Cambiar estado" title="Cambiar estado" className="h-8 w-8 shrink-0 text-foreground">
          <Pencil className="h-3.5 w-3.5" />
        </Button>
      </DialogTrigger>}
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Cambiar estado del expediente</DialogTitle>
        </DialogHeader>
        <div className="space-y-3">
          <p className="text-sm text-muted-foreground">
            Acción excepcional: regresa el expediente a un estado anterior sin validar requisitos.
            Quedará registrada en la auditoría con tu usuario.
          </p>
          <div className="grid gap-1.5">
            <Label>Estado actual</Label>
            <div className="text-sm font-medium">{ESTADO_LABEL[estadoActual] ?? estadoActual}</div>
          </div>
          <div className="grid gap-1.5">
            <Label>Regresar a</Label>
            <Select value={destino || undefined} onValueChange={setDestino}>
              <SelectTrigger><SelectValue placeholder="Selecciona el estado" /></SelectTrigger>
              <SelectContent>
                {anteriores.map((e) => <SelectItem key={e} value={e}>{ESTADO_LABEL[e]}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div className="grid gap-1.5">
            <Label>Motivo</Label>
            <Textarea rows={2} value={motivo} onChange={(e) => setMotivo(e.target.value)} placeholder="Ej.: se avanzó por error de captura" />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => setOpen(false)}>Cancelar</Button>
          <Button
            disabled={!destino || !motivo.trim() || pendiente}
            onClick={() => { onConfirm(destino, motivo.trim()); setOpen(false); }}
          >
            Confirmar regreso
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/** Campo del encabezado con etiqueta fija; valores largos se ven completos (envueltos o en una línea) al pasar el mouse o tocar. */
function CampoHeader({ etiqueta, valor, largo, className, codigo }: { etiqueta: string; valor: string | null | undefined; largo?: boolean; className?: string; codigo?: string | null }) {
  const texto = valor && String(valor).trim() ? String(valor) : "—";
  return (
    <div className={cn("grid min-w-0 grid-cols-[auto_minmax(0,1fr)] items-center gap-1.5 text-xs md:text-sm", largo ? "min-h-8 py-0.5" : "h-8", className)}>
      <span className="whitespace-nowrap text-muted-foreground">{etiqueta}:</span>
      <div className="flex min-w-0 items-center gap-1.5">
        <Popover>
          <PopoverTrigger asChild>
            <button type="button" className={cn("text-left font-medium", largo ? "expediente-header-valor-largo" : "min-w-0 truncate")} title={`${etiqueta}: ${texto}`}>
              {texto}
            </button>
          </PopoverTrigger>
          <PopoverContent className="w-auto max-w-[min(24rem,calc(100vw-2rem))] break-words p-2 text-xs" align="start">
            <span className="text-muted-foreground">{etiqueta}:</span> <span className="font-medium">{texto}</span>
          </PopoverContent>
        </Popover>
        <BadgeAeropuerto codigo={codigo} compacto />
      </div>
    </div>
  );
}

function DatoLinea({ etiqueta, etiquetaCorta, valor, completo, rotulo, extra }: { etiqueta: string; etiquetaCorta?: string; valor: string | null | undefined; completo?: string | null; rotulo: boolean; extra?: string }) {
  const texto = valor && String(valor).trim() ? String(valor) : "—";
  const largo = completo && String(completo).trim() ? String(completo) : texto;
  return (
    <span className="flex min-w-0 shrink items-center gap-1" title={`${etiqueta}: ${largo}${extra ? `\n${extra}` : ""}`}>
      {rotulo && <span className="shrink-0 text-[11px] text-muted-foreground">{etiquetaCorta ?? etiqueta}</span>}
      <span className="min-w-0 truncate font-medium">{texto}</span>
    </span>
  );
}
