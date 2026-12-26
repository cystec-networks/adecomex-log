import { Link, useRouterState, useNavigate } from "@tanstack/react-router";
import {
  FolderKanban, Users, UserCog, LogOut, Home,
  PackageOpen, PackageCheck, Sparkles, Trash2, FileCheck2, Truck,
  ChevronDown, Wrench, FileText, Bot, LayoutDashboard, BarChart3, Library, Settings, Newspaper, BookMarked, Gauge, History,
  DollarSign, PiggyBank, Shield, Receipt, ClipboardList, FileBarChart2, Wallet,
  GraduationCap, BookOpen, UserPlus, ClipboardCheck,
  Briefcase, IdCard, HandCoins,
  Scale, FileSpreadsheet, Warehouse, Boxes, Landmark, Calculator, Ship, Plus, DatabaseBackup,


} from "lucide-react";
import type { AppRole } from "@/lib/auth-hooks";
import { NotificationsBell } from "@/components/notifications-bell";
import { GlobalSearch } from "@/components/global-search";
import {
  Sidebar, SidebarContent, SidebarGroup, SidebarGroupContent, SidebarGroupLabel,
  SidebarMenu, SidebarMenuButton, SidebarMenuItem,
  SidebarProvider, SidebarTrigger,
  SidebarHeader, SidebarFooter, useSidebar,
} from "@/components/ui/sidebar";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { useMyProfile, useMyRoles, ROLE_LABELS } from "@/lib/auth-hooks";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import type { ReactNode, ComponentType } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "@/lib/avisos";
import { useEffect, useState } from "react";
import { AdecomexFlowLogo } from "@/components/adecomex-flow-logo";
import { AsistenteVirtual } from "@/components/asistente-virtual";
import { AgenteAjustes } from "@/components/agente-ajustes";
import { cerrarSesionManual } from "@/lib/sesion-verificacion";
import { useListadoExpedientesPreview } from "@/components/use-listado-expedientes-preview";
import { useInterfazEscritorioPreview } from "@/components/use-interfaz-escritorio-preview";
import { TamanoInterfazControl } from "@/components/tamano-interfaz-control";
import { SidebarModuloFlotante } from "@/components/sidebar-modulo-flotante";
import { ANCHO_MENU_FIJO, ANCHO_MINIMO_ESCRITORIO } from "@/lib/interfaz-escritorio-vista-previa";
import { MarcoComunProvider, useMarcoComunPreview } from "@/components/marco-comun";

type SubItem = {
  to: string;
  label: string;
  icon: ComponentType<{ className?: string }>;
  search?: Record<string, unknown>;
  seccion?: string;
  match?: (pathname: string, search: Record<string, unknown>) => boolean;
  adminOnly?: boolean;
  roles?: AppRole[]; // if set, requires user to have at least one of these
};

type Group = {
  id: string;
  label: string;
  icon: ComponentType<{ className?: string }>;
  items: SubItem[];
  adminOnly?: boolean;
  roles?: AppRole[];
};

type SimpleItem = {
  id: string;
  to: string;
  label: string;
  icon: ComponentType<{ className?: string }>;
  search?: Record<string, unknown>;
  match?: (pathname: string, search: Record<string, unknown>) => boolean;
  adminOnly?: boolean;
  roles?: AppRole[];
};

type MenuEntry =
  | { type: "group"; data: Group }
  | { type: "simple"; data: SimpleItem };

