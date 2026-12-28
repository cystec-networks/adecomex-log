/**
 * Tasa de Servicio Aduanero + Formulario DUA.
 * Lógica compartida entre la Calculadora Rápida, el Expediente
 * (Pre-Liquidación, Liquidación Final y Detalle de Mercancía) y los PDFs.
 *
 * Desde la versión de "múltiples tipos de despacho", el Servicio Aduanero
 * se compone de una LISTA de líneas {tipo_despacho, cantidad}, donde
 * `tipo_despacho` es el código de unidad del catálogo (contenedor20,
 * contenedor4045, kg, tm, vehiculo).
 */
import { cn } from "@/lib/utils";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";

/** Cargo fijo del Formulario DUA en pesos dominicanos (monto oficial SIGA). */
export { FORMULARIO_DUA_RD } from "./costo-mercancia";
import { FORMULARIO_DUA_RD } from "./costo-mercancia";

import { calcularLineaServicio, totalServicioUsd, type TarifaServicio, type FilaServicio } from "./servicio-aduanero-calculo";
export { calcServicioAduaneroUsd, subtotalFila, totalServicioUsd, type TarifaServicio, type FilaServicio } from "./servicio-aduanero-calculo";

export const ETIQUETA_CANTIDAD: Record<string, string> = {
  kg: "Peso total (kg)",
  contenedor20: "N° de contenedores de 20'",
  contenedor4045: "N° de contenedores de 40-45'",
  vehiculo: "N° de vehículos",
  tm: "Toneladas métricas",
};

const nfUsd = (n: number) =>
  Number(n || 0).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export function useTarifasServicioAduanero() {
  return useQuery({
    queryKey: ["catalogo-tasa-servicio-aduanero"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("catalogo_tasa_servicio_aduanero")
        .select("id, tipo_despacho, unidad, tarifa_usd")
        .eq("activo", true)
        .order("tipo_despacho");
      if (error) throw error;
      return (data ?? []) as TarifaServicio[];
    },
  });
}

/** El Formulario DUA es un monto fijo en RD$; sólo se divide por la tasa para mostrarlo en US$. */
export function formularioDuaEnUsd(tasaCambio: number | null | undefined): number {
  const t = Number(tasaCambio) || 0;
  return t > 0 ? FORMULARIO_DUA_RD / t : 0;
}

/** Lee las líneas de Servicio Aduanero guardadas de un Expediente. */
export function useFilasServicioAduanero(expedienteId: string | null | undefined, enabled = true) {
  return useQuery({
    queryKey: ["expediente-servicio-aduanero", expedienteId],
    enabled: !!expedienteId && enabled,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("expediente_servicio_aduanero")
        .select("tipo_despacho, cantidad")
        .eq("expediente_id", expedienteId!)
        .order("created_at");
      if (error) throw error;
      return (data ?? []).map((r: any) => ({
        tipo_despacho: r.tipo_despacho as string,
        cantidad: Number(r.cantidad),
      })) as FilaServicio[];
    },
  });
}

/**
 * Reemplaza las líneas guardadas de un Expediente por las indicadas, en UNA sola
 * transacción de BD: si la inserción falla, el borrado se revierte y las líneas
 * anteriores se conservan.
 */
export async function guardarFilasServicioAduanero(expedienteId: string, filas: FilaServicio[]) {
  const validas = (filas ?? [])
    .map((f) => ({ tipo_despacho: String(f.tipo_despacho ?? "").trim(), cantidad: Number(f.cantidad) }))
    .filter((f) => f.tipo_despacho && Number.isFinite(f.cantidad) && f.cantidad > 0);
  const { error } = await supabase.rpc("reemplazar_servicio_aduanero", {
    _expediente_id: expedienteId,
    _filas: validas,
  });
  if (error) {
    console.error("Servicio Aduanero — error de BD:", error);
    throw new Error(
      `No se guardaron las líneas de Servicio Aduanero (las anteriores se conservaron): ${error.message}${error.code ? ` [${error.code}]` : ""}`,
    );
  }
}

