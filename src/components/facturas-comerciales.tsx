// Facturas comerciales de un Expediente consolidado: datos propios de cada factura (N.º,
// «emitido por», Orden vinculada opcional), Suplidor «Varios (N)» y texto de pedidos para
// Observaciones. Solo lee y edita datos del documento; no toca Valores CIF ni Liquidación.
import { useQuery } from "@tanstack/react-query";
import { Wand2 } from "lucide-react";

import { ValorLectura } from "@/components/tarjeta-campos";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { supabase } from "@/integrations/supabase/client";
import { CAMPOS_IMPORTE, ETIQUETA_IMPORTE, importeDesdeTexto, normalizarIncoterm, type CampoImporte } from "@/lib/factura-cuadre";
import { avisoSinLeer, datosFacturaSinLeer, monedaFactura, ordenPorOrdenCompra } from "@/lib/factura-datos";
import { etiquetaSuplidor, facturasComerciales, textoPedidosSuplidores, TIPO_FACTURA_COMERCIAL, type FacturaComercial } from "@/lib/facturas-comerciales";

const SIN_ORDEN = "sin-orden";

/** Facturas comerciales guardadas del Expediente (se refresca con la lista de Documentos). */
export function useFacturasComerciales(expedienteId: string | null | undefined) {
  return useQuery({
    queryKey: ["documentos", expedienteId, "facturas-comerciales"],
    enabled: !!expedienteId,
    queryFn: async (): Promise<FacturaComercial[]> => {
      const { data, error } = await supabase
        .from("documentos")
        .select("id,tipo,storage_path,referencia,emitido_por,orden_id,created_at,fecha_emision,orden_compra,moneda,incoterm,valor_fob,valor_flete,valor_seguro,valor_total,lectura_operativa,ordenes(numero,pedido_cliente)")
        .eq("expediente_id", expedienteId!)
        .eq("tipo", TIPO_FACTURA_COMERCIAL)
        .order("created_at", { ascending: true });
      if (error) throw error;
      return facturasComerciales((data ?? []) as FacturaComercial[]);
    },
  });
}

