import { useCallback, useLayoutEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { elegirPreferenciaSincronizada, guardarPreferenciaCuenta, leerPreferenciaCuenta } from "@/lib/preferencias-cuenta";
import { elegirPestanaCorreos, normalizarPestanaCorreos, type PestanaCorreos, type PreferenciaPestanaCorreos } from "@/lib/correos-pestana";

const CLAVE = "correos-pestana:v1";

/** Última pestaña de Correos elegida por la persona: en su cuenta, con copia local. Abrir la pantalla nunca escribe. */
export function usePestanaCorreosRecordada(usuarioId: string | undefined) {
  const [pref, setPref] = useState<PreferenciaPestanaCorreos>({});
  /** Hasta leer la cuenta (o fallar) no se sabe qué pestaña recordar. */
  const [lista, setLista] = useState(false);

  useLayoutEffect(() => {
    if (!usuarioId) return;
    let vivo = true;
    const claveLocal = `adecomex:${CLAVE}:${usuarioId}`;
    let local: PreferenciaPestanaCorreos = {};
    try { local = normalizarPestanaCorreos(JSON.parse(localStorage.getItem(claveLocal) ?? "null")); } catch { /* sin copia local */ }
    setPref(local);
    leerPreferenciaCuenta(supabase, usuarioId, CLAVE).then((remota) => {
      if (!vivo) return;
      const { valor, subir } = elegirPreferenciaSincronizada(local, remota, normalizarPestanaCorreos);
      setPref(valor);
      // Only a real choice made offline is uploaded, never the absence of one.
      if (subir && local.actualizadoEn) void guardarPreferenciaCuenta(supabase, usuarioId, CLAVE, local).catch(() => {});
      else if (!subir) { try { localStorage.setItem(claveLocal, JSON.stringify(valor)); } catch { /* queda la copia de la cuenta */ } }
    }).catch(() => {}).finally(() => { if (vivo) setLista(true); });
    return () => { vivo = false; };
  }, [usuarioId]);

  const recordar = useCallback((pestana: PestanaCorreos) => {
    const valor = elegirPestanaCorreos(pestana, new Date());
    setPref(valor);
    if (!usuarioId) return;
    try { localStorage.setItem(`adecomex:${CLAVE}:${usuarioId}`, JSON.stringify(valor)); } catch { /* se guarda en la cuenta */ }
    void guardarPreferenciaCuenta(supabase, usuarioId, CLAVE, valor).catch(() => {});
  }, [usuarioId]);

  return { recordada: pref.pestana, lista, recordar };
}
