import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Clock, Save } from "lucide-react";
import { toast } from "@/lib/avisos";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  AVISO_SEGUNDOS, CLAVE_AJUSTE_MINUTOS, INACTIVIDAD_MINUTOS, MINUTOS_MAXIMO, MINUTOS_MINIMO, guardarMinutosConfigurados,
  normalizarMinutosInactividad,
} from "@/lib/sesion-inactividad";
import { ACCION_CIERRE, ACCION_TIEMPO, ENTIDAD_SESION } from "@/lib/sesion-auditoria";
import { ETIQUETA_MOTIVO, type MotivoCierre } from "@/lib/sesion-reingreso";

const FORMATO = new Intl.DateTimeFormat("es-DO", {
  timeZone: "America/Santo_Domingo", day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit", hour12: false,
});
const fecha = (iso: string | null | undefined) => {
  if (!iso) return "—";
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? "—" : FORMATO.format(d);
};
const texto = (valor: unknown) => (typeof valor === "string" && valor ? valor : "—");
const MOTIVOS = Object.keys(ETIQUETA_MOTIVO) as MotivoCierre[];

/** Configuración → Sesión: tiempo de inactividad (solo Administrador) y registro de cierres. */
export function SesionConfigCard() {
  const qc = useQueryClient();
  const ajuste = useQuery({
    queryKey: ["system_settings", CLAVE_AJUSTE_MINUTOS, "detalle"],
    queryFn: async () => {
      const { data, error } = await supabase.from("system_settings").select("value,updated_at,updated_by").eq("key", CLAVE_AJUSTE_MINUTOS).maybeSingle();
      if (error) throw error;
      return data;
    },
  });
  const registros = useQuery({
    queryKey: ["auditoria", ENTIDAD_SESION],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("auditoria").select("id,accion,usuario_id,cambios,created_at")
        .eq("entidad", ENTIDAD_SESION).order("created_at", { ascending: false }).limit(300);
      if (error) throw error;
      return data;
    },
  });
  const idsUsuarios = useMemo(() => {
    const ids = new Set<string>();
    for (const r of registros.data ?? []) if (r.usuario_id) ids.add(r.usuario_id);
    if (ajuste.data?.updated_by) ids.add(ajuste.data.updated_by);
    return [...ids].sort();
  }, [registros.data, ajuste.data?.updated_by]);
  const usuarios = useQuery({
    queryKey: ["profiles", "nombres", idsUsuarios],
    enabled: idsUsuarios.length > 0,
    queryFn: async () => {
      const { data, error } = await supabase.from("profiles").select("id,nombre,email").in("id", idsUsuarios);
      if (error) throw error;
      return new Map(data.map((p) => [p.id, p.nombre || p.email || "Usuario"]));
    },
  });
  const nombre = (id: string | null | undefined) => (id ? usuarios.data?.get(id) ?? "Usuario" : "—");

  const vigente = normalizarMinutosInactividad(ajuste.data?.value ?? String(INACTIVIDAD_MINUTOS));
  const [minutos, setMinutos] = useState(String(INACTIVIDAD_MINUTOS));
  useEffect(() => { setMinutos(String(vigente)); }, [vigente]);

  const guardar = useMutation({
    mutationFn: async () => {
      const n = Number(minutos);
      if (!/^\d+$/.test(minutos.trim()) || n < MINUTOS_MINIMO || n > MINUTOS_MAXIMO) {
        throw new Error(`Escribe un número entero entre ${MINUTOS_MINIMO} y ${MINUTOS_MAXIMO} minutos.`);
      }
      const { data: u } = await supabase.auth.getUser();
      const usuarioId = u.user?.id ?? null;
      const { error } = await supabase.from("system_settings").upsert({
        key: CLAVE_AJUSTE_MINUTOS,
        value: String(n),
        description: "Minutos sin usar la aplicación tras los que se cierra la sesión del equipo interno (aviso 2 minutos antes).",
        updated_by: usuarioId,
      }, { onConflict: "key" });
      if (error) throw error;
      if (n !== vigente) {
        await supabase.from("auditoria").insert({
          entidad: ENTIDAD_SESION, entidad_id: null, accion: ACCION_TIEMPO, usuario_id: usuarioId,
          cambios: { antes: vigente, despues: n },
        });
      }
      return n;
    },
    onSuccess: (n) => {
      guardarMinutosConfigurados(n);
      toast.success(`Tiempo de inactividad guardado: ${n} minutos`);
      void qc.invalidateQueries({ queryKey: ["system_settings", CLAVE_AJUSTE_MINUTOS] });
      void qc.invalidateQueries({ queryKey: ["auditoria", ENTIDAD_SESION] });
    },
    onError: (e: unknown) => toast.error(e instanceof Error ? e.message : "No se pudo guardar"),
  });

  const [motivo, setMotivo] = useState<"todos" | MotivoCierre>("todos");
  const [usuario, setUsuario] = useState("todos");
  const cierres = useMemo(() => (registros.data ?? []).filter((r) => r.accion === ACCION_CIERRE).map((r) => {
    const c = (r.cambios && typeof r.cambios === "object" && !Array.isArray(r.cambios) ? r.cambios : {}) as Record<string, unknown>;
    return { id: r.id, usuarioId: r.usuario_id, creado: r.created_at, c, en: typeof c["en"] === "string" ? c["en"] : r.created_at };
  }).sort((a, b) => b.en.localeCompare(a.en)), [registros.data]);
  const cambiosTiempo = useMemo(() => (registros.data ?? []).filter((r) => r.accion === ACCION_TIEMPO), [registros.data]);
  const visibles = cierres.filter((r) => (motivo === "todos" || r.c["motivo"] === motivo) && (usuario === "todos" || r.usuarioId === usuario));
  const usuariosConCierres = [...new Set(cierres.map((r) => r.usuarioId).filter((id): id is string => !!id))];

  return (
    <Card data-testid="sesion-config">
      <CardHeader>
        <CardTitle className="flex items-center gap-2"><Clock className="h-5 w-5 text-primary" />Sesión</CardTitle>
        <CardDescription>
          Cierre por inactividad del equipo interno y registro de cierres de sesión. Los portales de cliente y estudiante no usan este ajuste.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        <div className="space-y-3">
          <div className="grid max-w-xs gap-2">
            <Label htmlFor="sesion-minutos">Minutos sin actividad antes de cerrar la sesión</Label>
            <Input id="sesion-minutos" type="number" inputMode="numeric" min={MINUTOS_MINIMO} max={MINUTOS_MAXIMO} step={1} value={minutos} onChange={(e) => setMinutos(e.target.value)} />
            <p className="text-xs text-muted-foreground">
              Entre {MINUTOS_MINIMO} y {MINUTOS_MAXIMO}. El aviso «Seguir conectado» aparece {AVISO_SEGUNDOS / 60} minutos antes. Valor inicial: {INACTIVIDAD_MINUTOS}.
              Cada persona recibe el cambio al recargar o tras unos minutos de uso.
            </p>
          </div>
          <p className="text-xs text-muted-foreground" data-testid="sesion-ultimo-cambio">
            {ajuste.data?.updated_at
              ? `Último cambio: ${nombre(ajuste.data.updated_by)} · ${fecha(ajuste.data.updated_at)}`
              : `Sin cambios: se usa el valor inicial de ${INACTIVIDAD_MINUTOS} minutos.`}
          </p>
          {cambiosTiempo.length > 0 && (
            <ul className="space-y-0.5 text-xs text-muted-foreground">
              {cambiosTiempo.slice(0, 5).map((r) => {
                const c = (r.cambios ?? {}) as Record<string, unknown>;
                return <li key={r.id}>{fecha(r.created_at)} · {nombre(r.usuario_id)} · de {String(c["antes"] ?? "—")} a {String(c["despues"] ?? "—")} minutos</li>;
              })}
            </ul>
          )}
          <Button onClick={() => guardar.mutate()} disabled={guardar.isPending || minutos.trim() === String(vigente)}>
            <Save className="mr-1 h-4 w-4" />Guardar tiempo
          </Button>
        </div>

        <div className="space-y-2 border-t pt-4">
          <div className="flex flex-wrap items-end justify-between gap-2">
            <div>
              <h3 className="text-[14px] font-semibold">Cierres de sesión</h3>
              <p className="text-xs text-muted-foreground">Se guardan en Auditoría y no se borran automáticamente. Hora de Santo Domingo.</p>
            </div>
            <div className="flex flex-wrap gap-2">
              <select aria-label="Motivo" value={motivo} onChange={(e) => setMotivo(e.target.value as "todos" | MotivoCierre)} className="h-8 rounded-md border bg-background px-2 text-[12px]">
                <option value="todos">Todos los motivos</option>
                {MOTIVOS.map((m) => <option key={m} value={m}>{ETIQUETA_MOTIVO[m]}</option>)}
              </select>
              <select aria-label="Usuario" value={usuario} onChange={(e) => setUsuario(e.target.value)} className="h-8 max-w-[12rem] rounded-md border bg-background px-2 text-[12px]">
                <option value="todos">Todos los usuarios</option>
                {usuariosConCierres.map((id) => <option key={id} value={id}>{nombre(id)}</option>)}
              </select>
            </div>
          </div>
          {registros.isError ? (
            <p className="text-[13px] text-destructive">No se pudo leer el registro de cierres.</p>
          ) : visibles.length === 0 ? (
            <p className="text-[13px] text-muted-foreground">{registros.isLoading ? "Cargando…" : "Sin cierres registrados con este filtro."}</p>
          ) : (
            <div className="max-h-96 overflow-auto rounded-md border">
              <table className="w-full min-w-[56rem] text-left text-[12px]">
                <thead className="sticky top-0 bg-muted text-[11px] text-muted-foreground">
                  <tr>
                    {["Fecha y hora", "Usuario", "Motivo", "Navegador", "Sin actividad", "Pantalla", "Alcance", "Versión", "Detalle"].map((t) => <th key={t} className="px-2 py-1.5 font-medium">{t}</th>)}
                  </tr>
                </thead>
                <tbody>
                  {visibles.map((r) => {
                    const m = r.c["motivo"];
                    const version = texto(r.c["version"]).replace(/^commit:([a-f0-9]{7})[a-f0-9]*$/i, "$1").replace(/^bundle:\/assets\//, "");
                    return (
                      <tr key={r.id} className="border-t align-top">
                        <td className="whitespace-nowrap px-2 py-1.5 tabular-nums">
                          {fecha(r.en)}
                          {r.c["registrado_despues"] === true && <span className="block text-[11px] text-muted-foreground" title={`Anotado al volver a entrar: ${fecha(r.creado)}`}>anotado después</span>}
                        </td>
                        <td className="px-2 py-1.5">{nombre(r.usuarioId)}</td>
                        <td className="whitespace-nowrap px-2 py-1.5">{typeof m === "string" && m in ETIQUETA_MOTIVO ? ETIQUETA_MOTIVO[m as MotivoCierre] : texto(m)}</td>
                        <td className="px-2 py-1.5">{texto(r.c["navegador"])}</td>
                        <td className="whitespace-nowrap px-2 py-1.5 tabular-nums">{typeof r.c["minutos_sin_actividad"] === "number" ? `${r.c["minutos_sin_actividad"]} min` : "—"}</td>
                        <td className="max-w-[12rem] truncate px-2 py-1.5" title={texto(r.c["pantalla"])}>{texto(r.c["pantalla"])}</td>
                        <td className="whitespace-nowrap px-2 py-1.5">{r.c["alcance"] === "todos" ? "Todos los equipos" : "Solo este navegador"}</td>
                        <td className="max-w-[9rem] truncate px-2 py-1.5 font-mono text-[11px]" title={texto(r.c["version"])}>{version}</td>
                        <td className="max-w-[14rem] px-2 py-1.5 text-muted-foreground">{texto(r.c["detalle"])}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
