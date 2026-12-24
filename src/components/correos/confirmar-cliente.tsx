import { useMemo } from "react";
import { Check, Info, UserCheck } from "lucide-react";
import { identificarClienteCorreo, lecturasDeAdjuntos, type ClienteConRnc, type DecisionClienteCorreo } from "@/lib/correo-cliente-partes";

/** Decisión del cliente de una solicitud a partir de lo leído en cada documento guardado. */
export function useDecisionClienteCorreo<T extends ClienteConRnc>(adjuntos: unknown, clientes: readonly T[] | null | undefined): DecisionClienteCorreo<T> | null {
  return useMemo(() => {
    const lecturas = lecturasDeAdjuntos(adjuntos);
    return lecturas.length ? identificarClienteCorreo(lecturas, clientes ?? []) : null;
  }, [adjuntos, clientes]);
}

/**
 * «Confirmar cliente»: muestra cada empresa leída con su origen (consignatario del BL, facturado a…) y deja
 * elegir con un clic. Nunca bloquea: es un aviso junto al selector de cliente.
 */
export function ConfirmarClienteCorreo<T extends ClienteConRnc>({ decision, value, onElegir, className = "" }: {
  decision: DecisionClienteCorreo<T> | null;
  /** Cliente elegido ahora en el formulario. */
  value?: string | null;
  onElegir?: (clienteId: string) => void;
  className?: string;
}) {
  if (!decision?.elegido) return null;
  const facturado = decision.facturadoA;
  const facturadoDistinto = !!facturado && decision.opciones[0] !== facturado;
  if (!decision.confirmar && !facturadoDistinto && decision.regla !== "a_la_orden") return null;
  return (
    <section data-confirmar-cliente={decision.confirmar ? "si" : "no"} aria-label="Cliente según los documentos" className={`min-w-0 space-y-1 rounded-md border p-2 text-[12px] ${decision.confirmar ? "border-warning/50 bg-warning/10" : "bg-muted/30"} ${className}`}>
      {decision.confirmar
        ? <p className="font-semibold text-warning-text">Confirmar cliente <span className="font-normal text-foreground">— {decision.motivo}.</span></p>
        : <p className="flex gap-1 text-muted-foreground"><Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />Cliente según los documentos</p>}
      {decision.aLaOrden && <p className="text-muted-foreground">El BL está a la orden o a nombre de un banco: se toma el receptor de la factura.</p>}
      <ul className="grid gap-1">
        {decision.opciones.map((o, i) => {
          const activo = !!o.cliente && o.cliente.id === value;
          const contenido = (
            <>
              <UserCheck className={`mt-0.5 h-3.5 w-3.5 shrink-0 ${activo ? "text-primary" : "text-muted-foreground"}`} />
              <span className="min-w-0">
                <span className="block break-words font-medium">{o.cliente ? o.cliente.nombre : `${o.nombre} (sin registrar)`}{i === 0 && <span className="ml-1 font-normal text-muted-foreground">· propuesto</span>}</span>
                <span className="block break-words text-[11px] text-muted-foreground">
                  {o.origen}: «{o.nombre}»{o.rnc ? ` · RNC ${o.rnc}` : ""}{o.por === "rnc" ? " · identificado por RNC" : ""}{o.rncDistinto ? ` · el RNC registrado es ${o.cliente?.rnc ?? "otro"}` : ""}
                </span>
              </span>
              {activo && <Check className="ml-auto mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" aria-label="Elegido" />}
            </>
          );
          return (
            <li key={`${o.archivo}-${o.papel}-${i}`} data-opcion-cliente={o.papel}>
              {onElegir && o.cliente
                ? <button type="button" aria-pressed={activo} onClick={() => onElegir(o.cliente!.id)} className={`flex w-full min-w-0 items-start gap-2 rounded-md border bg-background px-2 py-1.5 text-left transition-colors ${activo ? "border-primary bg-primary/10" : "hover:bg-muted"}`}>{contenido}</button>
                : <div className="flex min-w-0 items-start gap-2 rounded-md border bg-background px-2 py-1.5">{contenido}</div>}
            </li>
          );
        })}
      </ul>
      {facturado && <p data-facturado-a className="text-[11px] text-muted-foreground">Facturado a (según factura): «{facturado.nombre}»{facturado.rnc ? ` · RNC ${facturado.rnc}` : ""}. Es informativo: no cambia el cliente del Expediente.</p>}
    </section>
  );
}
