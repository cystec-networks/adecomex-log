import { useSystemSetting } from "@/lib/system-settings";
import { CLAVE_TASA_SEGURO, TASA_SEGURO_INICIAL, normalizarTasaSeguro } from "@/lib/seguro-expediente";

/** Tasa inicial del seguro (% del FOB) para Expedientes nuevos; la fija el Administrador en Ajustes. */
export function useTasaSeguroDefecto() {
  const q = useSystemSetting(CLAVE_TASA_SEGURO, String(TASA_SEGURO_INICIAL));
  return { tasa: normalizarTasaSeguro(q.data?.value), cargada: q.isSuccess || q.isError };
}
