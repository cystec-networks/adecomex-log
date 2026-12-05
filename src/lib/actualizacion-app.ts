/** Commit o bundle principal incrustado en el HTML; ambos cambian al publicar. */
export function identificadorVersionHtml(html: string): string | null {
  const commit = html.match(/data-commit-sha=["']([a-f0-9]{7,64})["']/i)?.[1];
  if (commit) return `commit:${commit}`;
  const bundle = html.match(/["'](\/assets\/index-[A-Za-z0-9_-]+\.js)["']/)?.[1];
  return bundle ? `bundle:${bundle}` : null;
}

export function hayNuevaVersion(actual: string | null, publicada: string | null): boolean {
  return Boolean(actual && publicada && actual !== publicada);
}

type PrepararRecarga = () => Promise<string | void>;
let prepararRecarga: PrepararRecarga | null = null;

/** El visor local registra cómo preservar sus bytes antes de una recarga manual. */
export function registrarPreparacionRecarga(preparar: PrepararRecarga): () => void {
  prepararRecarga = preparar;
  return () => { if (prepararRecarga === preparar) prepararRecarga = null; };
}

export async function recargarAplicacion(): Promise<void> {
  const destino = await prepararRecarga?.();
  if (typeof destino === "string" && destino) window.location.assign(destino);
  else window.location.reload();
}
