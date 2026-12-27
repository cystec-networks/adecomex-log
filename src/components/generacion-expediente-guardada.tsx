import { useCallback, useEffect, useRef, useState } from "react";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { useGuardadoExpediente } from "@/components/expediente-guardado";
import { toast } from "@/lib/avisos";

type GenerarExpediente = () => void | Promise<void>;

/**
 * Confirma antes de generar XML/PDF cuando hay productos o Valores CIF sin guardar.
 * La generación espera al siguiente render tras el guardado, para leer los datos ya persistidos.
 */
export function useGeneracionExpedienteGuardada() {
  const registro = useGuardadoExpediente();
  const [abierto, setAbierto] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [listoParaGenerar, setListoParaGenerar] = useState(false);
  const generarRef = useRef<GenerarExpediente | null>(null);

  const solicitar = useCallback((generar: GenerarExpediente) => {
    generarRef.current = generar;
    if (!registro?.hayCambiosDocumentos) {
      void generar();
      return;
    }
    setAbierto(true);
  }, [registro]);

  useEffect(() => {
    if (!listoParaGenerar || !registro || registro.hayCambiosDocumentos || registro.pendiente) return;
    const generar = generarRef.current;
    generarRef.current = null;
    setListoParaGenerar(false);
    setGuardando(false);
    setAbierto(false);
    if (generar) void generar();
  }, [listoParaGenerar, registro, registro?.hayCambiosDocumentos, registro?.pendiente, registro?.revision]);

  const confirmar = async () => {
    if (!registro || guardando) return;
    setGuardando(true);
    try {
      await registro.guardar();
      setListoParaGenerar(true);
    } catch {
      setGuardando(false);
      toast.error("No se pudieron guardar los cambios; no se generó el documento.", { critico: true });
    }
  };

  const cancelar = () => {
    if (guardando) return;
    generarRef.current = null;
    setListoParaGenerar(false);
    setAbierto(false);
  };

  const confirmacion = (
    <AlertDialog open={abierto} onOpenChange={(open) => { if (!open) cancelar(); }}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Cambios sin guardar</AlertDialogTitle>
          <AlertDialogDescription>
            Hay cambios sin guardar: el documento usaría los valores guardados.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <p className="text-[13px] text-muted-foreground">
          Se guardarán los cambios pendientes del Expediente antes de generarlo.
        </p>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={guardando}>Cancelar</AlertDialogCancel>
          <Button type="button" disabled={guardando} onClick={() => { void confirmar(); }}>
            {guardando ? <><Loader2 className="mr-1 h-4 w-4 animate-spin" />Guardando…</> : "Guardar y generar"}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );

  return { solicitar, confirmacion, guardando };
}
