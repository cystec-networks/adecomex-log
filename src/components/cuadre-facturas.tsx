// Panel «Cuadre» del Expediente (solo lectura): compara las cifras de cada factura comercial
// con Valores CIF. Las sumas las hace `factura-cuadre`; aquí no se escribe ni se consume IA.
import { useEffect, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { AlertTriangle, ChevronDown, ChevronRight, CircleAlert, CircleCheck, CircleHelp, Info } from "lucide-react";

import { useFacturasComerciales } from "@/components/facturas-comerciales";
import { TablaInterior } from "@/components/tabla-interior";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { cuadreExpediente, dineroCuadre, TOLERANCIA_CUADRE, type ResultadoCuadre } from "@/lib/factura-cuadre";
import type { DatosSeguro } from "@/lib/seguro-expediente";
import { cn } from "@/lib/utils";

const ESTILO: Record<ResultadoCuadre["estado"], { clase: string; Icono: typeof Info }> = {
  cuadra: { clase: "border-success/40 bg-success/10 text-foreground [&_svg]:text-success", Icono: CircleCheck },
  redondeo: { clase: "border-warning/50 bg-warning/10 text-[var(--warning-text)]", Icono: AlertTriangle },
  diferencia: { clase: "border-destructive/40 bg-destructive/10 text-destructive", Icono: CircleAlert },
  informativo: { clase: "border-border bg-muted text-foreground [&_svg]:text-muted-foreground", Icono: Info },
  sin_datos: { clase: "border-warning/50 bg-warning/10 text-[var(--warning-text)]", Icono: CircleHelp },
};

function Semaforo({ r }: { r: ResultadoCuadre }) {
  const { clase, Icono } = ESTILO[r.estado];
  return (
    <span data-cuadre-estado={r.estado} className={cn("inline-flex items-center gap-1 whitespace-nowrap rounded-full border px-2 py-0.5 text-[11px] font-medium", clase)}>
      <Icono className="h-3 w-3 shrink-0" aria-hidden="true" />{r.texto}
    </span>
  );
}

const monto = (v: unknown) => (v === null || v === undefined || v === "" ? "—" : Number(v).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 }));

export type ValoresCuadre = { totalFob: unknown; flete: unknown; seguro: DatosSeguro; pesoNeto?: unknown; pesoBruto?: unknown; bultos?: unknown };
const claveValores = (expedienteId: string | null | undefined) => ["cuadre-valores-cif", expedienteId ?? ""] as const;
const EVENTO_DETALLE = "cuadre-ver-detalle";
let detallePendiente: string | null = null;

/** Generales publica los Valores CIF que tiene en pantalla para que el resumen de Documentos use los mismos datos. */
export function usePublicarValoresCuadre(expedienteId: string | null | undefined, valores: ValoresCuadre) {
  const qc = useQueryClient();
  const firma = JSON.stringify(valores);
  useEffect(() => {
    if (expedienteId) qc.setQueryData(claveValores(expedienteId), JSON.parse(firma) as ValoresCuadre);
  }, [qc, expedienteId, firma]);
}

/** Desde el resumen: pide abrir el panel de Generales (se atiende aunque el panel aún no esté montado). */
export function pedirDetalleCuadre(expedienteId: string) {
  detallePendiente = expedienteId;
  window.dispatchEvent(new CustomEvent(EVENTO_DETALLE, { detail: expedienteId }));
}

