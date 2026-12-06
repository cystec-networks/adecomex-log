import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { ComponentType, KeyboardEvent, PointerEvent } from "react";
import { createPortal } from "react-dom";
import { Link } from "@tanstack/react-router";
import { Pin } from "lucide-react";
import { Popover, PopoverAnchor, PopoverContent } from "@/components/ui/popover";
import { SidebarGroup, SidebarGroupContent, SidebarMenu, SidebarMenuButton, SidebarMenuItem, useSidebar } from "@/components/ui/sidebar";

export const ESPERA_APERTURA_MENU_FLOTANTE = 150;
export const TOLERANCIA_CIERRE_MENU_FLOTANTE = 300;

type OpcionModulo = {
  to: string;
  label: string;
  icon: ComponentType<{ className?: string }>;
  search?: Record<string, unknown>;
  seccion?: string;
};

type Modulo = {
  id: string;
  label: string;
  icon: ComponentType<{ className?: string }>;
  items: OpcionModulo[];
};

type Punto = { x: number; y: number };

export function SidebarModuloFlotante({
  grupo,
  activo,
  esOpcionActiva,
  ruta,
}: {
  grupo: Modulo;
  activo: boolean;
  esOpcionActiva: (opcion: OpcionModulo) => boolean;
  ruta: string;
}) {
  const { setOpen: setSidebarOpen } = useSidebar();
  const [abierto, setAbierto] = useState(false);
  const [fijado, setFijado] = useState(false);
  const [triangulo, setTriangulo] = useState<Punto[] | null>(null);
  const disparadorRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const aperturaRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const cierreRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const limpiarTemporizadores = useCallback(() => {
    if (aperturaRef.current) clearTimeout(aperturaRef.current);
    if (cierreRef.current) clearTimeout(cierreRef.current);
    aperturaRef.current = null;
    cierreRef.current = null;
  }, []);

  const cerrar = useCallback(() => {
    limpiarTemporizadores();
    setAbierto(false);
    setFijado(false);
    setTriangulo(null);
  }, [limpiarTemporizadores]);

  const fijarPanel = useCallback(() => {
    limpiarTemporizadores();
    setTriangulo(null);
    setFijado(true);
    setAbierto(true);
  }, [limpiarTemporizadores]);

  const programarApertura = useCallback((event: PointerEvent<HTMLElement>) => {
    if (event.pointerType !== "mouse" || abierto) return;
    limpiarTemporizadores();
    aperturaRef.current = setTimeout(() => {
      setFijado(false);
      setAbierto(true);
      aperturaRef.current = null;
    }, ESPERA_APERTURA_MENU_FLOTANTE);
  }, [abierto, limpiarTemporizadores]);

  const programarCierre = useCallback(() => {
    if (fijado) return;
    if (cierreRef.current) clearTimeout(cierreRef.current);
    cierreRef.current = setTimeout(() => {
      setAbierto(false);
      setTriangulo(null);
      cierreRef.current = null;
    }, TOLERANCIA_CIERRE_MENU_FLOTANTE);
  }, [fijado]);

  const actualizarTriangulo = useCallback((x: number, y: number) => {
    if (fijado) return;
    const panel = panelRef.current?.getBoundingClientRect();
    if (!panel || x > panel.left + 4) {
      setTriangulo(null);
      return;
    }
    setTriangulo([
      { x, y },
      { x: panel.left + 3, y: panel.top },
      { x: panel.left + 3, y: panel.bottom },
    ]);
  }, [fijado]);

  const salirHaciaPanel = useCallback((event: PointerEvent<HTMLElement>) => {
    if (event.pointerType !== "mouse") return;
    actualizarTriangulo(event.clientX, event.clientY);
    programarCierre();
  }, [actualizarTriangulo, programarCierre]);

  useEffect(() => limpiarTemporizadores, [limpiarTemporizadores]);
  useEffect(() => { cerrar(); }, [ruta, cerrar]);

  useEffect(() => {
    if (!abierto) return;
    const observador = new MutationObserver(() => {
      if (document.querySelector('[role="dialog"][data-state="open"]:not(.sidebar-modulo-flotante), [role="alertdialog"][data-state="open"], dialog[open]')) cerrar();
    });
    observador.observe(document.body, { childList: true, subtree: true });
    return () => observador.disconnect();
  }, [abierto, cerrar]);

  const secciones = useMemo(() => {
    const agrupadas = new Map<string, OpcionModulo[]>();
    for (const opcion of grupo.items) {
      const seccion = opcion.seccion ?? "Opciones";
      agrupadas.set(seccion, [...(agrupadas.get(seccion) ?? []), opcion]);
    }
    return Array.from(agrupadas, ([titulo, opciones]) => ({ titulo, opciones }));
  }, [grupo.items]);

  const moverFoco = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === "Escape" || event.key === "ArrowLeft") {
      event.preventDefault();
      cerrar();
      disparadorRef.current?.focus();
      return;
    }
    if (!["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key)) return;
    const opciones = Array.from(panelRef.current?.querySelectorAll<HTMLAnchorElement>("[data-menu-opcion]") ?? []);
    if (opciones.length === 0) return;
    event.preventDefault();
    const actual = opciones.indexOf(document.activeElement as HTMLAnchorElement);
    const siguiente = event.key === "Home" ? 0
      : event.key === "End" ? opciones.length - 1
        : event.key === "ArrowDown" ? (actual + 1 + opciones.length) % opciones.length
          : (actual - 1 + opciones.length) % opciones.length;
    opciones[siguiente]?.focus();
  };

  return <>
    <Popover open={abierto} onOpenChange={nuevo => { if (!nuevo) cerrar(); }}>
      <SidebarGroup>
        <SidebarGroupContent>
          <SidebarMenu>
            <SidebarMenuItem>
              <PopoverAnchor asChild>
                <SidebarMenuButton
                  ref={disparadorRef}
                  isActive={activo}
                  tooltip={{ children: grupo.label, hidden: abierto }}
                  aria-label={`${grupo.label}: abrir opciones`}
                  aria-haspopup="true"
                  aria-expanded={abierto}
                  data-modulo-flotante={grupo.id}
                  onClick={fijarPanel}
                  onPointerEnter={programarApertura}
                  onPointerLeave={salirHaciaPanel}
                  onKeyDown={event => {
                    if (["ArrowDown", "ArrowUp", "ArrowRight"].includes(event.key)) {
                      event.preventDefault();
                      fijarPanel();
                    }
                  }}
                >
                  <grupo.icon className="h-4 w-4" />
                </SidebarMenuButton>
              </PopoverAnchor>
            </SidebarMenuItem>
          </SidebarMenu>
        </SidebarGroupContent>
      </SidebarGroup>
      <PopoverContent
        ref={panelRef}
        side="right"
        align="start"
        sideOffset={7}
        collisionPadding={8}
        className="sidebar-modulo-flotante w-[17.5rem] max-h-[calc(100dvh-1rem)] overflow-y-auto p-0"
        onOpenAutoFocus={event => {
          event.preventDefault();
          if (fijado) requestAnimationFrame(() => panelRef.current?.querySelector<HTMLAnchorElement>("[data-menu-opcion]")?.focus());
        }}
        onCloseAutoFocus={event => event.preventDefault()}
        onPointerDownOutside={event => {
          if (disparadorRef.current?.contains(event.target as Node)) event.preventDefault();
        }}
        onPointerEnter={event => {
          if (event.pointerType === "mouse") {
            limpiarTemporizadores();
            setTriangulo(null);
          }
        }}
        onPointerLeave={salirHaciaPanel}
        onKeyDown={moverFoco}
      >
        <div className="sticky top-0 z-10 flex min-h-10 flex-wrap items-center justify-between gap-x-2 gap-y-0.5 border-b bg-popover px-3 py-1.5">
          <div className="flex min-w-0 items-center gap-2 font-semibold">
            <grupo.icon className="size-4 shrink-0" />
            <span className="whitespace-nowrap">{grupo.label}</span>
          </div>
          <button
            type="button"
            className="ml-auto flex shrink-0 items-center gap-1 rounded px-1 py-1 text-[11px] text-muted-foreground outline-none hover:bg-accent hover:text-accent-foreground focus-visible:ring-2 focus-visible:ring-ring"
            onClick={() => {
              cerrar();
              setSidebarOpen(true);
            }}
          >
            <Pin className="size-3" />
            Fijar menú abierto
          </button>
        </div>
        <nav aria-label={`Opciones de ${grupo.label}`} className="p-1.5">
          {secciones.map(seccion => <div key={seccion.titulo} className="pb-1 last:pb-0">
            <div className="px-2 pb-1 pt-1.5 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
              {seccion.titulo}
            </div>
            <ul className="space-y-0.5">
              {seccion.opciones.map(opcion => {
                const opcionActiva = esOpcionActiva(opcion);
                return <li key={`${opcion.to}-${opcion.label}`}>
                  <Link
                    to={opcion.to}
                    search={opcion.search as any}
                    data-menu-opcion
                    aria-current={opcionActiva ? "page" : undefined}
                    title={opcion.label}
                    onClick={cerrar}
                    className="flex min-h-[var(--control-interfaz,2rem)] items-center gap-2 rounded px-2 py-1 leading-4 outline-none hover:bg-accent hover:text-accent-foreground focus-visible:ring-2 focus-visible:ring-ring aria-[current=page]:bg-sidebar-accent aria-[current=page]:font-medium aria-[current=page]:text-sidebar-accent-foreground"
                  >
                    <opcion.icon className="size-4 shrink-0" />
                    <span>{opcion.label}</span>
                  </Link>
                </li>;
              })}
            </ul>
          </div>)}
        </nav>
      </PopoverContent>
    </Popover>
    {abierto && triangulo && !fijado ? createPortal(
      <svg className="pointer-events-none fixed inset-0 z-40 size-full" aria-hidden="true">
        <polygon
          points={triangulo.map(punto => `${punto.x},${punto.y}`).join(" ")}
          fill="transparent"
          className="pointer-events-auto"
          onPointerEnter={limpiarTemporizadores}
          onPointerMove={event => actualizarTriangulo(event.clientX, event.clientY)}
          onPointerLeave={event => {
            actualizarTriangulo(event.clientX, event.clientY);
            programarCierre();
          }}
        />
      </svg>,
      document.body,
    ) : null}
  </>;
}
