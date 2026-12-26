import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useMemo, useRef } from "react";
import { supabase } from "@/integrations/supabase/client";
import { hoyRD } from "@/lib/dates";
import { leerTodasLasFilas } from "./lectura-completa";
import { REMINDER_CONFIG } from "./reminder-config";
import { idsExpedientesConDocumentos } from "./reminders-docs";
import { claveLeido, combinarMarcasLeidas, estaLeido, leerClaveLeido, mapaLeidos } from "./reminders-leidos";
import { construirRecordatorios, ESTADOS_ABIERTOS, TRANSPORTE_TERMINADO, type DatosRecordatorios, type Reminder, type ReminderSeverity } from "./reminders-reglas";

export type { Reminder, ReminderKind, ReminderSeverity } from "./reminders-reglas";

const DISMISSED_KEY = "adecomex:reminders:dismissed";

const DISMISSED_QK = ["recordatorios-descartados"] as const;

async function currentUserId(): Promise<string | null> {
  const { data } = await supabase.auth.getUser();
  return data.user?.id ?? null;
}

// Migra una sola vez lo descartado en localStorage hacia la tabla (por usuario).
async function migrateLocalStorageDismissed(userId: string) {
  if (typeof window === "undefined") return;
  const raw = localStorage.getItem(DISMISSED_KEY);
  if (!raw) return;
  try {
    const ids = (JSON.parse(raw) as string[]).filter((s) => typeof s === "string" && s.length > 0);
    if (ids.length > 0) {
      await supabase
        .from("recordatorios_descartados")
        .upsert(ids.map((reminder_id) => ({ user_id: userId, reminder_id })), {
          onConflict: "user_id,reminder_id",
          ignoreDuplicates: true,
        });
    }
  } catch {
    // JSON corrupto: igual se limpia abajo.
  }
  localStorage.removeItem(DISMISSED_KEY);
}

export { leerTodasLasFilas } from "./lectura-completa";

const enLotes = <T,>(valores: T[], tam = 150): T[][] => Array.from({ length: Math.ceil(valores.length / tam) }, (_, i) => valores.slice(i * tam, (i + 1) * tam));

export function useDismissedReminders() {
  const qc = useQueryClient();
  const migrated = useRef(false);

  const { data: dismissedRows, isLoading: isLoadingDismissed } = useQuery({
    queryKey: DISMISSED_QK,
    queryFn: async () => {
      const userId = await currentUserId();
      if (userId && !migrated.current) {
        migrated.current = true;
        await migrateLocalStorageDismissed(userId);
      }
      return leerTodasLasFilas<{ reminder_id: string }>((desde, hasta) => supabase.from("recordatorios_descartados").select("reminder_id").order("reminder_id").range(desde, hasta), "avisos leídos");
    },
  });

  // Marcas guardadas tal cual y, por aviso, la mayor gravedad con la que se leyó.
  const claves = useMemo(() => (dismissedRows ?? []).map((r) => r.reminder_id), [dismissedRows]);
  const leidos = useMemo(() => mapaLeidos(claves), [claves]);

  const dismissMut = useMutation({
    mutationFn: async (avisos: Array<{ id: string; severity: ReminderSeverity }>) => {
      const userId = await currentUserId();
      if (!userId || avisos.length === 0) return;
      const registros = avisos.map((aviso) => ({ user_id: userId, reminder_id: claveLeido(aviso.id, aviso.severity) }));
      for (const lote of enLotes(registros, 150)) {
        const { error } = await supabase
          .from("recordatorios_descartados")
          .upsert(lote, { onConflict: "user_id,reminder_id", ignoreDuplicates: true });
        if (error) throw error;
      }
    },
    onMutate: async (avisos) => {
      await qc.cancelQueries({ queryKey: DISMISSED_QK });
      const anterior = qc.getQueryData<Array<{ reminder_id: string }>>(DISMISSED_QK);
      qc.setQueryData(DISMISSED_QK, combinarMarcasLeidas(anterior ?? [], avisos));
      return { anterior };
    },
    onError: (_error, _avisos, contexto) => qc.setQueryData(DISMISSED_QK, contexto?.anterior ?? []),
    onSuccess: () => qc.invalidateQueries({ queryKey: DISMISSED_QK }),
  });

  const clearAllMut = useMutation({
    mutationFn: async () => {
      const userId = await currentUserId();
      if (!userId) return;
      await supabase.from("recordatorios_descartados").delete().eq("user_id", userId);
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: DISMISSED_QK }),
  });

  return {
    claves,
    leidos,
    /** Leído con su gravedad actual o una mayor: si el aviso sube de gravedad, vuelve a aparecer. */
    estaLeido: (aviso: { id: string; severity: ReminderSeverity }) => estaLeido(leidos, aviso),
    /** Marca el aviso como leído con la gravedad que tiene ahora. */
    dismiss: (aviso: { id: string; severity: ReminderSeverity }) => dismissMut.mutate([aviso]),
    dismissMany: (avisos: Array<{ id: string; severity: ReminderSeverity }>) => dismissMut.mutate(avisos),
    clearAll: () => clearAllMut.mutate(),
    isLoading: isLoadingDismissed,
  };
}

