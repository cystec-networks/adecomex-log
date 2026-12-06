import type { SupabaseClient } from "@supabase/supabase-js";
import type { Json } from "@/integrations/supabase/types";

export type PreferenciaFechada = { actualizadoEn?: string };
export type EstadoSincronizacionPreferencia = "cargando" | "cuenta" | "local";

function tiempoPreferencia(valor: PreferenciaFechada): number {
  if (!valor.actualizadoEn) return 0;
  const tiempo = Date.parse(valor.actualizadoEn);
  return Number.isFinite(tiempo) ? tiempo : 0;
}

/** La copia más reciente gana; una copia local guardada sin conexión se vuelve a subir. */
export function elegirPreferenciaSincronizada<T extends PreferenciaFechada>(
  local: T,
  remota: unknown,
  normalizar: (valor: unknown) => T,
): { valor: T; subir: boolean } {
  if (remota === null || remota === undefined) return { valor: local, subir: true };
  const valorCuenta = normalizar(remota);
  return tiempoPreferencia(local) > tiempoPreferencia(valorCuenta)
    ? { valor: local, subir: true }
    : { valor: valorCuenta, subir: false };
}

export async function leerPreferenciaCuenta(
  supabase: SupabaseClient<any>,
  userId: string,
  clave: string,
): Promise<unknown | null> {
  const { data, error } = await supabase
    .from("preferencias_usuario")
    .select("valor")
    .eq("user_id", userId)
    .eq("clave", clave)
    .maybeSingle();
  if (error) throw error;
  return data?.valor ?? null;
}

export async function guardarPreferenciaCuenta(
  supabase: SupabaseClient<any>,
  userId: string,
  clave: string,
  valor: unknown,
): Promise<void> {
  const { error } = await supabase
    .from("preferencias_usuario")
    .upsert({ user_id: userId, clave, valor: valor as NonNullable<Json> }, { onConflict: "user_id,clave" });
  if (error) throw error;
}
