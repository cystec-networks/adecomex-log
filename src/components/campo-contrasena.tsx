import * as React from "react";
import { Eye, EyeOff } from "lucide-react";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

type Props = Omit<React.ComponentProps<"input">, "type">;

/**
 * Password field with a show/hide eye and a Caps Lock hint.
 * Always starts hidden, never remembers its state and hides again when its form is submitted.
 */
export const CampoContrasena = React.forwardRef<HTMLInputElement, Props>(
  ({ className, onKeyDown, onKeyUp, onBlur, disabled, ...props }, ref) => {
    const [visible, setVisible] = React.useState(false);
    const [mayusculas, setMayusculas] = React.useState(false);
    const interno = React.useRef<HTMLInputElement | null>(null);
    const idAviso = React.useId();

    const asignar = React.useCallback((nodo: HTMLInputElement | null) => {
      interno.current = nodo;
      if (typeof ref === "function") ref(nodo);
      else if (ref) ref.current = nodo;
    }, [ref]);

    React.useEffect(() => {
      const formulario = interno.current?.form;
      if (!formulario) return;
      const ocultar = () => setVisible(false);
      formulario.addEventListener("submit", ocultar);
      return () => formulario.removeEventListener("submit", ocultar);
    }, []);

    React.useEffect(() => { if (disabled) setVisible(false); }, [disabled]);

    const leerMayusculas = (evento: React.KeyboardEvent<HTMLInputElement>) => {
      if (typeof evento.getModifierState === "function") setMayusculas(evento.getModifierState("CapsLock"));
    };

    return (
      <div className="min-w-0">
        <div className="relative">
          <Input
            {...props}
            ref={asignar}
            type={visible ? "text" : "password"}
            disabled={disabled}
            className={cn("pr-10", className)}
            aria-describedby={mayusculas ? idAviso : props["aria-describedby"]}
            onKeyDown={(evento) => { leerMayusculas(evento); onKeyDown?.(evento); }}
            onKeyUp={(evento) => { leerMayusculas(evento); onKeyUp?.(evento); }}
            onBlur={(evento) => { setMayusculas(false); onBlur?.(evento); }}
          />
          <button
            type="button"
            onClick={() => setVisible((v) => !v)}
            disabled={disabled}
            aria-label={visible ? "Ocultar contraseña" : "Mostrar contraseña"}
            aria-pressed={visible}
            title={visible ? "Ocultar contraseña" : "Mostrar contraseña"}
            className="absolute inset-y-0 right-0 flex w-9 items-center justify-center rounded-r-md text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50"
          >
            {visible ? <EyeOff className="h-4 w-4" aria-hidden="true" /> : <Eye className="h-4 w-4" aria-hidden="true" />}
          </button>
        </div>
        {mayusculas && (
          <p id={idAviso} role="status" className="mt-1 text-[11px] text-muted-foreground">Bloq Mayús activado</p>
        )}
      </div>
    );
  },
);
CampoContrasena.displayName = "CampoContrasena";
