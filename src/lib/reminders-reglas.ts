// Reglas puras de los avisos de la campana y del Panel de operaciones (sin lecturas a la base).
// «Crítico» = requiere acción hoy; «alto» = esta semana; «medio» = informativo.
import { parseLocalDate } from "./dates";
import { ESTADO_ORDEN, estadoIndex } from "./estados-expediente";
import { alertaPinDga, alertasExpedienteCompartidas, type ExpedienteAlertas } from "./alertas-expediente-compartidas";
import type { PlazoRegimen } from "./plazo-presentacion";
import { REMINDER_CONFIG } from "./reminder-config";
import { severidadEtaProximo } from "./reminders-severidad";

export type ReminderSeverity = "critica" | "alta" | "media";
export type ReminderKind =
  | "solicitud_sin_convertir"
  | "solicitud_correo_pendiente"
  | "expediente_inactivo"
  | "expediente_documentos"
  | "expediente_permisos"
  | "expediente_etapa"
  | "expediente_mora"
  | "expediente_recepcion"
  | "expediente_pin"
  | "eta_proximo"
  | "permiso_por_vencer"
  | "permiso_vencido"
  | "transporte_retrasado"
  | "hito_proximo"
  | "hito_atrasado"
  | "logistica_eta_vencida"
  | "logistica_sin_documentos"
  | "plazo_presentacion";

export type Reminder = {
  id: string; // clave única `${kind}:${entidad_id}`
  kind: ReminderKind;
  severity: ReminderSeverity;
  title: string;
  detail: string;
  href: string;
  createdAt: string;
  /** Días hasta el vencimiento (negativo = atrasado); ordena categorías con plazo. */
  diasRestantes?: number;
  /** Fragmento del título o detalle que se muestra en rojo (solo plazos urgentes). */
  resaltar?: string;
  /** Estado del expediente vinculado (columna ESTADO del panel). */
  estado?: string;
  /** El expediente ya tiene al menos un documento subido en su ficha (Declaración o Liquidación). */
  tieneDocumentos?: boolean;
};

/**
 * Estados con trabajo operativo pendiente (antes de Despachado). Despachado, Entregado, Facturado y
 * Completado están cerrados para la operación: no generan avisos de ETA, inactividad, hitos, plazo ni PIN.
 */
export const ESTADOS_ABIERTOS: readonly string[] = ESTADO_ORDEN.slice(0, ESTADO_ORDEN.indexOf("despachado"));
export const esEstadoAbierto = (estado: string | null | undefined): boolean => {
  const i = estadoIndex(estado);
  return i >= 0 && i < estadoIndex("despachado");
};

/** Transportes que ya terminaron su viaje: no avisan de retraso. */
export const TRANSPORTE_TERMINADO: readonly string[] = ["entregado", "facturado"];

/** Hito cuyo vencimiento implica cargos por demora en puerto (código vigente del Checklist). */
export const HITO_VERIFICACION_PUERTO = "turno_verificacion_puerto";

/** Aviso de plazo que no se puede calcular por falta de régimen (lo comparten la campana y el Panel). */
export const PLAZO_SIN_REGIMEN = "plazo_sin_regimen:";

/** Plazo de presentación (días hábiles del régimen): vencido o con 1 día o menos = crítico; 2–4 = alto; más = medio. */
export function severidadPlazoPresentacion(habilesRestantes: number): ReminderSeverity {
  return habilesRestantes <= 1 ? "critica" : habilesRestantes <= 4 ? "alta" : "media";
}

/** PIN de pago DGA (días calendario): vencido o a 3 días o menos = crítico; hasta 15 = alto; más = medio. */
export function severidadPinDga(diasRestantes: number): ReminderSeverity {
  return diasRestantes <= 3 ? "critica" : diasRestantes <= 15 ? "alta" : "media";
}

export type ExpedienteRecordatorio = ExpedienteAlertas & {
  id: string; numero: string; updated_at: string; cliente?: { nombre?: string | null } | null;
};
type EstadoExpedienteVinculado = { estado?: string | null; eliminado_en?: string | null; numero?: string | null } | null | undefined;

