import { useMutation } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { AlertTriangle, CopyCheck, FilePlus2, Info, Loader2, QrCode } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { supabase } from "@/integrations/supabase/client";
import { optimizarArchivo } from "@/lib/documento-optimizacion";
import { sha256File } from "@/lib/codigo-siga";
import { leerQrDeArchivo } from "@/lib/factura-proveedor-qr";
import { nombreArchivoStorage } from "@/lib/nombre-archivo-storage";
import { conTareaLarga } from "@/lib/sesion-inactividad";
import {
  contrastarQrConCuenta, leerQrFactura, rutaFacturaCxp,
  type AvisoFactura, type CuentaParaContraste, type QrFactura,
} from "@/lib/factura-proveedor";

export type CuentaParaAdjuntar = CuentaParaContraste & {
  id: string;
  proveedor_nombre: string;
  factura_archivo_path: string | null;
};

type Revision = {
  archivo: File;
  pesoOriginal: number;
  sha256: string;
  qr: QrFactura | null;
  avisos: AvisoFactura[];
  mismoArchivo: { id: string; proveedor_nombre: string; ncf_proveedor: string | null }[];
};

const peso = (b: number) => (b >= 1024 * 1024 ? `${(b / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(b / 1024))} KB`);

/**
 * Adjunta el archivo de la factura a una cuenta por pagar ya registrada, sin escanear ni usar IA.
 * Lee el QR de la DGII en el navegador y lo contrasta con los datos guardados: solo avisa.
 */