/** Suplidor en lectura: «Varios (N)» con la lista al pasar el mouse cuando hay más de un suplidor. */
export function SuplidorLectura({ expedienteId, suplidor }: { expedienteId: string | null | undefined; suplidor: string | null | undefined }) {
  const { data } = useFacturasComerciales(expedienteId);
  const etiqueta = etiquetaSuplidor(suplidor, data ?? []);
  if (!etiqueta.varios.length) return <ValorLectura>{suplidor || "—"}</ValorLectura>;
  return (
    <TooltipProvider>
      <Tooltip>
        <TooltipTrigger asChild>
          <span tabIndex={0} data-suplidor-varios className="rounded-sm outline-hidden focus-visible:ring-2 focus-visible:ring-ring">
            <ValorLectura>{etiqueta.texto}</ValorLectura>
          </span>
        </TooltipTrigger>
        <TooltipContent className="max-w-xs">
          <p className="mb-1 font-medium">Suplidores de las facturas comerciales</p>
          <ul className="list-disc pl-4">{etiqueta.varios.map((s) => <li key={s}>{s}</li>)}</ul>
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}

/** Órdenes del cliente del Expediente (selector de Orden vinculada y sugerencia por orden de compra). */
export function useOrdenesClienteExpediente(expedienteId: string | null | undefined) {
  return useQuery({
    queryKey: ["ordenes-cliente-expediente", expedienteId],
    enabled: !!expedienteId,
    queryFn: async () => {
      const { data: exp, error } = await supabase.from("expedientes").select("cliente_id").eq("id", expedienteId!).maybeSingle();
      if (error) throw error;
      if (!exp?.cliente_id) return [];
      const { data, error: e2 } = await supabase.from("ordenes").select("id,numero,cot_suplidor,pedido_cliente")
        .eq("cliente_id", exp.cliente_id).is("eliminado_en", null).order("created_at", { ascending: false }).limit(300);
      if (e2) throw e2;
      return data ?? [];
    },
  });
}

export type DatosFacturaFormulario = { referencia: string; emitido_por: string; orden_id: string | null; fecha_emision: string; orden_compra: string; moneda: string; incoterm: string } & Record<CampoImporte, string>;
export const FACTURA_FORMULARIO_VACIA: DatosFacturaFormulario = { referencia: "", emitido_por: "", orden_id: null, fecha_emision: "", orden_compra: "", moneda: "", incoterm: "", valor_fob: "", valor_flete: "", valor_seguro: "", valor_total: "" };

const importeTexto = (v: unknown) => (v === null || v === undefined || v === "" ? "" : Number(v).toFixed(2));
/** Datos propios de una factura guardada, listos para editar. */
export function formularioFacturaDesdeDocumento(d: Record<string, any>): DatosFacturaFormulario {
  return {
    referencia: d["referencia"] ?? "", emitido_por: d["emitido_por"] ?? "", orden_id: d["orden_id"] ?? null,
    fecha_emision: d["fecha_emision"] ?? "", orden_compra: d["orden_compra"] ?? "", moneda: d["moneda"] ?? "", incoterm: d["incoterm"] ?? "",
    valor_fob: importeTexto(d["valor_fob"]), valor_flete: importeTexto(d["valor_flete"]), valor_seguro: importeTexto(d["valor_seguro"]), valor_total: importeTexto(d["valor_total"]),
  };
}
/** Columnas a guardar; un importe vacío o ilegible queda vacío (nunca cero inventado). */
export function camposFacturaParaGuardar(f: DatosFacturaFormulario) {
  return {
    referencia: f.referencia.trim() || null, emitido_por: f.emitido_por.trim() || null, orden_id: f.orden_id,
    fecha_emision: f.fecha_emision || null, orden_compra: f.orden_compra.trim() || null,
    moneda: monedaFactura(f.moneda) ?? (f.moneda.trim().toUpperCase().slice(0, 10) || null),
    incoterm: normalizarIncoterm(f.incoterm) ?? (f.incoterm.trim().toUpperCase().slice(0, 10) || null),
    valor_fob: importeDesdeTexto(f.valor_fob), valor_flete: importeDesdeTexto(f.valor_flete),
    valor_seguro: importeDesdeTexto(f.valor_seguro), valor_total: importeDesdeTexto(f.valor_total),
  };
}

/** Campos propios de una factura comercial en la ventana de Documentos. */
export function CamposFacturaComercial({ expedienteId, valor, onChange, conArchivo = false }: {
  expedienteId: string; valor: DatosFacturaFormulario; onChange: (v: DatosFacturaFormulario) => void;
  /** Factura ya guardada con archivo: avisa los importes que la lectura no encontró. */
  conArchivo?: boolean;
}) {
  const sinLeer = conArchivo ? datosFacturaSinLeer(valor) : [];
  const { data: ordenes } = useOrdenesClienteExpediente(expedienteId);
  const sugerida = valor.orden_id ? null : ordenPorOrdenCompra(valor.orden_compra, ordenes);
  return (
    <div className="grid gap-3 rounded-md border p-3" data-factura-comercial-campos>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="grid min-w-0 gap-1.5">
          <Label htmlFor="factura-referencia">N.º de factura</Label>
          <Input id="factura-referencia" value={valor.referencia} maxLength={120} onChange={(e) => onChange({ ...valor, referencia: e.target.value })} />
        </div>
        <div className="grid min-w-0 gap-1.5">
          <Label htmlFor="factura-emitido-por">Emitido por (suplidor)</Label>
          <Input id="factura-emitido-por" value={valor.emitido_por} maxLength={200} onChange={(e) => onChange({ ...valor, emitido_por: e.target.value })} />
        </div>
      </div>
      <div className="grid min-w-0 gap-1.5">
        <Label htmlFor="factura-orden">Orden vinculada (opcional)</Label>
        <Select value={valor.orden_id ?? SIN_ORDEN} onValueChange={(v) => onChange({ ...valor, orden_id: v === SIN_ORDEN ? null : v })}>
          <SelectTrigger id="factura-orden" className="min-w-0"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value={SIN_ORDEN}>Sin Orden</SelectItem>
            {(ordenes ?? []).map((o) => <SelectItem key={o.id} value={o.id}>{o.numero}{o.cot_suplidor ? ` · ${o.cot_suplidor}` : ""}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>
      {sugerida && (
        <p role="status" className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px]" data-factura-orden-sugerida>
          <span>La orden de compra {valor.orden_compra} coincide con la Orden {sugerida.numero}.</span>
          <Button type="button" variant="outline" size="sm" className="h-6 px-1.5 text-[11px]" onClick={() => onChange({ ...valor, orden_id: sugerida.id })}>Vincular</Button>
          <span className="text-muted-foreground">Queda vinculada al guardar.</span>
        </p>
      )}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3" data-factura-datos>
        <div className="grid min-w-0 gap-1.5">
          <Label htmlFor="factura-fecha-emision">Fecha de emisión</Label>
          <Input id="factura-fecha-emision" type="date" value={valor.fecha_emision} onChange={(e) => onChange({ ...valor, fecha_emision: e.target.value })} />
        </div>
        <div className="grid min-w-0 gap-1.5">
          <Label htmlFor="factura-orden-compra" className="truncate" title="Orden de compra del cliente">Orden de compra</Label>
          <Input id="factura-orden-compra" value={valor.orden_compra} maxLength={80} onChange={(e) => onChange({ ...valor, orden_compra: e.target.value })} />
        </div>
        <div className="grid min-w-0 gap-1.5">
          <Label htmlFor="factura-moneda">Moneda</Label>
          <Input id="factura-moneda" value={valor.moneda} maxLength={10} placeholder="USD" className="uppercase" onChange={(e) => onChange({ ...valor, moneda: e.target.value })} />
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3" data-factura-importes>
        <div className="grid min-w-0 gap-1.5">
          <Label htmlFor="factura-incoterm">Incoterm</Label>
          <Input id="factura-incoterm" value={valor.incoterm} maxLength={10} placeholder="CFR" className="uppercase" onChange={(e) => onChange({ ...valor, incoterm: e.target.value })} />
        </div>
        {CAMPOS_IMPORTE.map((c) => (
          <div key={c} className="grid min-w-0 gap-1.5">
            <Label htmlFor={`factura-${c}`} className="text-right whitespace-nowrap">{ETIQUETA_IMPORTE[c]} (US$)</Label>
            <Input id={`factura-${c}`} inputMode="decimal" value={valor[c]} placeholder="0.00" className="text-right tabular-nums"
              aria-invalid={valor[c].trim() !== "" && importeDesdeTexto(valor[c]) == null}
              onChange={(e) => onChange({ ...valor, [c]: e.target.value })} />
          </div>
        ))}
      </div>
      {sinLeer.length > 0 && (
        <p role="status" className="text-[11px] text-[var(--warning-text)]" data-factura-sin-leer>
          {avisoSinLeer(sinLeer)}. Escríbelo a mano.
        </p>
      )}
      <p className="text-[11px] text-muted-foreground">Los importes se llenan solos al leer la factura y son solo para el panel «Cuadre»: no cambian Valores CIF.</p>
      <p className="text-[11px] text-muted-foreground">Cada factura con número sale como un documento propio en el XML de la DGA.</p>
    </div>
  );
}

const fechaCorta = (iso: string) => { const [y, m, d] = iso.split("-"); return y && m && d ? `${d}/${m}/${y}` : iso; };

/** Línea bajo cada factura del Checklist con sus datos propios, lo que no se pudo leer y la Orden sugerida. */
export function DetalleFacturaComercial({ expedienteId, doc, ordenNumero, onVincularOrden }: {
  expedienteId: string;
  doc: Record<string, any>;
  ordenNumero?: string | null | undefined;
  /** Abre «Editar datos» con la Orden sugerida ya elegida; se vincula solo al guardar. */
  onVincularOrden?: (ordenId: string) => void;
}) {
  const { data: ordenes } = useOrdenesClienteExpediente(expedienteId);
  const sinLeer = doc["storage_path"] ? datosFacturaSinLeer(doc) : [];
  const sugerida = doc["orden_id"] ? null : ordenPorOrdenCompra(doc["orden_compra"], ordenes);
  const partes = [
    doc["incoterm"] && doc["valor_total"] != null ? `${doc["incoterm"]} ${doc["moneda"] === "EUR" ? "EUR" : doc["moneda"] === "DOP" ? "RD$" : "US$"} ${Number(doc["valor_total"]).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` : "",
    doc["referencia"] ? `N.º ${doc["referencia"]}` : "",
    doc["emitido_por"] ? `Emitido por ${doc["emitido_por"]}` : "",
    doc["fecha_emision"] ? `Emitida ${fechaCorta(String(doc["fecha_emision"]))}` : "",
    doc["orden_compra"] ? `Orden de compra ${doc["orden_compra"]}` : "",
    ordenNumero ? `Orden ${ordenNumero}` : "",
  ].filter(Boolean);
  if (!partes.length && !sinLeer.length) return <span className="text-[11px] text-muted-foreground">Sin N.º de factura ni suplidor: usa «Editar datos» para que salga como documento propio en el XML.</span>;
  return (
    <span className="grid gap-0.5 text-[11px] text-muted-foreground whitespace-normal" data-factura-detalle>
      {partes.length > 0 && <span className="[overflow-wrap:anywhere]">{partes.join(" · ")}</span>}
      {sinLeer.length > 0 && <span className="text-[var(--warning-text)]" data-factura-sin-leer>{avisoSinLeer(sinLeer)}. Usa «Leer ahora» o complétalo en «Editar datos».</span>}
      {sugerida && (
        <span className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-foreground" data-factura-orden-sugerida>
          La orden de compra {doc["orden_compra"]} coincide con la Orden {sugerida.numero}.
          {onVincularOrden && <Button type="button" variant="outline" size="sm" className="h-5 px-1.5 text-[11px]" onClick={() => onVincularOrden(sugerida.id)}>Vincular…</Button>}
        </span>
      )}
    </span>
  );
}

/** Observaciones: «PED. a-b-c, SUPLIDOR 1, SUPLIDOR 2», generado desde las facturas y editable. */
export function PedidosSuplidoresObservaciones({ expedienteId, valor, onChange, disabled }: {
  expedienteId: string | null | undefined; valor: string; onChange: (v: string) => void; disabled: boolean;
}) {
  const { data } = useFacturasComerciales(expedienteId);
  const facturas = data ?? [];
  const sugerido = textoPedidosSuplidores(facturas);
  if (facturas.length < 2 && !valor) return null;
  return (
    <div className="grid gap-1" data-pedidos-suplidores>
      <Label htmlFor="observaciones-pedidos-suplidores" className="text-[11px] text-muted-foreground">Pedidos y suplidores (embarque consolidado)</Label>
      <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-2">
        <Input id="observaciones-pedidos-suplidores" value={valor} placeholder="PED. a-b-c, SUPLIDOR 1, SUPLIDOR 2" onChange={(e) => onChange(e.target.value)} disabled={disabled} />
        <Button type="button" variant="outline" size="sm" className="h-9" disabled={disabled || !sugerido} onClick={() => onChange(sugerido)}>
          <Wand2 className="mr-1 h-4 w-4" />Generar
        </Button>
      </div>
      <p className="text-[11px] text-muted-foreground">Si lo llenas, reemplaza a «EMB.» y «FACTURA» en el texto generado; vacío, queda el texto habitual.</p>
    </div>
  );
}
