export const ESPERA_DOCUMENTO_MS = 45_000;
export const CONCURRENCIA_PAQUETE = 2;

export function causaDescarga(error: unknown): string {
  const texto = error instanceof Error ? error.message : String(error);
  if (/tiempo de espera|abort|timeout/i.test(texto)) return "se agotó el tiempo de espera de descarga";
  if (/404|not found|not_found|non.?existent/i.test(texto)) return "archivo no encontrado";
  if (/401|403|expired|expir|jwt|token/i.test(texto)) return "enlace vencido o acceso no autorizado";
  if (/fetch|network|red|connection/i.test(texto)) return "problema de conexión a la red";
  return texto || "no se pudo obtener el archivo";
}

/** Un enlace nuevo por intento; el plazo cubre firma, descarga y lectura de bytes. */
export async function descargarDocumentoPaquete(
  nombre: string,
  firmar: () => Promise<string>,
  fetchArchivo: typeof fetch = fetch,
  esperaMs = ESPERA_DOCUMENTO_MS,
): Promise<Uint8Array> {
  let ultimo: unknown;
  for (let intento = 0; intento < 2; intento++) {
    const controller = new AbortController();
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      const plazo = new Promise<never>((_, reject) => {
        timer = setTimeout(() => { controller.abort(); reject(new Error("Tiempo de espera agotado")); }, esperaMs);
      });
      return await Promise.race([plazo, (async () => {
        const url = await firmar();
        if (controller.signal.aborted) throw new Error("Tiempo de espera agotado");
        const res = await fetchArchivo(url, { signal: controller.signal, cache: "no-store" });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return new Uint8Array(await res.arrayBuffer());
      })()]);
    } catch (error) { ultimo = error; }
    finally { if (timer) clearTimeout(timer); }
  }
  throw new Error(`${nombre}: ${causaDescarga(ultimo)}. Se renovó el enlace y se reintentó una vez.`);
}

/** Conserva el orden original de las fuentes aunque las descargas terminen en otro orden. */
export async function mapearDescargasLimitadas<T, R>(items: T[], descargar: (item: T, indice: number) => Promise<R>): Promise<R[]> {
  const resultados: R[] = new Array(items.length);
  let siguiente = 0;
  let fallo = false;
  await Promise.all(Array.from({ length: Math.min(CONCURRENCIA_PAQUETE, items.length) }, async () => {
    while (!fallo && siguiente < items.length) {
      const indice = siguiente++;
      const item = items[indice];
      if (item === undefined) return;
      try { resultados[indice] = await descargar(item, indice); }
      catch (error) { fallo = true; throw error; }
    }
  }));
  return resultados;
}