export function CuadreFacturas({ expedienteId, variante = "panel", onVerDetalle, ...propios }: {
  expedienteId: string | null | undefined;
  /** «resumen»: una línea para la pestaña Documentos, con los valores publicados por Generales. */
  variante?: "panel" | "resumen";
  onVerDetalle?: () => void;
  /** Total FOB y Flete de Valores CIF, tal como se ven en pantalla (obligatorios en el panel). */
  totalFob?: unknown; flete?: unknown; seguro?: DatosSeguro;
  /** Datos físicos del Expediente, solo para las filas informativas del Cuadre. */
  pesoNeto?: unknown; pesoBruto?: unknown; bultos?: unknown;
}) {
  const { data } = useFacturasComerciales(expedienteId);
  const { data: publicados } = useQuery({ queryKey: claveValores(expedienteId), queryFn: () => null as ValoresCuadre | null, enabled: false, staleTime: Infinity });
  const [abierto, setAbierto] = useState(false);
  const raiz = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (variante !== "panel" || !expedienteId) return;
    const abrir = () => {
      if (detallePendiente !== expedienteId) return;
      detallePendiente = null;
      setAbierto(true);
      requestAnimationFrame(() => { raiz.current?.scrollIntoView({ block: "center" }); raiz.current?.querySelector("button")?.focus({ preventScroll: true }); });
    };
    abrir();
    window.addEventListener(EVENTO_DETALLE, abrir);
    return () => window.removeEventListener(EVENTO_DETALLE, abrir);
  }, [variante, expedienteId, data?.length]);
  const facturas = data ?? [];
  if (!facturas.length) return null;
  const valores: ValoresCuadre | null = variante === "panel"
    ? { totalFob: propios.totalFob, flete: propios.flete, seguro: propios.seguro ?? {} as DatosSeguro, pesoNeto: propios.pesoNeto, pesoBruto: propios.pesoBruto, bultos: propios.bultos }
    : publicados ?? null;
  const totalFob = valores?.totalFob, flete = valores?.flete;
  const c = cuadreExpediente(facturas, { totalFob, flete, seguro: valores?.seguro, pesoNeto: valores?.pesoNeto, pesoBruto: valores?.pesoBruto, bultos: valores?.bultos });
  const estadoGeneral: ResultadoCuadre = c.diferencias
    ? { estado: "diferencia", diferencia: null, texto: [`${c.diferencias} con diferencia`, c.redondeos ? `${c.redondeos} redondeo${c.redondeos === 1 ? "" : "s"}` : "", c.sinDatos ? `${c.sinDatos} sin datos` : ""].filter(Boolean).join(" · ") }
    : c.sinDatos
      ? { estado: "sin_datos", diferencia: null, texto: [c.redondeos ? `${c.redondeos} redondeo${c.redondeos === 1 ? "" : "s"}` : "", `${c.sinDatos} sin datos`].filter(Boolean).join(" · ") }
      : c.redondeos
        ? { estado: "redondeo", diferencia: null, texto: c.redondeos === 1 ? "Redondeo" : `${c.redondeos} redondeos` }
        : { estado: "cuadra", diferencia: null, texto: facturas.length === 1 ? "Cuadra" : "Todo cuadra" };
  if (variante === "resumen") {
    // Etiqueta del total: el Incoterm común de las facturas (CFR, CIF…); si difieren, «Total».
    const terminos = new Set(facturas.map((f) => f.incoterm || ""));
    const etiquetaTotal = terminos.size === 1 && [...terminos][0] ? [...terminos][0] : "Total";
    return (
      <div data-cuadre-resumen className="flex flex-wrap items-center gap-x-2 gap-y-1 border-b border-border/40 py-1 pl-4 text-[11px] sm:pl-[14.5rem]">
        <span className="font-medium">Cuadre:</span>
        <span className="tabular-nums text-muted-foreground">FOB {monto(c.sumaFob)} · Flete {monto(c.sumaFlete)} · {etiquetaTotal} {monto(c.sumaTotal)} · Neto {monto(c.sumaPesoNeto)} kg · Bruto {monto(c.sumaPesoBruto)} kg · Bultos {c.sumaBultos == null ? "incompleto" : c.sumaBultos}</span>
        {valores ? <Semaforo r={estadoGeneral} /> : null}
        {onVerDetalle && <Button type="button" variant="ghost" size="sm" className="h-6 px-1.5 text-[11px]" onClick={onVerDetalle}>Ver detalle</Button>}
      </div>
    );
  }
  const visible = abierto;
  const Flecha = visible ? ChevronDown : ChevronRight;
  const th = "px-2 py-1 text-[11px] font-medium text-muted-foreground";
  const td = "px-2 py-1 text-xs";
  const medida = (v: unknown, unidad = "") => v === null || v === undefined || v === "" ? "—" : `${Number(v).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}${unidad}`;
  const filaResumen = (clave: string, etiqueta: string, detalle: string, r: ResultadoCuadre) => (
    <li data-cuadre-fila={clave} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 border-t border-border/50 py-1.5">
      <div className="min-w-0">
        <p className="text-xs font-medium">{etiqueta}</p>
        <p className="text-[11px] text-muted-foreground">{r.detalle ?? detalle}</p>
      </div>
      <Semaforo r={r} />
    </li>
  );
  return (
    <Card ref={raiz} data-cuadre-facturas className="min-w-0">
      <button type="button" aria-expanded={visible} onClick={() => setAbierto(!visible)}
        className="grid w-full grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2 rounded-xl px-3 py-2 text-left outline-hidden focus-visible:ring-2 focus-visible:ring-ring">
        <Flecha className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
        <span className="tc-titulo truncate">Cuadre de facturas comerciales</span>
        <span className="flex items-center gap-2">
          <span className="hidden text-[11px] text-muted-foreground sm:inline">{facturas.length} factura{facturas.length === 1 ? "" : "s"}</span>
          <Semaforo r={estadoGeneral} />
        </span>
      </button>
      {visible && (
        <CardContent className="grid gap-2 px-3 pb-3 pt-0">
          <TablaInterior nombre="Cuadre por factura comercial">
            <table className="w-full">
              <thead>
                <tr>
                  <th data-tabla-id className={cn(th, "text-left")}>Factura</th>
                  <th className={cn(th, "text-left")}>Incoterm</th>
                  <th className={cn(th, "text-right")}>FOB</th>
                  <th className={cn(th, "text-right")}>Flete</th>
                  <th className={cn(th, "text-right")}>Seguro</th>
                  <th className={cn(th, "text-right")}>Total</th>
                  <th className={cn(th, "text-right")}>FOB + Flete + Seguro = Total</th>
                </tr>
              </thead>
              <tbody>
                {facturas.map((f, i) => (
                  <tr key={f.id ?? i} data-cuadre-factura className="border-t border-border/50">
                    <td data-tabla-id className={cn(td, "max-w-[16rem]")}>
                      <span className="block truncate font-medium" title={[f.referencia, f.emitido_por].filter(Boolean).join(" · ") || undefined}>{f.referencia || `Factura ${i + 1}`}</span>
                      {f.emitido_por ? <span className="block truncate text-[11px] text-muted-foreground">{f.emitido_por}</span> : null}
                    </td>
                    <td className={td}>{f.incoterm || "—"}</td>
                    <td className={cn(td, "text-right tabular-nums")}>{monto(f.valor_fob)}</td>
                    <td className={cn(td, "text-right tabular-nums")}>{monto(f.valor_flete)}</td>
                    <td className={cn(td, "text-right tabular-nums")}>{monto(f.valor_seguro)}</td>
                    <td className={cn(td, "text-right tabular-nums")}>{monto(f.valor_total)}</td>
                    <td className={cn(td, "text-right")}>{c.facturas[i] ? <Semaforo r={c.facturas[i]} /> : null}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="font-semibold">
                  <td data-tabla-id className={td}>Suma de facturas</td>
                  <td className={td} />
                  <td className={cn(td, "text-right tabular-nums")} data-cuadre-suma="fob">{monto(c.sumaFob)}</td>
                  <td className={cn(td, "text-right tabular-nums")} data-cuadre-suma="flete">{monto(c.sumaFlete)}</td>
                  <td className={cn(td, "text-right tabular-nums")}>{monto(c.sumaSeguro)}</td>
                  <td className={cn(td, "text-right tabular-nums")} data-cuadre-suma="total">{monto(c.sumaTotal)}</td>
                  <td className={td} />
                </tr>
              </tfoot>
            </table>
          </TablaInterior>
          <ul>
            {filaResumen("fob", "FOB de las facturas contra Total FOB del Expediente", `Facturas ${dineroCuadre(c.sumaFob)} · Expediente ${dineroCuadre(Number(totalFob) || 0)}`, c.fob)}
            {filaResumen("flete", "Flete de las facturas contra Flete de Valores CIF", `Facturas ${dineroCuadre(c.sumaFlete)} · Valores CIF ${dineroCuadre(Number(flete) || 0)}`, { ...c.flete, detalle: `Facturas ${dineroCuadre(c.sumaFlete)} · Valores CIF ${dineroCuadre(Number(flete) || 0)}${c.flete.detalle ? ` · ${c.flete.detalle}` : ""}` })}
            {filaResumen("seguro", "Seguro según su modo actual", "No se compara con las facturas", c.seguro)}
            {filaResumen("peso-neto", "Peso neto de las facturas contra el Expediente", `Facturas ${medida(c.sumaPesoNeto, " kg")} · Expediente ${medida(valores?.pesoNeto, " kg")} · tolerancia 1 %`, c.pesoNeto)}
            {filaResumen("peso-bruto", "Peso bruto de las facturas contra el Expediente", `Facturas ${medida(c.sumaPesoBruto, " kg")} · Expediente ${medida(valores?.pesoBruto, " kg")} · tolerancia 1 %`, c.pesoBruto)}
            {filaResumen("bultos", "Bultos de las facturas contra el Expediente", c.sumaBultos == null ? `Incompleto: ${c.bultos.detalle ?? "faltan bultos en una o más facturas"}` : `Facturas ${c.sumaBultos} · Expediente ${valores?.bultos ?? "—"}`, c.bultos)}
          </ul>
          <p className="text-[11px] text-muted-foreground">Solo comprobación: hasta US$ {TOLERANCIA_CUADRE.toFixed(2)} «Cuadra»; el tramo ámbar «Redondeo» llega hasta US$ 0.50 o 0,01 % del FOB. No cambia Valores CIF ni la Liquidación. Los importes de cada factura se corrigen en Documentos → «Editar datos».</p>
        </CardContent>
      )}
    </Card>
  );
}
