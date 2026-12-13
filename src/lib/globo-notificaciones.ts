/** Bell badge rule: only unread critical and high alerts add up; medium ones stay in the list. */
export type GravedadAviso = "critica" | "alta" | "media";

export function resumenGlobo(sinLeer: ReadonlyArray<{ severity: GravedadAviso }>) {
  const criticos = sinLeer.filter(a => a.severity === "critica").length;
  const altos = sinLeer.filter(a => a.severity === "alta").length;
  const medios = sinLeer.filter(a => a.severity === "media").length;
  const plural = (n: number, uno: string, varios: string) => `${n} ${n === 1 ? uno : varios}`;
  return {
    criticos, altos, medios,
    contador: criticos + altos,
    desglose: `${plural(criticos, "crítico", "críticos")} · ${plural(altos, "alto", "altos")} · ${plural(medios, "medio", "medios")} sin leer`,
  };
}