function isoDay(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

/** Lecturas de la campana: solo lo que las reglas necesitan, sin tope de filas. */
export async function leerDatosRecordatorios(hoy: Date): Promise<DatosRecordatorios> {
  const cfg = REMINDER_CONFIG;
  const masDias = (n: number) => { const d = new Date(hoy); d.setDate(d.getDate() + n); return d; };
  const [correos, solicitudes, expedientes, permisos, transportes, hitos, logistica, embarcadas, regimenes] = await Promise.all([
    leerTodasLasFilas<any>((a, b) => supabase.from("solicitudes_correo").select("id,remitente,asunto,created_at")
      .eq("estado", "pendiente").order("created_at", { ascending: true }).order("id").range(a, b), "correos sin confirmar"),
    leerTodasLasFilas<any>((a, b) => supabase.from("solicitudes").select("id,numero,estado,created_at, cliente:clientes(nombre)")
      .is("eliminado_en", null).in("estado", ["recibida", "en_revision", "aprobada"])
      .lte("created_at", masDias(-cfg.solicitudSinConvertirDias).toISOString()).order("created_at", { ascending: true }).order("id").range(a, b), "solicitudes"),
    // Solo Expedientes abiertos: los cerrados (Despachado, Entregado, Facturado, Completado) no generan avisos operativos.
    leerTodasLasFilas<any>((a, b) => supabase.from("expedientes")
      .select("id,numero,estado,updated_at,fecha_compromiso,fecha_llegada_real,regimen_aduanero,plazo_presentar_override,fecha_presentacion_real,liq_siga_termino_at,liq_siga_fecha_pago, cliente:clientes(nombre)")
      .is("eliminado_en", null).in("estado", ESTADOS_ABIERTOS as ("digitar" | "en_transito" | "manifestado" | "presentar" | "verificar")[]).order("id").range(a, b), "expedientes"),
    leerTodasLasFilas<any>((a, b) => supabase.from("permisos").select("id,numero,estado,fecha_vencimiento,expediente_id, expediente:expedientes(estado,eliminado_en)")
      .is("eliminado_en", null).in("estado", ["solicitado", "en_tramite", "pendiente_pago"]).not("fecha_vencimiento", "is", null)
      .lte("fecha_vencimiento", isoDay(masDias(cfg.permisoPorVencerDias))).order("id").range(a, b), "permisos"),
    leerTodasLasFilas<any>((a, b) => supabase.from("transportes").select("id,numero_viaje,estado,eta")
      .is("eliminado_en", null).not("estado", "in", `(${TRANSPORTE_TERMINADO.join(",")})`).not("eta", "is", null)
      .lte("eta", isoDay(masDias(-cfg.transporteRetrasadoDias))).order("id").range(a, b), "transportes"),
    leerTodasLasFilas<any>((a, b) => supabase.from("expediente_hitos")
      .select("id,expediente_id,estado,fecha_programada,hito_codigo, catalogo_hitos!inner(nombre,activo), expedientes!inner(numero,estado,eliminado_en)")
      .eq("catalogo_hitos.activo", true).in("estado", ["pendiente", "en_curso"]).not("fecha_programada", "is", null)
      .lte("fecha_programada", isoDay(masDias(3))).order("id").range(a, b), "hitos"),
    leerTodasLasFilas<any>((a, b) => supabase.from("operaciones_logistica").select("id,numero,estado,eta, clientes(nombre)")
      .is("eliminado_en", null).not("estado", "in", "(arribo,completada,cancelada)").not("eta", "is", null)
      .lt("eta", isoDay(hoy)).order("id").range(a, b), "logística"),
    leerTodasLasFilas<any>((a, b) => supabase.from("operacion_logistica_etapas").select("operacion_logistica_id, operaciones_logistica!inner(id,numero,eliminado_en)")
      .eq("etapa_codigo", "embarque").eq("estado", "completada").order("operacion_logistica_id").range(a, b), "embarques"),
    supabase.from("catalogo_regimenes").select("codigo,nombre,dias_habiles_presentar"),
  ]);

  // Expedientes con al menos un documento subido (Declaración o Liquidación), lectura por lotes.
  const idsExpedientes = expedientes.map((e) => e.id as string);
  const docs = (await Promise.all(enLotes(idsExpedientes).map((ids) => leerTodasLasFilas<{ expediente_id: string }>(
    (a, b) => supabase.from("documentos").select("expediente_id").in("expediente_id", ids).not("storage_path", "is", null).order("id").range(a, b), "documentos")))).flat();

  // Operaciones con etapa «Embarque» completada y sin documentos cargados.
  const opsEmbarcadas = embarcadas.filter((r) => !r.operaciones_logistica?.eliminado_en);
  const idsOps = opsEmbarcadas.map((r) => r.operacion_logistica_id as string);
  const docsOps = (await Promise.all(enLotes(idsOps).map((ids) => leerTodasLasFilas<{ operacion_logistica_id: string }>(
    (a, b) => supabase.from("logistica_documentos").select("operacion_logistica_id").in("operacion_logistica_id", ids).order("id").range(a, b), "documentos de logística")))).flat();
  const opsConDocs = new Set(docsOps.map((x) => x.operacion_logistica_id));

  return {
    correos, solicitudes, expedientes,
    conDocumentos: idsExpedientesConDocumentos(docs),
    permisos, transportes,
    hitos: hitos.map((h) => ({ id: h.id, expediente_id: h.expediente_id, fecha_programada: h.fecha_programada, hito_codigo: h.hito_codigo, nombre: h.catalogo_hitos?.nombre ?? null, expediente: h.expedientes ?? null })),
    logisticaEtaVencida: logistica.map((o) => ({ id: o.id, numero: o.numero, eta: o.eta, cliente: o.clientes?.nombre ?? null })),
    logisticaSinDocumentos: opsEmbarcadas.filter((r) => !opsConDocs.has(r.operacion_logistica_id)).map((r) => ({ id: r.operacion_logistica_id, numero: r.operaciones_logistica?.numero ?? null })),
    plazos: (regimenes.data ?? []).map((r) => ({ codigo: r.codigo, nombre: r.nombre, dias: r.dias_habiles_presentar })),
  };
}

export function useReminders() {
  const query = useQuery({
    queryKey: ["reminders"],
    queryFn: async (): Promise<Reminder[]> => {
      const hoy = hoyRD();
      return construirRecordatorios(await leerDatosRecordatorios(hoy), new Date(), hoy);
    },
    staleTime: 5 * 60_000,
    gcTime: 15 * 60_000,
    refetchInterval: 5 * 60_000,
    refetchIntervalInBackground: false,
    refetchOnWindowFocus: false,
  });

  const { claves, estaLeido: leido, dismiss, dismissMany, clearAll, isLoading: isLoadingDismissed } = useDismissedReminders();
  // Evita el "flash" de alertas sin filtrar: no calcula `visible` hasta que
  // tanto las alertas como los descartes (async, en BD) hayan resuelto.
  const isLoading = query.isLoading || isLoadingDismissed;
  const visible = isLoading ? [] : (query.data ?? []).filter((r) => !leido(r));

  // Limpia de la tabla las marcas de avisos que ya no existen (evita crecimiento sin límite)
  const qc = useQueryClient();
  const pruned = useRef(false);
  useEffect(() => {
    if (!query.data || isLoadingDismissed || pruned.current) return;
    const alive = new Set(query.data.map((r) => r.id));
    // Los bloques compartidos del panel tienen su propio conjunto de alertas/evidencias.
    const stale = claves.filter((clave) => {
      const { id } = leerClaveLeido(clave);
      return !id.startsWith("panel-expediente:") && !alive.has(id);
    });
    if (stale.length === 0) return;
    pruned.current = true;
    void (async () => {
      const userId = await currentUserId();
      if (!userId) return;
      for (const lote of enLotes(stale, 100)) {
        await supabase.from("recordatorios_descartados").delete().eq("user_id", userId).in("reminder_id", lote);
      }
      qc.invalidateQueries({ queryKey: DISMISSED_QK });
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query.data, claves, isLoadingDismissed]);

  return { all: query.data ?? [], visible, dismiss, dismissMany, clearAll, estaLeido: leido, isLoading, isError: query.isError };
}
