import { useEffect, type ComponentProps } from "react";
import { Toaster as Sonner, useSonner } from "sonner";
import { toast } from "@/lib/avisos";

type ToasterProps = ComponentProps<typeof Sonner>;

const Toaster = ({ className, toastOptions, ...props }: ToasterProps) => {
  const { toasts } = useSonner();
  const varios = toasts.length > 1;
  const inferior = varios ? "calc(var(--avisos-abajo, 1rem) + 2.5rem)" : "var(--avisos-abajo, 1rem)";

  useEffect(() => {
    const raiz = document.documentElement;
    let area: HTMLElement | null = null;

    function actualizar() {
      const siguiente = document.querySelector<HTMLElement>("[data-testid='area-trabajo']");
      if (siguiente !== area) {
        area = siguiente;
        medidas.disconnect();
        if (area) medidas.observe(area);
      }
      const rect = area?.getBoundingClientRect();
      const izquierda = rect && rect.width > 0 ? Math.max(16, rect.left + 16) : 16;
      let abajo = rect && rect.height > 0 ? Math.max(16, window.innerHeight - rect.bottom + 16) : 16;
      const barras = document.querySelectorAll<HTMLElement>("[data-testid='area-trabajo'] .sticky.bottom-4, [data-barra-fija-formulario]");
      for (const barra of barras) {
        const r = barra.getBoundingClientRect();
        if (r.width > 0 && r.height > 0 && r.top < window.innerHeight && r.bottom > window.innerHeight - 180) {
          abajo = Math.max(abajo, window.innerHeight - r.top + 8);
        }
      }
      raiz.style.setProperty("--avisos-izquierda", `${izquierda}px`);
      raiz.style.setProperty("--avisos-abajo", `${abajo}px`);
    }

    const medidas = new ResizeObserver(() => actualizar());
    const mutaciones = new MutationObserver(() => actualizar());
    mutaciones.observe(document.body, { childList: true, subtree: true });
    window.addEventListener("resize", actualizar);
    window.addEventListener("scroll", actualizar, true);
    actualizar();
    return () => {
      medidas.disconnect();
      mutaciones.disconnect();
      window.removeEventListener("resize", actualizar);
      window.removeEventListener("scroll", actualizar, true);
      raiz.style.removeProperty("--avisos-izquierda");
      raiz.style.removeProperty("--avisos-abajo");
    };
  }, []);

  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      document.querySelectorAll<HTMLElement>("[data-sonner-toast]").forEach((aviso) => {
        const error = aviso.getAttribute("data-type") === "error";
        aviso.setAttribute("role", error ? "alert" : "status");
        aviso.setAttribute("aria-live", error ? "assertive" : "polite");
        aviso.setAttribute("aria-atomic", "true");
      });
    });
    return () => cancelAnimationFrame(frame);
  }, [toasts]);

  return (
    <>
      <Sonner
        {...props}
        className={`toaster group avisos-globales ${className ?? ""}`}
        position="bottom-left"
        visibleToasts={3}
        closeButton
        offset={{ left: "var(--avisos-izquierda, 1rem)", bottom: inferior }}
        mobileOffset={{ left: 16, right: 16, bottom: inferior }}
        containerAriaLabel="Avisos"
        toastOptions={{
          ...toastOptions,
          closeButtonAriaLabel: "Cerrar aviso",
          classNames: {
            toast: "group toast group-[.toaster]:bg-background group-[.toaster]:text-foreground group-[.toaster]:border-border group-[.toaster]:shadow-lg",
            description: "group-[.toast]:text-muted-foreground",
            actionButton: "group-[.toast]:bg-primary group-[.toast]:text-primary-foreground",
            cancelButton: "group-[.toast]:bg-muted group-[.toast]:text-muted-foreground",
            ...toastOptions?.classNames,
          },
        }}
      />
      {varios ? (
        <button
          type="button"
          data-testid="cerrar-todos-avisos"
          className="avisos-cerrar-todos fixed z-40 rounded-md border bg-card px-3 py-1.5 text-xs font-medium text-card-foreground shadow-lg hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          style={{ left: "var(--avisos-izquierda, 1rem)", bottom: "var(--avisos-abajo, 1rem)" }}
          onClick={() => toast.dismiss()}
        >
          Cerrar todos
        </button>
      ) : null}
    </>
  );
};

export { Toaster };