const GROUPS: Group[] = [
  {
    id: "comercial",
    label: "COMERCIAL",
    icon: FileSpreadsheet,
    items: [
      { to: "/cotizaciones", label: "Cotizaciones de Compras", icon: FileSpreadsheet,
        match: (p) => p === "/cotizaciones" || (p.startsWith("/cotizaciones/") && p !== "/cotizaciones/calculadora") },
      { to: "/ordenes", label: "Órdenes de Compras", icon: ClipboardList,
        match: (p) => p === "/ordenes" || p.startsWith("/ordenes/") },
      { to: "/permisos", label: "Permisos VUCE", icon: FileCheck2,
        match: (p) => p === "/permisos" || p.startsWith("/permisos/") },
      { to: "/cotizaciones/calculadora", label: "Calculadora Rápida", icon: Calculator },
      { to: "/copiloto", label: "Copiloto IA", icon: Bot,
        match: (p) => p.startsWith("/copiloto") },
      { to: "/consulta-arancelaria", label: "Consulta Arancelaria", icon: BookOpen,
        match: (p) => p === "/consulta-arancelaria" },
    ],
  },


  {
    id: "logistica",
    label: "LOGÍSTICA",
    icon: Ship,
    items: [
      { to: "/logistica/nuevo", label: "Nueva Operación", icon: Plus,
        roles: ["admin", "logistica"], match: (p) => p === "/logistica/nuevo" },
      { to: "/logistica", label: "Operaciones", icon: Ship,
        match: (p) => (p === "/logistica" || p.startsWith("/logistica/")) && p !== "/logistica/nuevo" },
    ],
  },
  {
    id: "expedientes",
    label: "EMBARQUES",
    icon: FolderKanban,
    items: [
      { to: "/expedientes/nuevo", label: "Nuevo Expediente", icon: FileText,
        match: (p) => p === "/expedientes/nuevo" },
      { to: "/expedientes", label: "Expedientes", icon: FolderKanban,
        match: (p, s) => (p === "/expedientes" || p.startsWith("/expedientes/")) && !s?.tipo && p !== "/expedientes/papelera" && p !== "/expedientes/dashboard" && p !== "/expedientes/ocr" && p !== "/expedientes/nuevo" },
      { to: "/expedientes", search: { tipo: "importacion" }, label: "Importaciones", icon: PackageOpen,
        match: (p, s) => p.startsWith("/expedientes") && s?.tipo === "importacion" },
      { to: "/expedientes", search: { tipo: "exportacion" }, label: "Exportaciones", icon: PackageCheck,
        match: (p, s) => p.startsWith("/expedientes") && s?.tipo === "exportacion" },
      { to: "/expedientes/dashboard", label: "Dashboard", icon: LayoutDashboard,
        match: (p) => p === "/expedientes/dashboard" },
    ],
  },
  {
    id: "transporte",
    label: "TRANSPORTES",
    icon: Truck,
    items: [
      { to: "/admin/solicitudes-pago-transporte", label: "Solicitudes de Pago", icon: Receipt,
        roles: ["admin", "transporte"],
        match: (p) => p.startsWith("/admin/solicitudes-pago-transporte") },
      { to: "/transportes", label: "Transportes", icon: Truck,
        match: (p) => (p === "/transportes" || p.startsWith("/transportes/")) && p !== "/transportes/dashboard" },

      { to: "/transportes/dashboard", label: "Dashboard", icon: LayoutDashboard,
        match: (p) => p === "/transportes/dashboard" },
    ],
  },
  {
    id: "administracion",
    label: "ADMINISTRACIÓN",
    icon: Shield,
    roles: ["admin", "contabilidad", "finanzas", "rrhh", "operaciones", "transporte"],
    items: [
      { to: "/admin/usuarios", label: "Usuarios y roles", icon: UserCog, adminOnly: true,
        match: (p) => p.startsWith("/admin/usuarios") },
      { to: "/admin/accesos-clientes", label: "Accesos de clientes", icon: UserCog, adminOnly: true,
        match: (p) => p.startsWith("/admin/accesos-clientes") },
      { to: "/clientes", label: "Clientes", icon: Users,
        match: (p) => p === "/clientes" || p.startsWith("/clientes/") },
      { to: "/rrhh/empleados", label: "Empleados", icon: IdCard, roles: ["admin","rrhh"],
        match: (p) => p.startsWith("/rrhh/empleados") },
      { to: "/legal/documentos", label: "Documentos Legales", icon: Scale, adminOnly: true,
        match: (p) => p.startsWith("/legal/documentos") },
      { to: "/admin/catalogos", label: "Catálogos DGA", icon: Library, adminOnly: true,
        match: (p) => p.startsWith("/admin/catalogos") && !p.startsWith("/admin/catalogo-productos-dga") },
      { to: "/admin/catalogo-viajes-transporte", label: "Catálogo de Viajes", icon: Truck,
        roles: ["admin", "transporte"],
        match: (p) => p.startsWith("/admin/catalogo-viajes-transporte") },
      { to: "/admin/catalogo-productos-dga", label: "Productos DGA (histórico)", icon: Library, adminOnly: true,
        match: (p) => p.startsWith("/admin/catalogo-productos-dga") },

      { to: "/admin/plantillas-documentos", label: "Plantillas de Documentos", icon: FileText,
        roles: ["admin", "operaciones"],
        match: (p) => p.startsWith("/admin/plantillas-documentos") },
      { to: "/reportes", label: "Reportes", icon: BarChart3,
        match: (p) => p === "/reportes" || p.startsWith("/reportes/") },
      { to: "/admin/novedades", label: "Novedades comercio exterior", icon: Newspaper, adminOnly: true,
        match: (p) => p.startsWith("/admin/novedades") },
      { to: "/admin/base-normativa", label: "Base normativa", icon: BookMarked, adminOnly: true,
        match: (p) => p.startsWith("/admin/base-normativa") },
      { to: "/admin/consumo-ia", label: "Consumo de IA", icon: Gauge, adminOnly: true,
        match: (p) => p.startsWith("/admin/consumo-ia") },
      { to: "/admin/hitos-retroactivos", label: "Hitos retroactivos", icon: History, adminOnly: true,
        match: (p) => p.startsWith("/admin/hitos-retroactivos") },
      { to: "/admin/configuracion", label: "Configuración", icon: Settings, adminOnly: true,
        match: (p) => p.startsWith("/admin/configuracion") },
      { to: "/admin/respaldo-datos", label: "Respaldo de Datos", icon: DatabaseBackup, adminOnly: true,
        match: (p) => p.startsWith("/admin/respaldo-datos") },
      { to: "/admin/archivos-sin-uso", label: "Archivos sin uso", icon: Trash2, adminOnly: true,
        match: (p) => p.startsWith("/admin/archivos-sin-uso") },
      { to: "/expedientes/papelera", label: "Papelera", icon: Trash2, adminOnly: true,
        match: (p) => p === "/expedientes/papelera" },
    ],
  },
  {
    id: "academia",
    label: "ACADEMIA",
    icon: GraduationCap,
    roles: ["admin", "academia"],
    items: [
      { to: "/academia/programas", label: "Programas", icon: BookOpen, roles: ["admin","academia"],
        match: (p) => p.startsWith("/academia/programas") },
      { to: "/academia/estudiantes", label: "Estudiantes", icon: UserPlus, roles: ["admin","academia"],
        match: (p) => p.startsWith("/academia/estudiantes") },
      { to: "/academia/inscripciones", label: "Inscripciones", icon: ClipboardCheck, roles: ["admin","academia"],
        match: (p) => p.startsWith("/academia/inscripciones") },
      { to: "/academia/accesos-estudiantes", label: "Accesos de estudiantes", icon: UserCog, roles: ["admin","academia"],
        match: (p) => p.startsWith("/academia/accesos-estudiantes") },
    ],
  },
  {
    id: "finanzas",
    label: "FINANZAS",
    icon: DollarSign,
    roles: ["admin", "finanzas", "contabilidad"],
    items: [
      { to: "/admin/dashboard-financiero", label: "Dashboard Financiero", icon: PiggyBank, roles: ["admin","contabilidad"],
        match: (p) => p.startsWith("/admin/dashboard-financiero") },
      { to: "/admin/cotizaciones-servicios", label: "Cotizaciones de Servicios", icon: FileSpreadsheet, roles: ["admin","finanzas","contabilidad"],
        match: (p) => p.startsWith("/admin/cotizaciones-servicios") },
      { to: "/admin/facturacion", label: "Facturación (e-CF)", icon: Receipt, roles: ["admin","contabilidad"],
        match: (p) => p === "/admin/facturacion" || (p.startsWith("/admin/facturacion") && !p.includes("/pendientes") && !p.includes("/papelera")) },
      { to: "/admin/facturacion/pendientes", label: "Pendientes de vincular", icon: ClipboardList, roles: ["admin","contabilidad"],
        match: (p) => p.startsWith("/admin/facturacion/pendientes") },



      { to: "/admin/solicitudes-pago-transferencia", label: "Pagos por Transferencia", icon: Landmark,
        roles: ["admin","finanzas","contabilidad"],
        match: (p) => p.startsWith("/admin/solicitudes-pago-transferencia") },
      { to: "/admin/registro-diario", label: "Registro de Diario", icon: ClipboardList,
        roles: ["admin","finanzas","contabilidad"],
        match: (p) => p.startsWith("/admin/registro-diario") },
      { to: "/admin/gastos-operativos", label: "Gastos Operativos", icon: DollarSign, roles: ["admin","contabilidad"],
        match: (p) => p.startsWith("/admin/gastos-operativos") },
      { to: "/admin/reembolsos", label: "Reembolsos de Gastos", icon: HandCoins, roles: ["admin","finanzas","contabilidad"],
        match: (p) => p.startsWith("/admin/reembolsos") },
      { to: "/admin/honorarios-terceros", label: "Honorarios de Terceros", icon: HandCoins, roles: ["admin","finanzas","contabilidad"],
        match: (p) => p.startsWith("/admin/honorarios-terceros") },
      { to: "/admin/cuentas-por-pagar", label: "Cuentas por Pagar", icon: Wallet, roles: ["admin","finanzas"],
        match: (p) => p.startsWith("/admin/cuentas-por-pagar") },
      { to: "/admin/cuentas-por-cobrar", label: "Cuentas por Cobrar", icon: HandCoins, roles: ["admin","contabilidad"],
        match: (p) => p.startsWith("/admin/cuentas-por-cobrar") },
      { to: "/admin/reportes-fiscales", label: "Reportes Fiscales DGII", icon: FileBarChart2, roles: ["admin","finanzas"],
        match: (p) => p.startsWith("/admin/reportes-fiscales") },
      { to: "/admin/conciliacion-bancaria", label: "Conciliación Bancaria", icon: Landmark, roles: ["admin","finanzas","contabilidad"],
        match: (p) => p.startsWith("/admin/conciliacion-bancaria") },

      { to: "/rrhh/prestamos", label: "Préstamos", icon: HandCoins, roles: ["admin","finanzas"],
        match: (p) => p === "/rrhh/prestamos" || p.startsWith("/rrhh/prestamos/") },
      { to: "/rrhh/prestamos-terceros", label: "Préstamos a Terceros", icon: HandCoins, roles: ["admin","finanzas"],
        match: (p) => p.startsWith("/rrhh/prestamos-terceros") },
    ],
  },
  {
    id: "almacen",
    label: "ALMACÉN",
    icon: Warehouse,
    items: [
      { to: "/almacen", label: "Existencias", icon: Boxes,
        match: (p) => p === "/almacen" || p.startsWith("/almacen/") },
      { to: "/almacenes", label: "Almacenes", icon: Warehouse,
        match: (p) => p === "/almacenes" || p.startsWith("/almacenes/") },
    ],
  },
];


