import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { leerTarifasCliente } from "@/lib/transporte-tarifas-queries";
import { baseTransporteLegado, SERVICIOS_TARIFA, sumarCargosActivos, ventaDelViaje } from "@/lib/transporte-tarifa";
import { parteAsignada } from "@/lib/factura-ecf-asignacion";
import { facturacionTransporte, textoFacturacion, ETIQUETA_ESTADO_FACTURACION } from "@/lib/transporte-facturacion";
import { fmtRD } from "@/lib/facturas-ecf";

/** Solo lectura de venta y saldo: no altera ingreso histórico ni activa grupos/dashboard del tramo 2. */
export function TransporteTarifaResumen({ id }: { id: string }) {
  const { data, isError } = useQuery({ queryKey: ["transporte-tarifa-resumen", id], queryFn: async () => {
    const [t, tarifas, vinculos, cargos] = await Promise.all([
      supabase.from("transportes").select("id,cliente_id,origen,destino,fecha_salida,cantidad_viajes,precio_viaje,porcentaje_margen,observaciones,tipo_servicio_venta,factura_ecf_id").eq("id", id).single(),
      leerTarifasCliente(),
      supabase.from("transporte_facturas_ecf").select("factura_ecf_id").eq("transporte_id", id),
      supabase.from("transporte_cargos_adicionales").select("monto,retirado_en").eq("transporte_id", id),
    ]);
    for (const r of [t, vinculos, cargos]) if (r.error) throw r.error;
    if (!t.data) throw new Error("No se pudo leer el transporte");
    const ids = [...new Set([...(vinculos.data ?? []).map((v) => v.factura_ecf_id), t.data.factura_ecf_id].filter((v): v is string => !!v))];
    const f = ids.length ? await supabase.from("facturas_ecf").select("id,monto_total,total_itbis,vinculo_por_linea,facturas_ecf_lineas(id,transporte_id,valor,itbis,tipo_concepto,descripcion),facturas_ecf_asignaciones(linea_id,transporte_id,monto)").in("id", ids).is("eliminado_en", null).neq("estado", "anulada") : { data: [], error: null };
    if (f.error) throw f.error;
    const venta = ventaDelViaje(t.data, tarifas);
    const facturado = (f.data ?? []).reduce((s, x) => s + (parteAsignada(x, { transporteId: id }, false) ?? baseTransporteLegado(x.facturas_ecf_lineas ?? []) ?? Number(x.monto_total) - Number(x.total_itbis)), 0);
    const estado = facturacionTransporte({ totalBase: venta.total, cargos: sumarCargosActivos(cargos.data ?? []), facturado });
    const comprobante = Number(t.data.cantidad_viajes) * Number(t.data.precio_viaje);
    const costo = t.data.porcentaje_margen != null ? comprobante * (1 - t.data.porcentaje_margen / 100) : null;
    return { venta, estado, costo, comprobante };
  } });
  if (isError) return <p className="text-xs text-destructive">No se pudo leer la tarifa y el saldo. Recarga antes de revisar.</p>;
  if (!data) return <p className="text-xs text-muted-foreground">Leyendo tarifa y saldo…</p>;
  return <div className="rounded-md border bg-muted/30 p-2 text-xs space-y-1" data-transporte-tarifa>
    <p className="font-semibold">{ETIQUETA_ESTADO_FACTURACION[data.estado.estado]} · {textoFacturacion(data.estado, fmtRD)}</p>
    <p>{SERVICIOS_TARIFA.find((s) => s.value === data.venta.servicio)?.label} · {data.venta.tarifa ? `Tarifa vigente ${fmtRD(data.venta.precio ?? 0)} por viaje · desde ${data.venta.tarifa.desde.split("-").reverse().join("/")}` : <span className="text-warning-text font-medium">Sin tarifa ajustada · se usa el precio del comprobante</span>}</p>
    {data.venta.total != null && data.costo != null && <p>Venta al cliente: {fmtRD(data.venta.total)} · Ganancia con tarifa: {fmtRD(data.venta.total - data.costo)} · Comprobante y pago al transportista sin cambios.</p>}
  </div>;
}