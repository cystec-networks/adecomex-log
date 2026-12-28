import { createContext, useContext, type ComponentProps, type HTMLAttributes, type ReactNode } from "react";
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

/** Dentro de una tarjeta de campos: las piezas de campo comunes adoptan su estilo y su lectura. */
const ContextoTarjetaCampos = createContext<{ lectura: boolean } | null>(null);
export function useTarjetaCampos() { return useContext(ContextoTarjetaCampos); }
/** Clases de un campo de texto (etiqueta que puede partir línea) dentro de la tarjeta. */
export const CLASE_CAMPO_TEXTO = "tc-campo tc-campo-texto";

export function TarjetaCampos({ titulo, nota, columnas, pie, previo, encabezado, abierto = true, lectura = false, className, children, ...props }: {
  titulo: ReactNode;
  /** Nota o fórmula corta, en gris a la derecha del título. */
  nota?: ReactNode;
  /** Encabezado propio para conservar el plegado de cuadros existentes. */
  encabezado?: ReactNode;
  abierto?: boolean;
  /** Modo lectura: los valores se muestran como texto oscuro, sin aspecto de deshabilitado. */
  lectura?: boolean;
  /** Avisos sobre la cuadrícula. */
  previo?: ReactNode;
  /** Hasta 6 campos: divisores; más de 6: usar 4 columnas (4→2). */
  columnas: ColumnasTarjeta;
  /** Contenido bajo la cuadrícula (campos condicionales con su propia disposición). */
  pie?: ReactNode;
} & Omit<ComponentProps<typeof Card>, "title">) {
  return (
    <ContextoTarjetaCampos.Provider value={{ lectura }}>
    <Card className={cn("tarjeta-campos", className)} data-lectura={lectura ? "true" : "false"} {...props}>
      {encabezado ?? <CardHeader className="tc-encabezado border-b">
        <CardTitle className="tc-titulo">{titulo}</CardTitle>
        {nota ? <p className="tc-nota">{nota}</p> : null}
      </CardHeader>}
      {abierto && <CardContent className="tc-contenido">
        {previo}
        <div className="tc-cuadricula" data-columnas={columnas}>{children}</div>
        {pie}
      </CardContent>}
    </Card>
    </ContextoTarjetaCampos.Provider>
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

/** Subgrupo a todo el ancho con su propia cuadrícula (p. ej. «Datos SIGA»). */
export function SubgrupoTarjeta({ titulo, nota, columnas, children }: { titulo: ReactNode; nota?: ReactNode; columnas: ColumnasTarjeta; children: ReactNode }) {
  return (
    <div className="tc-ancho tc-subgrupo">
      <div className="tc-subtitulo">{titulo}{nota ? <span className="tc-nota">{nota}</span> : null}</div>
      <div className="tc-cuadricula" data-columnas={columnas}>{children}</div>
    </div>
  );
}

/** Fecha guardada (AAAA-MM-DD, con hora opcional) como día/mes/año para el modo lectura. */
export function fechaLectura(valor: unknown): string {
  const t = String(valor ?? "").trim();
  const m = /^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2}))?/.exec(t);
  if (!m) return t || "—";
  return `${m[3]}/${m[2]}/${m[1]}${m[4] ? ` ${m[4]}:${m[5]}` : ""}`;
}

/** Cantidad o importe guardado como texto para el modo lectura (miles con coma; `decimales` fija los decimales). */
export function numeroLectura(valor: unknown, decimales?: number): string {
  const t = String(valor ?? "").trim();
  if (!t) return "—";
  const n = Number(t);
  if (!Number.isFinite(n)) return t;
  return n.toLocaleString("en-US", decimales == null ? { maximumFractionDigits: 6 } : { minimumFractionDigits: decimales, maximumFractionDigits: decimales });
}