export type DatosRecordatorios = {
  correos?: { id: string; remitente: string | null; asunto: string | null; created_at: string }[];
  solicitudes?: { id: string; numero: string | null; estado: string; created_at: string; cliente?: { nombre?: string | null } | null }[];
  expedientes?: ExpedienteRecordatorio[];
  conDocumentos?: ReadonlySet<string>;
  permisos?: { id: string; numero: string | null; estado: string; fecha_vencimiento: string | null; expediente_id?: string | null; expediente?: EstadoExpedienteVinculado }[];
  transportes?: { id: string; numero_viaje: string | null; estado: string; eta: string | null }[];
  hitos?: { id: string; expediente_id: string; fecha_programada: string | null; hito_codigo: string; nombre?: string | null; expediente?: EstadoExpedienteVinculado }[];
  logisticaEtaVencida?: { id: string; numero: string | null; eta: string | null; cliente?: string | null }[];
  logisticaSinDocumentos?: { id: string; numero: string | null }[];
  plazos?: PlazoRegimen[] | undefined;
};

const DIA = 86_400_000;
const dias = (a: Date, b: Date) => Math.floor((a.getTime() - b.getTime()) / DIA);
const fecha = (d: Date) => `${String(d.getDate()).padStart(2, "0")}/${String(d.getMonth() + 1).padStart(2, "0")}/${d.getFullYear()}`;
/** Un documento ligado a un Expediente cerrado o eliminado ya no pide acción operativa; sin Expediente, sí. */
const vinculoActivo = (e: EstadoExpedienteVinculado) => !e || (!e.eliminado_en && esEstadoAbierto(e.estado));

