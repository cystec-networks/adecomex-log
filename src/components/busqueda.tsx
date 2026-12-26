import { forwardRef, useRef, type ComponentProps, type KeyboardEvent, type ReactNode } from "react";
import { Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { textoPegadoEnLinea } from "@/lib/busqueda-identificadores";

type SearchInputProps = Omit<ComponentProps<"input">, "className" | "onChange" | "type" | "value"> & {
  value: string;
  onValueChange: (value: string) => void;
  onClear?: () => void;
  className?: string;
  inputClassName?: string;
};

/** Búsqueda controlada: la «×» y Escape limpian sin quitar el foco del campo. */
export const SearchInput = forwardRef<HTMLInputElement, SearchInputProps>(function SearchInput(
  { value, onValueChange, onClear, className, inputClassName, onKeyDown, onPaste, disabled, ...props },
  forwardedRef,
) {
  const localRef = useRef<HTMLInputElement | null>(null);
  const setRef = (node: HTMLInputElement | null) => {
    localRef.current = node;
    if (typeof forwardedRef === "function") forwardedRef(node);
    else if (forwardedRef) forwardedRef.current = node;
  };
  const limpiar = () => {
    if (!value) return;
    onValueChange("");
    onClear?.();
    localRef.current?.focus();
  };
  const manejarTecla = (event: KeyboardEvent<HTMLInputElement>) => {
    onKeyDown?.(event);
    if (event.defaultPrevented || event.key !== "Escape" || !value) return;
    event.preventDefault();
    event.stopPropagation();
    limpiar();
  };

  return (
    <div className={cn("relative", className)}>
      <Search aria-hidden="true" className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
      <Input
        {...props}
        ref={setRef}
        type="text"
        role="searchbox"
        aria-label={props["aria-label"] ?? "Buscar"}
        value={value}
        disabled={disabled}
        onChange={(event) => onValueChange(event.target.value)}
        onKeyDown={manejarTecla}
        onPaste={(event) => {
          onPaste?.(event);
          const pegado = event.clipboardData.getData("text");
          // Un campo de una línea uniría los códigos; se conservan separados por comas.
          if (event.defaultPrevented || !/[\r\n]/.test(pegado)) return;
          event.preventDefault();
          const campo = event.currentTarget;
          const inicio = campo.selectionStart ?? value.length;
          const fin = campo.selectionEnd ?? value.length;
          onValueChange(value.slice(0, inicio) + textoPegadoEnLinea(pegado) + value.slice(fin));
        }}
        className={cn("pl-8 pr-8", inputClassName)}
      />
      {value.length > 0 && !disabled && (
        <button
          type="button"
          aria-label="Limpiar búsqueda"
          title="Limpiar búsqueda"
          className="absolute right-1.5 top-1/2 inline-flex size-6 -translate-y-1/2 items-center justify-center rounded-sm text-muted-foreground hover:bg-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          onMouseDown={(event) => event.preventDefault()}
          onClick={limpiar}
        >
          <span aria-hidden="true" className="text-lg leading-none">×</span>
        </button>
      )}
    </div>
  );
});

export function ListadoSinResultados({
  busqueda = "",
  filtrosActivos = false,
  onLimpiarBusqueda,
  onLimpiarFiltros,
  mensajeVacio,
  className,
}: {
  busqueda?: string;
  filtrosActivos?: boolean;
  onLimpiarBusqueda?: () => void;
  onLimpiarFiltros?: () => void;
  mensajeVacio: ReactNode;
  className?: string;
}) {
  const texto = busqueda.trim();
  if (!texto && !filtrosActivos) return <>{mensajeVacio}</>;
  return (
    <div role="status" className={cn("flex flex-col items-center justify-center gap-3 text-center", className)}>
      <p className="text-sm text-muted-foreground">
        {texto
          ? <>Ningún resultado para <strong className="font-medium text-foreground">“{texto}”</strong></>
          : "Ningún resultado con los filtros aplicados."}
      </p>
      <div className="flex flex-wrap items-center justify-center gap-2">
        {texto && onLimpiarBusqueda && (
          <Button type="button" variant="outline" size="sm" onClick={onLimpiarBusqueda}>Limpiar búsqueda</Button>
        )}
        {filtrosActivos && onLimpiarFiltros && (
          <Button type="button" variant="outline" size="sm" onClick={onLimpiarFiltros}>Limpiar filtros</Button>
        )}
      </div>
    </div>
  );
}