const SIMPLE_ITEMS: SimpleItem[] = [];

// Presentation-only headings for the collapsed flyout; indexes refer to the complete GROUPS arrays above.
const SECCIONES_PANEL: Record<string, readonly string[]> = {
  comercial: ["Compras", "Compras", "Herramientas", "Herramientas", "Herramientas", "Herramientas"],
  logistica: ["Operación", "Operación"],
  expedientes: ["Gestión", "Gestión", "Por tipo", "Por tipo", "Análisis"],
  transporte: ["Gestión", "Gestión", "Análisis"],
  administracion: [
    "Personas y clientes", "Personas y clientes", "Personas y clientes", "Personas y clientes",
    "Catálogos y documentos", "Catálogos y documentos", "Catálogos y documentos", "Catálogos y documentos", "Catálogos y documentos",
    "Información y sistema", "Información y sistema", "Información y sistema", "Información y sistema", "Información y sistema",
    "Información y sistema", "Información y sistema", "Información y sistema", "Información y sistema",
  ],
  academia: ["Gestión académica", "Gestión académica", "Gestión académica", "Accesos"],
  finanzas: [
    "Facturación y cobros", "Facturación y cobros", "Facturación y cobros", "Facturación y cobros",
    "Pagos y gastos", "Pagos y gastos", "Pagos y gastos", "Pagos y gastos", "Pagos y gastos", "Pagos y gastos",
    "Facturación y cobros", "Fiscal y bancos", "Fiscal y bancos", "Préstamos", "Préstamos",
  ],
  almacen: ["Inventario", "Inventario"],
};

