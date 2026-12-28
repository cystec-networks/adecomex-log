import type { ComponentProps, HTMLAttributes, ReactNode } from "react";
import { Info, LockKeyhole } from "lucide-react";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";

/**
 * Estándar «Tarjeta de campos» (modelo: Valores CIF).
 * Título en mayúsculas pequeñas con nota o fórmula gris a la derecha y una cuadrícula
 * de columnas iguales que llena la tarjeta; baja por divisores (6→3→2, 4→2) según el
 * ancho de la propia tarjeta, así la disposición no depende del zoom.
 */
export type ColumnasTarjeta = 1 | 2 | 3 | 4 | 6;

export function TarjetaCampos({ titulo, nota, columnas, pie, encabezado, abierto = true, className, children, ...props }: {
  titulo: ReactNode;
  /** Nota o fórmula corta, en gris a la derecha del título. */
  nota?: ReactNode;
  /** Encabezado propio para conservar el plegado de cuadros existentes. */
  encabezado?: ReactNode;
  abierto?: boolean;
  /** Hasta 6 campos: divisores; más de 6: usar 4 columnas (4→2). */
  columnas: ColumnasTarjeta;
  /** Contenido bajo la cuadrícula (campos condicionales con su propia disposición). */
  pie?: ReactNode;
} & Omit<ComponentProps<typeof Card>, "title">) {
  return (
    <Card className={cn("tarjeta-campos", className)} {...props}>
      {encabezado ?? <CardHeader className="tc-encabezado border-b">
        <CardTitle className="tc-titulo">{titulo}</CardTitle>
        {nota ? <p className="tc-nota">{nota}</p> : null}
      </CardHeader>}
      {abierto && <CardContent className="tc-contenido">
        <div className="tc-cuadricula" data-columnas={columnas}>{children}</div>
        {pie}
      </CardContent>}
    </Card>
  );
}

/** Candado de valor calculado o bloqueado; va junto a la etiqueta o dentro del valor. */
export function CandadoCampo({ texto = "Calculado automáticamente" }: { texto?: string }) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span className="tc-icono" role="img" aria-label={texto} tabIndex={0}>
          <LockKeyhole className="h-3.5 w-3.5" aria-hidden="true" />
        </span>
      </TooltipTrigger>
      <TooltipContent>{texto}</TooltipContent>
    </Tooltip>
  );
}

/** Nota del campo: icono «i» con el texto al pasar el mouse o al enfocar. */
export function AyudaCampo({ nombre, children }: { nombre: string; children: ReactNode }) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <button type="button" className="tc-icono" aria-label={nombre}>
          <Info className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </TooltipTrigger>
      <TooltipContent>{children}</TooltipContent>
    </Tooltip>
  );
}

/**
 * Un campo: etiqueta de 12 px arriba y el control debajo, sin fila reservada para ayudas.
 * `numerico` alinea etiqueta y valor a la derecha (cantidades y dinero); el texto queda a la izquierda.
 * `total` lo lleva al final de la fila, a la derecha.
 */
export function CampoTarjeta({ etiqueta, numerico = false, total = false, iconos, className, children, ...props }: {
  etiqueta: ReactNode;
  numerico?: boolean;
  total?: boolean;
  /** Candado o «i», junto a la etiqueta. */
  iconos?: ReactNode;
} & HTMLAttributes<HTMLDivElement>) {
  return (
    <div className={cn("tc-campo", className)} data-alineacion={numerico ? "derecha" : "izquierda"} {...(total ? { "data-total": "true" } : {})} {...props}>
      <Label className="tc-etiqueta">{etiqueta}{iconos}</Label>
      {children}
    </div>
  );
}

/** Valor en modo lectura: texto oscuro normal, sin aspecto de campo deshabilitado. */
export function ValorLectura({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("tc-lectura", className)} {...props} />;
}

/** Valor calculado o bloqueado (fondo gris); `total` lo realza como resultado. */
export function ValorCalculado({ total = false, className, ...props }: { total?: boolean } & HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("tc-calculado", total && "tc-total", className)} {...props} />;
}
