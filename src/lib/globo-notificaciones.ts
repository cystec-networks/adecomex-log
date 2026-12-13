/** Bell badge rule: only unread critical and high alerts add up; medium ones stay in the list. */
export type GravedadAviso = "critica" | "alta" | "media";

export function resumenGlobo(sinLeer: ReadonlyArray<{ severity: GravedadAviso; href?: string; id?: string }>) {
  const rango = { media: 0, alta: 1, critica: 2 } as const;
  const porExpediente = new Map<string, { severity: GravedadAviso }>();
  sinLeer.forEach((a, i) => {
    const key = a.href && /^\/expedientes\/[0-9a-f-]{36}/.test(a.href) ? a.href : a.id ?? `aviso:${i}`;
    const previo = porExpediente.get(key);
    if (!previo || rango[a.severity] > rango[previo.severity]) porExpediente.set(key, a);
  });
  const unicos = [...porExpediente.values()];
  const criticos = unicos.filter(a => a.severity === "critica").length;
  const altos = unicos.filter(a => a.severity === "alta").length;
  const medios = unicos.filter(a => a.severity === "media").length;
  const plural = (n: number, uno: string, varios: string) => `${n} ${n === 1 ? uno : varios}`;
  return {
    criticos, altos, medios,
    contador: criticos + altos,
    desglose: `${plural(criticos, "crítico", "críticos")} · ${plural(altos, "alto", "altos")} · ${plural(medios, "medio", "medios")} sin leer`,
  };
}