function AppSidebarInner() {
  const pathname = useRouterState({ select: (r) => r.location.pathname });
  const search = useRouterState({ select: (r) => (r.location.search as any) ?? {} }) as unknown as Record<string, unknown>;
  const { state } = useSidebar();
  const collapsed = state === "collapsed";
  const { data: profile } = useMyProfile();
  const { data: roles } = useMyRoles();
  const interfaz = useInterfazEscritorioPreview(false);
  const isAdmin = roles?.includes("admin");
  const rolesSet = new Set<AppRole>((roles ?? []) as AppRole[]);

  const canSee = (it: { adminOnly?: boolean; roles?: AppRole[] }) => {
    if (it.adminOnly) return !!isAdmin;
    if (it.roles && it.roles.length > 0) return it.roles.some((r) => rolesSet.has(r));
    return true;
  };

  const visibleGroups = GROUPS.filter(canSee).map((g) => ({
    ...g,
    items: g.items
      .map((item, indice) => ({ ...item, seccion: SECCIONES_PANEL[g.id]?.[indice] ?? "Opciones" }))
      .filter(canSee),
  })).filter((g) => g.items.length > 0);

  const visibleSimpleItems = SIMPLE_ITEMS.filter(canSee);

  const isItemActive = (it: SubItem | SimpleItem) =>
    it.match ? it.match(pathname, search) : pathname === it.to;

  const groupHasActive = (g: Group) => g.items.some(isItemActive);

  const [openMap, setOpenMap] = useState<Record<string, boolean>>(() =>
    Object.fromEntries(visibleGroups.map((g) => [g.id, groupHasActive(g)])),
  );

  // Auto-expand group when navigating to one of its routes
  useEffect(() => {
    setOpenMap((prev) => {
      const next = { ...prev };
      for (const g of visibleGroups) {
        if (groupHasActive(g)) next[g.id] = true;
      }
      return next;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname, JSON.stringify(search)]);

  return (
    <Sidebar collapsible="icon">
      <SidebarHeader className="app-sidebar-logo border-b border-sidebar-border">
        <div className={collapsed ? "flex justify-center px-1 py-3" : "px-3 py-3"}>
          <AdecomexFlowLogo
            compact={collapsed}
            wordmarkOnly={!collapsed}
            className={collapsed ? "h-10 w-10" : "h-16 w-full p-2"}
            markClassName={collapsed ? "h-8 w-8" : "h-full w-full"}
          />
        </div>
      </SidebarHeader>

      <SidebarContent>
        {!collapsed && (
          <SidebarGroup>
            <SidebarGroupLabel className="text-[10px] uppercase tracking-widest text-sidebar-foreground/50 font-semibold mt-1">
              Operaciones
            </SidebarGroupLabel>
          </SidebarGroup>
        )}

        {/* Inicio / Bienvenida (siempre visible, antes del Panel) */}
        {renderSimpleItem({ id: "inicio", to: "/bienvenida", label: "Inicio", icon: Home,
          match: (p) => p === "/bienvenida" })}

        {/* Dashboard (item simple, primero) */}
        {renderSimpleItem({ id: "dashboard", to: "/dashboard", label: "Panel de Control", icon: LayoutDashboard,
          match: (p) => p === "/dashboard" })}

        {/* Comercial group (Cotizaciones → Órdenes) */}
        {renderGroup(visibleGroups.find((g) => g.id === "comercial")!)}

        {/* Logística group */}
        {renderGroup(visibleGroups.find((g) => g.id === "logistica")!)}

        {/* Expedientes group */}
        {renderGroup(visibleGroups.find((g) => g.id === "expedientes")!)}

        {/* Transportes group */}
        {renderGroup(visibleGroups.find((g) => g.id === "transporte")!)}

        {/* Almacén group */}
        {renderGroup(visibleGroups.find((g) => g.id === "almacen")!)}

        {/* Finanzas group */}
        {renderGroup(visibleGroups.find((g) => g.id === "finanzas")!)}

        {/* Academia group */}
        {renderGroup(visibleGroups.find((g) => g.id === "academia")!)}

        {/* Administración group */}
        {renderGroup(visibleGroups.find((g) => g.id === "administracion")!)}

        {/* Simple items */}
        {visibleSimpleItems.map((it) => renderSimpleItem(it))}
      </SidebarContent>

      <SidebarFooter className="border-t border-sidebar-border">
        <Link to="/mi-cuenta" className="flex items-center gap-2 p-2 rounded-md hover:bg-sidebar-accent/60 transition-colors" title="Mi cuenta">
          <Avatar className="h-8 w-8">
            <AvatarFallback className="bg-sidebar-accent text-sidebar-accent-foreground text-xs">
              {(profile?.nombre ?? "?").slice(0, 2).toUpperCase()}
            </AvatarFallback>
          </Avatar>
          {!collapsed && (
            <div className="min-w-0 flex-1">
              <div className="text-sm text-sidebar-foreground truncate">{profile?.nombre ?? "Usuario"}</div>
              <div className="flex flex-wrap gap-1 mt-0.5">
                {(roles ?? []).slice(0, 2).map((r) => (
                  <Badge key={r} variant="outline" className="text-[10px] border-sidebar-border text-sidebar-foreground/80">
                    {ROLE_LABELS[r]}
                  </Badge>
                ))}
              </div>
              <div className="text-[10px] text-sidebar-foreground/50 mt-0.5">Mi cuenta · cambiar contraseña</div>
            </div>
          )}
        </Link>
      </SidebarFooter>

    </Sidebar>
  );

  function renderGroup(g: Group | undefined) {
    if (!g) return null;
    const open = openMap[g.id] ?? false;
    const hasActive = groupHasActive(g);

    if (collapsed && interfaz.activa && interfaz.modo === "escritorio" && interfaz.menuFlotante) {
      return <SidebarModuloFlotante
        key={g.id}
        grupo={g}
        activo={hasActive}
        esOpcionActiva={isItemActive}
        ruta={`${pathname}?${JSON.stringify(search)}`}
      />;
    }

    if (collapsed) {
      const first = g.items[0];
      return (
        <SidebarGroup key={g.id}>
          <SidebarGroupContent>
            <SidebarMenu>
              <SidebarMenuItem>
                <SidebarMenuButton asChild isActive={hasActive} tooltip={g.label}>
                  <Link to={first.to} search={first.search as any} className="flex items-center gap-2">
                    <g.icon className="h-4 w-4" />
                  </Link>
                </SidebarMenuButton>
              </SidebarMenuItem>
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      );
    }

    return (
      <Collapsible
        key={g.id}
        open={open}
        onOpenChange={(v) => setOpenMap((prev) => ({ ...prev, [g.id]: v }))}
        asChild
      >
        <SidebarGroup>
          <CollapsibleTrigger asChild>
            <SidebarGroupLabel
              className="group/label cursor-pointer flex items-center justify-between hover:text-sidebar-foreground transition-colors"
            >
              <span className="flex items-center gap-2">
                <g.icon className="h-3.5 w-3.5" />
                {g.label}
              </span>
              <ChevronDown
                className={`h-3.5 w-3.5 transition-transform duration-200 ${open ? "rotate-180" : ""}`}
              />
            </SidebarGroupLabel>
          </CollapsibleTrigger>
          <CollapsibleContent className="overflow-hidden data-[state=closed]:animate-accordion-up data-[state=open]:animate-accordion-down">
            <SidebarGroupContent>
              <SidebarMenu>
                {g.items.map((it) => {
                  const active = isItemActive(it);
                  return (
                    <SidebarMenuItem key={`${it.to}-${it.label}`}>
                      <SidebarMenuButton asChild isActive={active}>
                        <Link to={it.to} search={it.search as any} className="flex items-center gap-2">
                          <it.icon className="h-4 w-4" />
                          <span>{it.label}</span>
                        </Link>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  );
                })}
              </SidebarMenu>
            </SidebarGroupContent>
          </CollapsibleContent>
        </SidebarGroup>
      </Collapsible>
    );
  }

  function renderSimpleItem(it: SimpleItem | undefined) {
    if (!it) return null;
    const active = isItemActive(it);

    return (
      <SidebarGroup key={it.id}>
        <SidebarGroupContent>
          <SidebarMenu>
            <SidebarMenuItem>
              <SidebarMenuButton asChild isActive={active} tooltip={it.label}>
                <Link to={it.to} search={it.search as any} className="flex items-center gap-2">
                  <it.icon className="h-4 w-4" />
                  {!collapsed && <span>{it.label}</span>}
                </Link>
              </SidebarMenuButton>
            </SidebarMenuItem>
          </SidebarMenu>
        </SidebarGroupContent>
      </SidebarGroup>
    );
  }
}

export function AppShell({ children }: { children: ReactNode }) {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const pathname = useRouterState({ select: (r) => r.location.pathname });
  const listadoPreview = useListadoExpedientesPreview();
  const interfaz = useInterfazEscritorioPreview();
  const listadoCompacto = (pathname === "/expedientes" || pathname === "/expedientes/") && listadoPreview.activa;
  const escritorioFijo = interfaz.activa && interfaz.modo === "escritorio";
  const marco = useMarcoComunPreview(escritorioFijo);
  // Below ANCHO_MENU_FIJO the sidebar stays as icons; opening it overlays content instead of pushing it.
  const [estrecho, setEstrecho] = useState(false);
  const [abiertoSobre, setAbiertoSobre] = useState(false);
  useEffect(() => {
    const consulta = window.matchMedia(`(max-width: ${ANCHO_MENU_FIJO - 0.02}px)`);
    const actualizar = () => { setEstrecho(consulta.matches); setAbiertoSobre(false); };
    actualizar();
    consulta.addEventListener("change", actualizar);
    return () => consulta.removeEventListener("change", actualizar);
  }, []);
  useEffect(() => { setAbiertoSobre(false); }, [pathname]);
  const menuSobre = escritorioFijo && estrecho;
  const estiloBarra = escritorioFijo
    ? interfaz.tamano === "compacta" ? listadoCompacto ? "h-8 gap-2 px-3" : "h-10 gap-2 px-3" : interfaz.tamano === "normal" ? "h-12 gap-2 px-3" : "h-14 gap-3 px-4"
    : listadoCompacto ? "h-10 gap-2 px-3" : "h-14 gap-3 px-4";

  const signOut = async () => {
    await cerrarSesionManual(qc);
    toast.success("Sesión cerrada");
    navigate({ to: "/auth", replace: true });
  };

  return (
    <MarcoComunProvider value={marco}>
    <SidebarProvider {...(interfaz.activa ? {
      open: menuSobre ? abiertoSobre : interfaz.menuAbierto,
      onOpenChange: (menuAbierto: boolean) => { if (menuSobre) setAbiertoSobre(menuAbierto); else interfaz.actualizar({ menuAbierto }); },
      mobileBreakpoint: ANCHO_MINIMO_ESCRITORIO,
    } : {})}>
      <div
        className={`min-h-screen flex w-full bg-background ${interfaz.activa ? "interfaz-escritorio-previa" : ""}`}
        data-modo-interfaz={interfaz.modo}
        data-tamano-interfaz={interfaz.tamano}
        data-menu-sobre={menuSobre && abiertoSobre ? "true" : undefined}
        data-marco-comun={marco.activa ? "true" : undefined}
      >
        <AppSidebarInner />
        <div className="flex-1 flex flex-col min-w-0 h-screen overflow-hidden">
          <header data-testid="barra-superior" className={`${estiloBarra} border-b bg-card/50 backdrop-blur flex shrink-0 items-center`}>
            <SidebarTrigger />
            <GlobalSearch />
            <div className="min-w-0 flex-1" />
            <div className={`flex shrink-0 items-center ${interfaz.activa ? "gap-2" : ""}`}>
              <NotificationsBell globoInterior={interfaz.activa} />
              <TamanoInterfazControl interfaz={interfaz} />
              <AgenteAjustes />
              <Button variant="ghost" size="sm" onClick={signOut} className="shrink-0">
                <LogOut className="h-4 w-4 mr-1" /> Salir
              </Button>
            </div>
          </header>
          <main data-testid="area-trabajo" className="min-w-0 flex-1 overflow-auto">
            <div className={marco.activa ? "marco-contenido" : "contents"}>{children}</div>
          </main>
        </div>
      </div>
      <AsistenteVirtual />
    </SidebarProvider>
    </MarcoComunProvider>
  );
}
