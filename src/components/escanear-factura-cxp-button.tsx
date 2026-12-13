import { useMutation } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { toast } from "sonner";
import { Sparkles, Loader2, FileUp, AlertTriangle, Info, QrCode, CopyCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { supabase } from "@/integrations/supabase/client";
import { extractCuentaPorPagarFromDocument } from "@/lib/ai-ocr-cxp.functions";
import { optimizarArchivo } from "@/lib/documento-optimizacion";
import { sha256File } from "@/lib/codigo-siga";
import { leerQrDeArchivo } from "@/lib/factura-proveedor-qr";
import { conTareaLarga } from "@/lib/sesion-inactividad";
import {
  avisosLectura, contrastarConQr, duplicadosFactura, leerQrFactura, nombresProveedorPorRnc,
  type AvisoFactura, type CuentaExistente, type LecturaFactura, type QrFactura,
} from "@/lib/factura-proveedor";

export type FacturaEscaneada = {
  lectura: LecturaFactura;
  qr: QrFactura | null;
  avisos: AvisoFactura[];
  /** Nombre elegido para el proveedor (sugerido por RNC desde cuentas anteriores o el impreso). */
  proveedorNombre: string | null;
  /** Archivo a guardar con la cuenta (fotos ya recomprimidas). */
  archivo: File;
  /** Huella del archivo original, para avisar de archivos repetidos. */
  sha256: string;
};

type Resultado = FacturaEscaneada & { opcionesNombre: string[]; porComprobante: CuentaExistente[]; porArchivo: CuentaExistente[]; pesoOriginal: number };

const COLUMNAS_CUENTA = "id, proveedor_nombre, proveedor_rnc, ncf_proveedor, numero_factura, fecha_factura, monto_total, moneda, estado, factura_archivo_sha256";
const ESTADO: Record<string, string> = { pendiente: "Pendiente", parcial: "Parcial", pagado: "Pagada", disputado: "Disputada" };
const SIMBOLO: Record<string, string> = { DOP: "RD$", USD: "US$", EUR: "€" };
const dinero = (n: number | null, moneda?: string | null) =>
  n === null ? null : `${moneda ? `${SIMBOLO[moneda] ?? moneda} ` : ""}${n.toLocaleString("es-DO", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const fechaCorta = (iso: string | null) => (iso ? iso.split("-").reverse().join("/") : null);
const peso = (b: number) => (b >= 1024 * 1024 ? `${(b / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(b / 1024))} KB`);

async function aBase64(file: File): Promise<string> {
  const bytes = new Uint8Array(await file.arrayBuffer());
  let binary = "";
  for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(binary);
}

export function EscanearFacturaCxpButton({
  onExtracted,
  size = "sm",
  excluirId = null,
}: {
  onExtracted: (data: FacturaEscaneada) => void;
  size?: "sm" | "default";
  /** Cuenta que se está editando: no se avisa de duplicado contra ella misma. */
  excluirId?: string | null;
}) {
  const extractFn = useServerFn(extractCuentaPorPagarFromDocument);
  const [open, setOpen] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [data, setData] = useState<Resultado | null>(null);

  const extract = useMutation({
    mutationFn: async (): Promise<Resultado> => conTareaLarga(async () => {
      if (!file) throw new Error("Selecciona un archivo PDF o imagen.");
      if (file.size > 15 * 1024 * 1024) throw new Error("Archivo demasiado grande (máx 15MB).");
      const mime = file.type || (/\.pdf$/i.test(file.name) ? "application/pdf" : "image/jpeg");
      // El QR se lee del archivo original y antes de recomprimir: las dos tareas usan el lector de PDF y no deben cruzarse.
      const textosQr = await leerQrDeArchivo(file);
      const [sha256, archivo] = await Promise.all([sha256File(file), optimizarArchivo(file, { fotosSinComprimir: true })]);
      const cruda = await extractFn({ data: { filename: archivo.name, mime, base64: await aBase64(archivo) } });
      const qr = textosQr.map(leerQrFactura).find((q) => q !== null) ?? null;
      const contraste = contrastarConQr(cruda, qr);
      const lectura = contraste.lectura;
      const avisos = [...contraste.avisos, ...avisosLectura(lectura)];

      // Lecturas bajo los permisos del usuario: solo para avisar, nunca bloquean.
      const [porNcf, porSha, porRnc] = await Promise.all([
        lectura.ncf_proveedor
          ? supabase.from("cuentas_por_pagar").select(COLUMNAS_CUENTA).eq("ncf_proveedor", lectura.ncf_proveedor).order("created_at", { ascending: false }).limit(20)
          : Promise.resolve({ data: [] }),
        supabase.from("cuentas_por_pagar").select(COLUMNAS_CUENTA).eq("factura_archivo_sha256", sha256).order("created_at", { ascending: false }).limit(20),
        lectura.proveedor_rnc
          ? supabase.from("cuentas_por_pagar").select("proveedor_nombre, created_at").eq("proveedor_rnc", lectura.proveedor_rnc).order("created_at", { ascending: false }).limit(200)
          : Promise.resolve({ data: [] }),
      ]);
      const existentes = [...(porNcf.data ?? []), ...(porSha.data ?? [])].filter((e, i, xs) => xs.findIndex((x) => x.id === e.id) === i) as CuentaExistente[];
      const dup = duplicadosFactura({ ncf: lectura.ncf_proveedor, rnc: lectura.proveedor_rnc, sha256 }, existentes, excluirId);
      const nombres = nombresProveedorPorRnc(porRnc.data ?? [], lectura.proveedor_nombre);
      return { lectura, qr, avisos, proveedorNombre: nombres.sugerido, opcionesNombre: nombres.opciones, archivo, sha256, pesoOriginal: file.size, ...dup };
    }),
    onSuccess: (res) => {
      setData(res);
      toast.success("Factura procesada");
    },
    onError: (e: any) => toast.error(e.message ?? "Error al procesar"),
  });

  const reset = () => {
    setFile(null);
    setData(null);
    extract.reset();
  };

  const apply = () => {
    if (!data) return;
    const { lectura, qr, avisos, proveedorNombre, archivo, sha256 } = data;
    onExtracted({ lectura, qr, avisos, proveedorNombre, archivo, sha256 });
    setOpen(false);
    reset();
  };

  const dato = (etiqueta: string, valor: string | number | null | undefined, nota?: string | null) => (
    <div className="min-w-0">
      <span className="text-muted-foreground">{etiqueta}:</span>{" "}
      {valor === null || valor === undefined || valor === "" ? <span className="text-muted-foreground">—</span> : <span className="break-words">{String(valor)}</span>}
      {nota ? <span className="text-muted-foreground"> ({nota})</span> : null}
    </div>
  );
  const l = data?.lectura;
  const duplicados = data ? [...data.porComprobante, ...data.porArchivo] : [];
  const alertas = data?.avisos.filter((a) => a.nivel !== "nota") ?? [];
  const notas = data?.avisos.filter((a) => a.nivel === "nota") ?? [];

  return (
    <>
      <Button type="button" variant="outline" size={size} onClick={() => setOpen(true)} className="gap-1.5">
        <Sparkles className="h-4 w-4 text-accent" />
        Escanear factura (IA)
      </Button>

      <Dialog
        open={open}
        onOpenChange={(v) => {
          setOpen(v);
          if (!v) reset();
        }}
      >
        <DialogContent className="flex max-h-[90vh] max-w-3xl flex-col">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Sparkles className="h-5 w-5 text-accent" /> Escanear factura de proveedor
            </DialogTitle>
          </DialogHeader>

          <div className="min-h-0 flex-1 space-y-4 overflow-y-auto pr-1">
            <div className="grid gap-1.5">
              <Label htmlFor="cxp-archivo-factura">Archivo (PDF, JPG, PNG — máx 15MB)</Label>
              <Input
                id="cxp-archivo-factura"
                type="file"
                accept="application/pdf,image/*"
                onChange={(e) => {
                  setFile(e.target.files?.[0] ?? null);
                  setData(null);
                }}
              />
            </div>

            {!data && (
              <Button onClick={() => extract.mutate()} disabled={!file || extract.isPending}>
                {extract.isPending ? (
                  <><Loader2 className="h-4 w-4 mr-1 animate-spin" />Procesando…</>
                ) : (
                  <><FileUp className="h-4 w-4 mr-1" />Extraer datos</>
                )}
              </Button>
            )}

            {data && l && (
              <div className="space-y-3 text-[13px]">
                {duplicados.length > 0 && (
                  <div role="alert" data-testid="cxp-aviso-duplicado" className="rounded-md border border-rose-300 bg-rose-50 p-3 text-rose-900 dark:bg-rose-950/30 dark:text-rose-200">
                    <div className="flex items-center gap-1.5 font-medium"><CopyCheck className="h-4 w-4 shrink-0" />Esta factura ya está registrada</div>
                    <ul className="mt-1 space-y-0.5 text-xs">
                      {data.porComprobante.map((e) => (
                        <li key={e.id}>Mismo comprobante y proveedor: {e.proveedor_nombre} · {e.ncf_proveedor} · {fechaCorta(e.fecha_factura) ?? "sin fecha"} · {dinero(Number(e.monto_total), e.moneda)} · {ESTADO[e.estado] ?? e.estado}</li>
                      ))}
                      {data.porArchivo.map((e) => (
                        <li key={e.id}>Mismo archivo: {e.proveedor_nombre} · {e.ncf_proveedor ?? "sin comprobante"} · {dinero(Number(e.monto_total), e.moneda)} · {ESTADO[e.estado] ?? e.estado}</li>
                      ))}
                    </ul>
                    <div className="mt-1 text-xs">Es solo un aviso: puedes continuar si es una corrección.</div>
                  </div>
                )}

                {alertas.length > 0 && (
                  <ul data-testid="cxp-avisos" className="space-y-1.5">
                    {alertas.map((a) => (
                      <li key={a.codigo} className={`flex items-start gap-1.5 rounded-md border p-2 text-xs ${a.nivel === "alerta" ? "border-rose-300 bg-rose-50 text-rose-900 dark:bg-rose-950/30 dark:text-rose-200" : "border-amber-300 bg-amber-50 text-amber-900 dark:bg-amber-950/30 dark:text-amber-200"}`}>
                        <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" /><span>{a.texto}</span>
                      </li>
                    ))}
                  </ul>
                )}

                <div className="rounded-md border bg-muted/20 p-3">
                  <div className="mb-1 font-medium">Proveedor y comprobante</div>
                  <div className="grid grid-cols-1 gap-x-4 gap-y-1 sm:grid-cols-2">
                    {dato("Proveedor (impreso)", l.proveedor_nombre)}
                    {dato("RNC del proveedor", l.proveedor_rnc)}
                    {dato("Comprador", l.comprador_nombre, l.comprador_rnc ? `RNC ${l.comprador_rnc}` : null)}
                    {dato("Comprobante (e-NCF)", l.ncf_proveedor)}
                    {dato("Número interno", l.numero_factura)}
                    {dato("Emisión", fechaCorta(l.fecha_factura), l.fecha_factura_impresa ? `impreso ${l.fecha_factura_impresa}` : null)}
                    {dato("Vence el pago", fechaCorta(l.fecha_vencimiento), l.fecha_vencimiento_impresa ? `impreso ${l.fecha_vencimiento_impresa}` : null)}
                    {dato("Vigencia del e-NCF", fechaCorta(l.vigencia_ncf), l.vigencia_ncf ? "no es el vencimiento" : null)}
                    {dato("Condiciones", [l.condiciones_pago, l.dias_credito !== null ? `${l.dias_credito} días` : null].filter(Boolean).join(" · ") || null)}
                  </div>
                  {data.opcionesNombre.length > 1 && (
                    <div className="mt-2 border-t pt-2">
                      <Label htmlFor="cxp-nombre-proveedor" className="text-xs">Nombre del proveedor a usar (según cuentas anteriores con este RNC)</Label>
                      <select
                        id="cxp-nombre-proveedor"
                        className="mt-1 h-8 w-full min-w-0 rounded-md border bg-background px-2 text-[13px]"
                        value={data.proveedorNombre ?? ""}
                        onChange={(e) => setData({ ...data, proveedorNombre: e.target.value })}
                      >
                        {data.opcionesNombre.map((n) => <option key={n} value={n}>{n}</option>)}
                      </select>
                    </div>
                  )}
                </div>

                <div className="rounded-md border bg-muted/20 p-3">
                  <div className="mb-1 font-medium">Importes y concepto</div>
                  <div className="grid grid-cols-1 gap-x-4 gap-y-1 sm:grid-cols-2">
                    {dato("Moneda", l.moneda)}
                    {dato("Total", dinero(l.monto_total, l.moneda))}
                    {dato("Subtotal", dinero(l.subtotal))}
                    {dato("Descuento", dinero(l.descuento))}
                    {dato("ITBIS", l.itbis === null ? "Sin ITBIS impreso" : dinero(l.itbis))}
                    {dato("Código de seguridad", l.codigo_seguridad)}
                    {dato("Firma digital", l.fecha_firma_impresa)}
                  </div>
                  <div className="mt-1">{dato("Concepto", l.concepto)}</div>
                  {l.bls.length > 0 && <div className="mt-1">{dato("BL", l.bls.join(", "))}</div>}
                  {l.contenedores.length > 0 && <div className="mt-1">{dato(`Contenedores (${l.contenedores.length})`, l.contenedores.join(", "))}</div>}
                </div>

                <ul className="space-y-1 text-xs text-muted-foreground">
                  <li className="flex items-start gap-1.5"><QrCode className="mt-0.5 h-3.5 w-3.5 shrink-0" /><span>{data.qr ? "Código QR de la DGII leído y contrastado con el texto." : "No se pudo leer el código QR: los datos no están contrastados con la DGII."}</span></li>
                  {notas.filter((n) => n.codigo !== "qr_coincide" && n.codigo !== "sin_qr").map((n) => (
                    <li key={n.codigo} className="flex items-start gap-1.5"><Info className="mt-0.5 h-3.5 w-3.5 shrink-0" /><span>{n.texto}</span></li>
                  ))}
                  <li className="flex items-start gap-1.5"><Info className="mt-0.5 h-3.5 w-3.5 shrink-0" /><span>
                    La factura se guardará con la cuenta{data.archivo.size < data.pesoOriginal * 0.95 ? ` (reducida de ${peso(data.pesoOriginal)} a ${peso(data.archivo.size)})` : ` (${peso(data.archivo.size)})`}.
                  </span></li>
                  <li className="flex items-start gap-1.5 text-amber-700 dark:text-amber-500"><AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" /><span>Verifica los datos antes de guardar — la IA puede cometer errores.</span></li>
                </ul>
              </div>
            )}
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => { setOpen(false); reset(); }}>
              Cancelar
            </Button>
            {data && <Button onClick={apply}>Usar estos datos</Button>}
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