export function AdjuntarFacturaCxpButton({
  cuenta, modo = "boton", onAdjuntada,
}: {
  cuenta: CuentaParaAdjuntar;
  /** `icono`: botón compacto para la fila; `boton`: con texto, para la ventana de edición. */
  modo?: "icono" | "boton";
  onAdjuntada: (archivo: { path: string; nombre: string }) => void;
}) {
  const [open, setOpen] = useState(false);
  const [revision, setRevision] = useState<Revision | null>(null);
  const reemplaza = !!cuenta.factura_archivo_path;
  const etiqueta = reemplaza ? "Reemplazar factura" : "Adjuntar factura";

  const revisar = useMutation({
    mutationFn: async (file: File): Promise<Revision> => conTareaLarga(async () => {
      if (file.size > 15 * 1024 * 1024) throw new Error("Archivo demasiado grande (máx 15MB).");
      // El QR se lee del archivo original y antes de recomprimir: las dos tareas usan el lector de PDF y no deben cruzarse.
      const textosQr = await leerQrDeArchivo(file);
      const [sha256, archivo] = await Promise.all([sha256File(file), optimizarArchivo(file, { fotosSinComprimir: true })]);
      const qr = textosQr.map(leerQrFactura).find((q) => q !== null) ?? null;
      const { data } = await supabase.from("cuentas_por_pagar").select("id, proveedor_nombre, ncf_proveedor")
        .eq("factura_archivo_sha256", sha256).neq("id", cuenta.id).order("created_at", { ascending: false }).limit(20);
      return { archivo, pesoOriginal: file.size, sha256, qr, avisos: contrastarQrConCuenta(cuenta, qr), mismoArchivo: data ?? [] };
    }),
    onSuccess: setRevision,
    onError: (e: Error) => toast.error(e.message ?? "No se pudo revisar el archivo"),
  });

  const adjuntar = useMutation({
    mutationFn: async () => {
      if (!revision) throw new Error("Selecciona el archivo de la factura.");
      const { archivo, sha256, qr, avisos } = revision;
      const path = rutaFacturaCxp(cuenta.id, nombreArchivoStorage(archivo.name), reemplaza ? Date.now() : null);
      const { error: upErr } = await supabase.storage.from("documentos").upload(path, archivo, { upsert: false, contentType: archivo.type || "application/pdf" });
      if (upErr) throw new Error(`No se pudo subir la factura: ${upErr.message}`);
      // Se conserva lo que guardó el escáner y se añade el contraste de este archivo.
      const { data: actual } = await (supabase.from as any)("cuentas_por_pagar").select("lectura_factura").eq("id", cuenta.id).maybeSingle();
      const previa = actual?.lectura_factura && typeof actual.lectura_factura === "object" ? actual.lectura_factura : {};
      const { data: u } = await supabase.auth.getUser();
      const { data: filas, error } = await (supabase.from as any)("cuentas_por_pagar").update({
        factura_archivo_path: path, factura_archivo_nombre: archivo.name, factura_archivo_sha256: sha256,
        lectura_factura: { ...previa, adjunto: { sin_ia: true, adjuntado_en: new Date().toISOString(), qr, avisos } },
        updated_by: u.user?.id ?? null,
      }).eq("id", cuenta.id).select("id");
      if (error || !filas?.length) throw new Error(`El archivo se subió, pero no se pudo anotar en la cuenta: ${error?.message ?? "sin permiso para modificarla"}`);
      return { path, nombre: archivo.name };
    },
    onSuccess: (res) => {
      toast.success(reemplaza ? "Factura reemplazada" : "Factura adjuntada");
      setOpen(false); setRevision(null);
      onAdjuntada(res);
    },
    onError: (e: Error) => toast.error(e.message ?? "No se pudo adjuntar", { duration: 12000 }),
  });

  const alertas = revision?.avisos.filter((a) => a.nivel !== "nota") ?? [];

  return (
    <>
      {modo === "icono" ? (
        <Button type="button" size="sm" variant="outline" onClick={() => setOpen(true)} title={etiqueta} aria-label={etiqueta} className="h-8 w-8 shrink-0 p-0">
          <FilePlus2 className="h-3.5 w-3.5" aria-hidden />
        </Button>
      ) : (
        <Button type="button" size="sm" variant="outline" onClick={() => setOpen(true)} className="gap-1.5">
          <FilePlus2 className="h-3.5 w-3.5" aria-hidden />{etiqueta}
        </Button>
      )}

      <Dialog open={open} onOpenChange={(v) => { setOpen(v); if (!v) { setRevision(null); revisar.reset(); } }}>
        <DialogContent className="flex max-h-[90vh] max-w-xl flex-col">
          <DialogHeader>
            <DialogTitle>{etiqueta}</DialogTitle>
            <DialogDescription>
              {cuenta.proveedor_nombre}{cuenta.ncf_proveedor ? ` · ${cuenta.ncf_proveedor}` : ""}. Solo se guarda el archivo: no se vuelve a escanear, no se usa IA y los datos de la cuenta no cambian.
            </DialogDescription>
          </DialogHeader>

          <div className="min-h-0 flex-1 space-y-3 overflow-y-auto pr-1 text-[13px]">
            <div className="grid gap-1.5">
              <Label htmlFor="cxp-archivo-adjunto">Archivo de la factura (PDF, JPG, PNG — máx 15MB)</Label>
              <Input
                id="cxp-archivo-adjunto"
                type="file"
                accept="application/pdf,image/*"
                onChange={(e) => {
                  const f = e.target.files?.[0] ?? null;
                  setRevision(null);
                  if (f) revisar.mutate(f);
                }}
              />
            </div>

            {revisar.isPending && <div className="flex items-center gap-1.5 text-xs text-muted-foreground"><Loader2 className="h-3.5 w-3.5 animate-spin" />Revisando el código QR…</div>}

            {revision && (
              <div className="space-y-2">
                {revision.mismoArchivo.length > 0 && (
                  <div role="alert" data-testid="cxp-adjunto-repetido" className="rounded-md border border-rose-300 bg-rose-50 p-2 text-xs text-rose-900 dark:bg-rose-950/30 dark:text-rose-200">
                    <div className="flex items-center gap-1.5 font-medium"><CopyCheck className="h-3.5 w-3.5 shrink-0" />Este mismo archivo ya está adjunto en otra cuenta</div>
                    <ul className="mt-1 space-y-0.5">
                      {revision.mismoArchivo.map((e) => <li key={e.id}>{e.proveedor_nombre} · {e.ncf_proveedor ?? "sin comprobante"}</li>)}
                    </ul>
                  </div>
                )}
                {alertas.length > 0 && (
                  <ul data-testid="cxp-adjunto-avisos" className="space-y-1.5">
                    {alertas.map((a) => (
                      <li key={a.codigo} className={`flex items-start gap-1.5 rounded-md border p-2 text-xs ${a.nivel === "alerta" ? "border-rose-300 bg-rose-50 text-rose-900 dark:bg-rose-950/30 dark:text-rose-200" : "border-amber-300 bg-amber-50 text-amber-900 dark:bg-amber-950/30 dark:text-amber-200"}`}>
                        <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" /><span>{a.texto}</span>
                      </li>
                    ))}
                  </ul>
                )}
                <ul className="space-y-1 text-xs text-muted-foreground">
                  <li data-testid="cxp-adjunto-qr" className="flex items-start gap-1.5"><QrCode className="mt-0.5 h-3.5 w-3.5 shrink-0" /><span>
                    {!revision.qr
                      ? "No se pudo leer el código QR del archivo: no se contrastó con los datos guardados."
                      : alertas.length
                        ? "Código QR de la DGII leído: hay diferencias con los datos guardados. Es solo un aviso; puedes adjuntar y corregir la cuenta después."
                        : "Código QR de la DGII leído: coincide con los datos guardados de la cuenta."}
                  </span></li>
                  <li className="flex items-start gap-1.5"><Info className="mt-0.5 h-3.5 w-3.5 shrink-0" /><span>
                    {revision.archivo.name}{revision.archivo.size < revision.pesoOriginal * 0.95 ? ` (reducida de ${peso(revision.pesoOriginal)} a ${peso(revision.archivo.size)})` : ` (${peso(revision.archivo.size)})`}
                    {reemplaza ? ". Reemplaza a la factura actual; el archivo anterior no se borra." : "."}
                  </span></li>
                </ul>
              </div>
            )}
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>Cancelar</Button>
            <Button onClick={() => adjuntar.mutate()} disabled={!revision || adjuntar.isPending}>
              {adjuntar.isPending ? <><Loader2 className="mr-1 h-4 w-4 animate-spin" />Adjuntando…</> : etiqueta}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