/** `ahora` es el instante actual; `hoy`, la medianoche de hoy en República Dominicana. */
export function construirRecordatorios(d: DatosRecordatorios, ahora: Date, hoy: Date): Reminder[] {
  const cfg = REMINDER_CONFIG;
  const out: Reminder[] = [];

  // Solicitudes recibidas por correo sin confirmar: siempre piden acción hoy.
  for (const s of d.correos ?? []) {
    const horas = Math.max(0, Math.floor((ahora.getTime() - new Date(s.created_at).getTime()) / 3_600_000));
    out.push({
      id: `solicitud_correo_pendiente:${s.id}`, kind: "solicitud_correo_pendiente", severity: "critica",
      title: "Solicitud por correo sin confirmar",
      detail: `${s.remitente ?? "Remitente desconocido"} · ${s.asunto ? s.asunto.slice(0, 60) : "Sin asunto"} · ${horas === 0 ? "hace menos de 1 h" : `${horas} h`}`,
      href: "/expedientes/correo", createdAt: s.created_at,
    });
  }

  // Solicitudes sin convertir: informativo.
  for (const s of d.solicitudes ?? []) {
    if (s.estado === "convertida" || s.estado === "rechazada") continue;
    const edad = dias(ahora, new Date(s.created_at));
    if (edad < cfg.solicitudSinConvertirDias) continue;
    out.push({
      id: `solicitud_sin_convertir:${s.id}`, kind: "solicitud_sin_convertir", severity: "media",
      title: `Solicitud ${s.numero ?? s.id.slice(0, 8)} sin convertir`,
      detail: `${s.cliente?.nombre ?? "Sin cliente"} · ${edad} días sin actividad`,
      href: `/solicitudes/${s.id}`, createdAt: s.created_at,
    });
  }

  for (const e of d.expedientes ?? []) {
    if (!esEstadoAbierto(e.estado)) continue;
    const cliente = e.cliente?.nombre ?? "";
    const comunes = { href: `/expedientes/${e.id}`, createdAt: e.updated_at, estado: e.estado, tieneDocumentos: d.conDocumentos?.has(e.id) ?? false };

    // ETA: solo mientras no hay llegada real registrada; después manda el plazo de presentación.
    if (e.fecha_compromiso && !e.fecha_llegada_real) {
      const eta = parseLocalDate(e.fecha_compromiso);
      const faltan = dias(eta, hoy);
      if (faltan < 0) {
        if (e.estado === "digitar" || e.estado === "en_transito") out.push({
          ...comunes, id: `eta_proximo:${e.id}`, kind: "eta_proximo", severity: "alta",
          title: `Expediente ${e.numero} · ETA vencida sin llegada registrada`,
          detail: `${cliente} · ETA vencida hace ${Math.abs(faltan)} días (${fecha(eta)})`,
          diasRestantes: faltan, ...(Math.abs(faltan) <= 2 ? { resaltar: "ETA vencida" } : {}),
        });
      } else if (faltan <= cfg.etaProximoDiasPanel) {
        out.push({
          ...comunes, id: `eta_proximo:${e.id}`, kind: "eta_proximo", severity: severidadEtaProximo(faltan),
          title: `Expediente ${e.numero} · ETA en ${faltan} días (${fecha(eta)})`,
          detail: cliente, diasRestantes: faltan, ...(faltan <= 2 ? { resaltar: `ETA en ${faltan} días` } : {}),
        });
      }
    }

    const inactivo = dias(ahora, new Date(e.updated_at));
    if (inactivo >= cfg.expedienteInactivoDias) out.push({
      ...comunes, id: `expediente_inactivo:${e.id}`, kind: "expediente_inactivo", severity: "media",
      title: `Expediente ${e.numero} sin actividad`, detail: `${inactivo} días sin cambios · estado ${e.estado}`,
    });

    // Plazo legal de presentación: mismo cálculo del listado y del Detalle (días hábiles del régimen o del Expediente).
    if (!e.fecha_presentacion_real) {
      const plazo = alertasExpedienteCompartidas(e, d.plazos, {}, ahora.getTime()).find((a) => a.id === "presentacion");
      if (plazo && plazo.diasRestantes !== undefined) {
        const severity = severidadPlazoPresentacion(plazo.diasRestantes);
        out.push({
          id: `plazo_presentacion:${e.id}`, kind: "plazo_presentacion", severity,
          title: severity === "critica" ? `⚠️ CRÍTICO · Plazo de presentación · Exp. ${e.numero}` : `Plazo de presentación · Exp. ${e.numero}`,
          detail: `${cliente} · ${plazo.larga}`, href: comunes.href, createdAt: e.fecha_llegada_real ?? e.updated_at,
          diasRestantes: plazo.diasRestantes, estado: e.estado,
        });
      } else if (e.fecha_llegada_real && estadoIndex(e.estado) < estadoIndex("verificar")) {
        // Llegó y no está presentado, pero sin régimen (ni plazo propio) no hay días que contar: se avisa en vez de callar.
        out.push({
          id: `${PLAZO_SIN_REGIMEN}${e.id}`, kind: "plazo_presentacion", severity: "alta",
          title: `Plazo de presentación sin calcular · Exp. ${e.numero}`,
          detail: `${cliente} · Falta el régimen: no se puede calcular el plazo de presentación (llegó el ${fecha(parseLocalDate(e.fecha_llegada_real))})`,
          href: comunes.href, createdAt: e.fecha_llegada_real, estado: e.estado,
        });
      }
    }

    // PIN de pago DGA sin pagar: reloj calendario, independiente del plazo legal.
    const pin = alertaPinDga(e, ahora.getTime());
    if (pin && pin.diasRestantes !== undefined) {
      const severity = severidadPinDga(pin.diasRestantes);
      out.push({
        id: `expediente_pin:${e.id}`, kind: "expediente_pin", severity,
        title: severity === "critica" ? `⚠️ CRÍTICO · PIN de pago DGA · Exp. ${e.numero}` : `PIN de pago DGA · Exp. ${e.numero}`,
        detail: `${cliente} · ${pin.larga.replace(/^PIN de pago DGA:\s*/, "")}`, href: comunes.href,
        createdAt: e.liq_siga_termino_at ?? e.updated_at, diasRestantes: pin.diasRestantes, estado: e.estado,
      });
    }
  }

  // Permisos VUCE vencidos o por vencer (no los de Expedientes cerrados).
  for (const p of d.permisos ?? []) {
    if (!p.fecha_vencimiento || p.estado === "rechazado" || p.estado === "vencido") continue;
    if (!vinculoActivo(p.expediente)) continue;
    const faltan = dias(parseLocalDate(p.fecha_vencimiento), hoy);
    if (faltan < 0) out.push({
      id: `permiso_vencido:${p.id}`, kind: "permiso_vencido", severity: "critica",
      title: `Permiso VUCE ${p.numero} vencido`, detail: `Venció hace ${Math.abs(faltan)} días`,
      href: `/permisos/${p.id}`, createdAt: p.fecha_vencimiento, diasRestantes: faltan,
    });
    else if (faltan <= cfg.permisoPorVencerDias) out.push({
      id: `permiso_por_vencer:${p.id}`, kind: "permiso_por_vencer", severity: faltan <= 5 ? "alta" : "media",
      title: `Permiso VUCE ${p.numero} por vencer`, detail: `Vence en ${faltan} días`,
      href: `/permisos/${p.id}`, createdAt: p.fecha_vencimiento, diasRestantes: faltan,
    });
  }

  // Transportes realmente en ruta con retraso.
  for (const t of d.transportes ?? []) {
    if (TRANSPORTE_TERMINADO.includes(t.estado) || !t.eta) continue;
    const atraso = dias(hoy, parseLocalDate(t.eta));
    if (atraso < cfg.transporteRetrasadoDias) continue;
    out.push({
      id: `transporte_retrasado:${t.id}`, kind: "transporte_retrasado", severity: "alta",
      title: `Transporte ${t.numero_viaje} retrasado`, detail: `ETA vencida hace ${atraso} días`,
      href: `/transportes/${t.id}`, createdAt: t.eta, diasRestantes: -atraso,
    });
  }

  // Hitos del Checklist con fecha programada (solo Expedientes abiertos).
  for (const h of d.hitos ?? []) {
    if (!h.fecha_programada || !h.expediente || !vinculoActivo(h.expediente)) continue;
    const faltan = dias(parseLocalDate(h.fecha_programada), hoy);
    const nombre = h.nombre ?? h.hito_codigo;
    const numero = h.expediente.numero ?? "";
    const verificacion = h.hito_codigo === HITO_VERIFICACION_PUERTO;
    const comunes = { href: `/expedientes/${h.expediente_id}`, createdAt: h.fecha_programada };
    if (faltan < 0 || (verificacion && faltan === 0)) {
      out.push({
        ...comunes, id: `hito_atrasado:${h.id}`, kind: "hito_atrasado", severity: verificacion ? "critica" : "alta",
        title: verificacion ? `⚠️ CRÍTICO · ${nombre}${faltan === 0 ? " (hoy)" : ""}` : `Hito atrasado · ${nombre}`,
        detail: verificacion
          ? `Exp. ${numero} · ${faltan === 0 ? "vence hoy — riesgo de cargos por demora en puerto" : `vencido hace ${-faltan} días — riesgo de cargos por demora en puerto`}`
          : `Exp. ${numero} · vencido hace ${-faltan} días`,
      });
    } else if (faltan > 0 && faltan <= 3) {
      out.push({
        ...comunes, id: `hito_proximo:${h.id}`, kind: "hito_proximo", severity: faltan <= 1 ? "alta" : "media",
        title: `Hito próximo · ${nombre}`, detail: `Exp. ${numero} · en ${faltan} días${verificacion ? " — riesgo de cargos por demora" : ""}`,
      });
    }
  }

  // Logística: ETA vencida sin arribo.
  for (const o of d.logisticaEtaVencida ?? []) {
    if (!o.eta) continue;
    const atraso = dias(hoy, parseLocalDate(o.eta));
    if (atraso <= 0) continue;
    out.push({
      id: `logistica_eta_vencida:${o.id}`, kind: "logistica_eta_vencida", severity: "alta",
      title: `Operación ${o.numero ?? ""} · ETA vencida sin arribo`, detail: `${o.cliente ?? "Sin cliente"} · ETA vencida hace ${atraso} días`,
      href: `/logistica/${o.id}`, createdAt: o.eta,
    });
  }

  // Logística: embarcada sin documentos cargados.
  for (const o of d.logisticaSinDocumentos ?? []) out.push({
    id: `logistica_sin_documentos:${o.id}`, kind: "logistica_sin_documentos", severity: "media",
    title: `Operación ${o.numero ?? ""} sin documentos cargados`, detail: "Embarque completado y aún no hay documentos adjuntos",
    href: `/logistica/${o.id}`, createdAt: ahora.toISOString(),
  });

  const orden: Record<ReminderSeverity, number> = { critica: 0, alta: 1, media: 2 };
  // Por gravedad; dentro de cada una, primero lo que vence antes (lo que no tiene plazo, al final).
  return out.map((r, i) => ({ r, i })).sort((a, b) => orden[a.r.severity] - orden[b.r.severity]
    || (a.r.diasRestantes ?? Infinity) - (b.r.diasRestantes ?? Infinity) || a.i - b.i).map((x) => x.r);
}