/** Totales de Servicio Aduanero + Formulario DUA a partir de una lista de líneas. */
export function useServicioAduaneroTotales(
  filas: FilaServicio[] | null | undefined,
  tasaCambio: number | null | undefined,
) {
  const { data: tarifas = [] } = useTarifasServicioAduanero();
  const servicioUsd = totalServicioUsd(filas, tarifas);
  const tasa = Number(tasaCambio) || 0;
  return {
    tarifas,
    servicioUsd,
    servicioRd: tasa > 0 ? servicioUsd * tasa : null,
    formularioDuaRd: FORMULARIO_DUA_RD,
    formularioDuaUsd: formularioDuaEnUsd(tasa),
  };
}

/** Lista editable de tipos de despacho con subtotal por línea y total general. */
export function ServicioAduaneroFields({
  filas,
  onChange,
  disabled,
  extraAction,
  tarjeta = false,
}: {
  filas: FilaServicio[];
  onChange: (filas: FilaServicio[]) => void;
  disabled?: boolean;
  /** Acción opcional junto al botón "Agregar tipo" (ej. autocompletar). */
  extraAction?: React.ReactNode;
  tarjeta?: boolean;
}) {
  const { data: tarifas = [] } = useTarifasServicioAduanero();
  const rows = filas ?? [];
  const total = totalServicioUsd(rows, tarifas);
  const Contenedor = tarjeta ? Card : "div";
  const Encabezado = tarjeta ? CardHeader : "div";
  const Titulo = tarjeta ? CardTitle : Label;
  const Contenido = tarjeta ? CardContent : "div";

  const setFila = (i: number, patch: Partial<FilaServicio>) =>
    onChange(rows.map((r, idx) => (idx === i ? { ...r, ...patch } : r)));

  return (
    <Contenedor className={cn("servicio-aduanero-cif grid gap-0 md:col-span-2 lg:col-span-3", tarjeta && "tarjeta-campos")} {...(tarjeta ? { "data-cif-tarjeta": "servicio" } : {})}>
      <Encabezado className={tarjeta ? "tc-encabezado border-b" : "flex items-center justify-between gap-2"}>
        <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="servicio-aduanero-titulo">
          <Titulo className={tarjeta ? "tc-titulo" : undefined}>Servicio Aduanero — tipos de despacho</Titulo>
        </div>
        {!disabled && (
          <div className="flex items-center gap-2">
            {extraAction}
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => onChange([...rows, { tipo_despacho: "", cantidad: "" }])}
            >
              + Agregar tipo
            </Button>
          </div>
        )}
        </div>
      </Encabezado>
      <Contenido className={tarjeta ? "tc-contenido grid gap-1" : "grid gap-1.5"}>

      {rows.length === 0 ? (
        <p className="text-sm text-muted-foreground">Sin tipos de despacho registrados.</p>
      ) : (
        <div className="overflow-x-auto rounded-md border">
          <table className="w-full table-fixed text-sm">
            <thead className="bg-muted/50">
              <tr>
                <th className="px-2 py-2 text-left w-10">#</th>
                <th className="px-2 py-2 text-left">Tipo de despacho</th>
                <th className="px-2 py-2 text-right w-[7rem]">Cantidad</th>
                <th className="px-2 py-2 text-right w-[9rem]">Subtotal US$</th>
                {!disabled && <th className="px-2 py-2 w-14 sticky right-0 bg-muted"><span className="sr-only">Acciones</span></th>}
              </tr>
            </thead>
            <tbody>
              {rows.map((f, i) => {
                const tarifa = tarifas.find((t) => t.unidad === f.tipo_despacho);
                const linea = calcularLineaServicio(tarifa, f.cantidad);
                return (
                  <tr key={i} className="border-t align-middle">
                    <td className="px-2 py-1 text-muted-foreground">{i + 1}</td>
                    <td className="px-2 py-1">
                      {disabled ? (
                        <span className="block px-1.5 text-foreground">
                          {tarifa ? `${tarifa.tipo_despacho} — US$ ${nfUsd(Number(tarifa.tarifa_usd))}` : f.tipo_despacho || "—"}
                        </span>
                      ) : (
                      <Select
                        value={f.tipo_despacho || undefined}
                        onValueChange={(v) => setFila(i, { tipo_despacho: v })}
                        disabled={disabled}
                      >
                        <SelectTrigger><SelectValue placeholder="Seleccionar tipo de despacho" /></SelectTrigger>
                        <SelectContent>
                          {tarifas.map((t) => (
                            <SelectItem key={t.id} value={t.unidad}>
                              {t.tipo_despacho} — US$ {nfUsd(Number(t.tarifa_usd))}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      )}
                    </td>
                    <td className="px-2 py-1">
                      {disabled ? (
                        <span className="block px-1.5 text-right tabular-nums text-foreground">
                          {f.cantidad == null || f.cantidad === "" ? "—" : String(f.cantidad)}
                        </span>
                      ) : (
                      <Input
                        type="number"
                        step={tarifa && (tarifa.unidad === "kg" || tarifa.unidad === "tm") ? "0.01" : "1"}
                        min="0"
                        value={f.cantidad == null ? "" : String(f.cantidad)}
                        disabled={disabled || !tarifa}
                        onChange={(e) => setFila(i, { cantidad: e.target.value })}
                        placeholder={tarifa ? (ETIQUETA_CANTIDAD[tarifa.unidad] ?? "Cantidad") : "Selecciona primero el tipo"}
                        className="tabular-nums text-right"
                      />
                      )}
                    </td>
                    <td className="px-2 py-1 text-right tabular-nums">
                      {nfUsd(linea.subtotal)}
                      {linea.topeAplicado && <span className="block text-[11px] text-muted-foreground">(tope aplicado)</span>}
                    </td>
                    {!disabled && (
                      <td className="px-2 py-1 text-right sticky right-0 bg-background">
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          className="h-9 w-9 p-0 text-destructive hover:text-destructive"
                          aria-label={`Eliminar tipo de despacho ${i + 1}`}
                          onClick={() => onChange(rows.filter((_, idx) => idx !== i))}
                        >
                          ✕
                        </Button>
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
            <tfoot>
              <tr className="border-t bg-muted/40 font-semibold">
                <td className="px-2 py-2" colSpan={3}>Total Servicio Aduanero</td>
                <td className="px-2 py-2 text-right tabular-nums">US$ {nfUsd(total)}</td>
                {!disabled && <td />}
              </tr>
            </tfoot>
          </table>
        </div>
      )}
      <p className="text-[11px] text-muted-foreground leading-tight">
        Más Formulario DUA: RD$ {FORMULARIO_DUA_RD.toFixed(2)} (cargo fijo).
      </p>
      </Contenido>
    </Contenedor>
  );
}

/** Versión sin hooks (para generación de PDFs): total de Servicio Aduanero de un Expediente. */
export async function servicioAduaneroDeExpediente(exp: any): Promise<number> {
  const expedienteId = exp?.id;
  if (!expedienteId) return 0;
  const [{ data: filas }, { data: tarifas }] = await Promise.all([
    supabase.from("expediente_servicio_aduanero").select("tipo_despacho, cantidad").eq("expediente_id", expedienteId),
    supabase.from("catalogo_tasa_servicio_aduanero").select("id, tipo_despacho, unidad, tarifa_usd"),
  ]);
  if (!filas?.length || !tarifas?.length) return 0;
  return totalServicioUsd(filas, tarifas);
}

export { CONCEPTO_TASA_SERVICIO, filaReemplazadaPorServicio, totalCostoMercanciaRd } from "./costo-mercancia";
