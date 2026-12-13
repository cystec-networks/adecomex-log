import { Bell, AlertTriangle, Clock, FileWarning, Truck, Inbox, CheckCircle2, Ship } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Badge } from "@/components/ui/badge";
import { Link } from "@tanstack/react-router";
import { useReminders, type Reminder } from "@/lib/reminders";
import { resumenGlobo } from "@/lib/globo-notificaciones";

const KIND_ICON = {
  solicitud_sin_convertir: Inbox,
  solicitud_correo_pendiente: Inbox,
  expediente_inactivo: Clock,
  expediente_documentos: FileWarning,
  expediente_permisos: FileWarning,
  expediente_etapa: Clock,
  expediente_mora: AlertTriangle,
  expediente_recepcion: AlertTriangle,
  expediente_pin: Clock,
  eta_proximo: AlertTriangle,
  permiso_por_vencer: FileWarning,
  permiso_vencido: FileWarning,
  transporte_retrasado: Truck,
  hito_proximo: CheckCircle2,
  hito_atrasado: AlertTriangle,
  logistica_eta_vencida: Ship,
  logistica_sin_documentos: FileWarning,
  plazo_presentacion: AlertTriangle,
} as const;

const SEV_STYLE = {
  critica: "text-destructive",
  alta: "text-[var(--warning-foreground)]",
  media: "text-[var(--info)]",
} as const;

export function NotificationsBell({ globoInterior = false }: { globoInterior?: boolean } = {}) {
  const { visible, dismiss, clearAll, isLoading } = useReminders();
  // Mientras cargan las alertas o los descartes (BD), no pintar ningún número:
  // evita el conteo transitorio incorrecto.
  const count = isLoading ? null : visible.length;
  // El globo suma solo críticos y altos sin leer; los medios siguen en la lista.
  const resumen = resumenGlobo(visible);
  const critical = isLoading ? 0 : resumen.criticos;
  const globo = isLoading ? 0 : resumen.contador;
  const titulo = isLoading ? "Notificaciones" : `Notificaciones: ${resumen.desglose}`;

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button variant="ghost" size="icon" className={`relative ${globoInterior ? "w-10 shrink-0" : ""}`} aria-label="Notificaciones" title={titulo}>
          <Bell className="h-5 w-5" />
          {globo > 0 && (
            <span
              className={`absolute rounded-full font-bold grid place-items-center ${globoInterior ? "top-0.5 right-0 h-4 min-w-4 px-[3px] text-[9px] leading-none ring-2 ring-white" : "-top-1 -right-1 min-w-[18px] h-[18px] px-1 text-[10px]"} ${
                critical > 0 ? "bg-destructive text-destructive-foreground" : "bg-primary text-primary-foreground"
              }`}
            >
              {globo > 99 ? "99+" : globo}
            </span>
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-96 p-0">
        <div className="flex items-center justify-between p-3 border-b">
          <div className="text-sm font-semibold">Atención requerida</div>
          <div className="flex items-center gap-2">
            {count !== null && <Badge variant="outline" className="text-xs">{count} activos</Badge>}
            {count !== null && count > 0 && (
              <Button variant="ghost" size="sm" className="h-7 text-xs" onClick={() => visible.forEach((r) => dismiss(r.id))}>
                Marcar todas como leídas
              </Button>
            )}
          </div>
        </div>
        <ScrollArea className="max-h-[420px]">
          {isLoading ? (
            <div className="p-8 text-center text-sm text-muted-foreground">Cargando alertas…</div>
          ) : count === 0 ? (
            <div className="p-8 text-center text-sm text-muted-foreground">Sin alertas pendientes 🎉</div>
          ) : (
            <ul className="divide-y">
              {visible.map((r) => (
                <ReminderRow key={r.id} r={r} onDismiss={() => dismiss(r.id)} />
              ))}
            </ul>
          )}
        </ScrollArea>
      </PopoverContent>
    </Popover>
  );
}

function ReminderRow({ r, onDismiss }: { r: Reminder; onDismiss: () => void }) {
  const Icon = KIND_ICON[r.kind];
  return (
    <li className="p-3 hover:bg-muted/40 transition-colors">
      <div className="flex items-start gap-3">
        <div className={`mt-0.5 ${SEV_STYLE[r.severity]}`}>
          <Icon className="h-4 w-4" />
        </div>
        <div className="min-w-0 flex-1">
          <Link to={r.href} className="text-sm font-medium hover:underline block truncate">
            {r.title}
          </Link>
          <div className="text-xs text-muted-foreground truncate">{r.detail}</div>
        </div>
        <Button variant="ghost" size="sm" className="h-6 text-[11px] px-2" onClick={onDismiss}>
          Visto
        </Button>
      </div>
    </li>
  );
}
