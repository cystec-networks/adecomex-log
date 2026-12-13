"use client";

import * as React from "react";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { X } from "lucide-react";

import { cn } from "@/lib/utils";

const Dialog = DialogPrimitive.Root;

const DialogTrigger = DialogPrimitive.Trigger;

const DialogPortal = DialogPrimitive.Portal;

const DialogClose = DialogPrimitive.Close;

const DialogOverlay = React.forwardRef<
  React.ElementRef<typeof DialogPrimitive.Overlay>,
  React.ComponentPropsWithoutRef<typeof DialogPrimitive.Overlay>
>(({ className, ...props }, ref) => (
  <DialogPrimitive.Overlay
    ref={ref}
    className={cn(
      "fixed inset-0 z-50 bg-black/80  data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0",
      className,
    )}
    {...props}
  />
));
DialogOverlay.displayName = DialogPrimitive.Overlay.displayName;

/**
 * Tope común: ningún cuadro es más alto que la ventana; si no cabe, se desplaza por dentro.
 * Los visores con altura propia (`h-[…]`) conservan exactamente sus clases.
 */
export const TOPE_ALTURA_DIALOGO = "max-h-[calc(100dvh-2rem)] overflow-y-auto";
export const tieneAlturaPropia = (className?: string) => /(^|\s)h-\[/.test(className ?? "");
export const tieneRellenoPropio = (className?: string) => /(^|\s)(?:[a-z]+:)?p[xytblr]?-/.test(className ?? "");

/**
 * Forma de cada cuadro:
 * - `auto` (por defecto): cabecera con título y «X» fija arriba, pie de botones fijo abajo y el resto se desplaza.
 * - `fijo`: lo mismo con `DialogBody` explícito (cuadros con disposición propia del cuerpo).
 * - `visor`: altura propia (`h-[…]`), conserva exactamente sus clases.
 * - `libre`: relleno propio; solo recibe el tope de altura (debe figurar entre los excluidos de la prueba de estructura).
 */
export type ModoDialogo = "auto" | "fijo" | "visor" | "libre";
export const modoDialogo = (className?: string, fijo = false): ModoDialogo =>
  fijo ? "fijo" : tieneAlturaPropia(className) ? "visor" : tieneRellenoPropio(className) ? "libre" : "auto";
const ModoDialogoContext = React.createContext<ModoDialogo | null>(null);

type DialogContentProps = React.ComponentPropsWithoutRef<typeof DialogPrimitive.Content> & {
  /** Título y botones fijos; el contenido va en `DialogBody` y se desplaza por dentro. */
  fijo?: boolean;
};

const DialogContent = React.forwardRef<
  React.ElementRef<typeof DialogPrimitive.Content>,
  DialogContentProps
>(({ className, children, fijo = false, ...props }, ref) => {
  const modo = modoDialogo(className, fijo);
  return (
  <DialogPortal>
    <DialogOverlay />
    <DialogPrimitive.Content
      ref={ref}
      data-slot="dialog-content"
      data-dialogo-fijo={fijo ? "" : undefined}
      data-dialogo-auto={modo === "auto" ? "" : undefined}
      data-dialogo-visor={modo === "visor" ? "" : undefined}
      data-dialogo-libre={modo === "libre" ? "" : undefined}
      className={cn(
        "fixed left-[50%] top-[50%] z-50 grid grid-cols-1 w-full max-w-lg translate-x-[-50%] translate-y-[-50%] gap-4 border bg-background p-6 shadow-lg duration-200 data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95 sm:rounded-lg",
        modo !== "visor" && TOPE_ALTURA_DIALOGO,
        fijo && "flex flex-col gap-0 overflow-hidden p-0",
        className,
      )}
      {...props}
    >
      <ModoDialogoContext.Provider value={modo}>{children}</ModoDialogoContext.Provider>
      {/* En la forma por defecto esta «X» sigue siendo la del teclado (última parada de Tab, como siempre); la visible va en la cabecera fija. */}
      <DialogPrimitive.Close data-slot="dialog-close" className="absolute right-4 top-4 rounded-sm opacity-70 ring-offset-background cursor-pointer transition-opacity hover:opacity-100 focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 disabled:pointer-events-none data-[state=open]:bg-accent data-[state=open]:text-muted-foreground">
        <X className="h-4 w-4" />
        <span className="sr-only">Close</span>
      </DialogPrimitive.Close>
    </DialogPrimitive.Content>
  </DialogPortal>
  );
});
DialogContent.displayName = DialogPrimitive.Content.displayName;

const DialogHeader = ({ className, children, ...props }: React.HTMLAttributes<HTMLDivElement>) => {
  const modo = React.useContext(ModoDialogoContext);
  return (
    <div data-slot="dialog-header" className={cn("flex flex-col space-y-1.5 text-center sm:text-left", className)} {...props}>
      {children}
      {modo === "auto" && (
        <DialogPrimitive.Close
          tabIndex={-1}
          aria-hidden
          data-slot="dialog-close-visible"
          className="absolute right-4 top-4 !mt-0 rounded-sm opacity-70 cursor-pointer transition-opacity hover:opacity-100"
        >
          <X className="h-4 w-4" />
        </DialogPrimitive.Close>
      )}
    </div>
  );
};
DialogHeader.displayName = "DialogHeader";

/** Zona del formulario en un cuadro `fijo`: única parte que se desplaza. */
const DialogBody = ({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) => (
  <div data-slot="dialog-body" className={cn("min-h-0 flex-1 overflow-y-auto px-6 py-4", className)} {...props} />
);
DialogBody.displayName = "DialogBody";

const DialogFooter = ({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) => (
  <div
    data-slot="dialog-footer"
    className={cn("flex flex-col-reverse sm:flex-row sm:justify-end sm:space-x-2", className)}
    {...props}
  />
);
DialogFooter.displayName = "DialogFooter";

const DialogTitle = React.forwardRef<
  React.ElementRef<typeof DialogPrimitive.Title>,
  React.ComponentPropsWithoutRef<typeof DialogPrimitive.Title>
>(({ className, ...props }, ref) => (
  <DialogPrimitive.Title
    ref={ref}
    className={cn("text-lg font-semibold leading-none tracking-tight", className)}
    {...props}
  />
));
DialogTitle.displayName = DialogPrimitive.Title.displayName;

const DialogDescription = React.forwardRef<
  React.ElementRef<typeof DialogPrimitive.Description>,
  React.ComponentPropsWithoutRef<typeof DialogPrimitive.Description>
>(({ className, ...props }, ref) => (
  <DialogPrimitive.Description
    ref={ref}
    className={cn("text-sm text-muted-foreground", className)}
    {...props}
  />
));
DialogDescription.displayName = DialogPrimitive.Description.displayName;

export {
  Dialog,
  DialogPortal,
  DialogOverlay,
  DialogTrigger,
  DialogClose,
  DialogContent,
  DialogHeader,
  DialogBody,
  DialogFooter,
  DialogTitle,
  DialogDescription,
};
