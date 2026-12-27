export type EditorExpediente = {
  hayCambios: boolean;
  pendiente: boolean;
  /** Marca borradores de productos o Valores CIF que cambian XML/PDF del Expediente. */
  afectaDocumentos?: boolean;
  guardar: () => Promise<unknown>;
  /** Solo los formularios de ventana (borradores) se pueden descartar desde el encabezado. */
  descartar?: () => void;
  /** Restablece únicamente cambios locales de la ficha al último guardado. */
  cancelar?: () => void;
};

/** Los editores se consultan justo antes de guardar, no al cambiar de ficha. */
export class GuardadoExpediente {
  private editores = new Map<string, EditorExpediente>();
  private listeners = new Set<() => void>();
  private guardando: Promise<void> | null = null;
  estado: "ok" | "error" | null = null;
  guardados = 0;
  revision = 0;
  subscribe = (listener: () => void) => { this.listeners.add(listener); return () => { this.listeners.delete(listener); }; };
  private emitir() { this.revision++; this.listeners.forEach((l) => l()); }
  registrar(id: string, editor: EditorExpediente) { this.editores.set(id, editor); if (editor.hayCambios) this.estado = null; this.emitir(); }
  retirar(id: string) { this.editores.delete(id); this.emitir(); }
  get hayCambios() { return [...this.editores.values()].some((e) => e.hayCambios); }
  /** Solo los cambios que alteran la mercancía o los Valores CIF exigen confirmar antes de generar. */
  get hayCambiosDocumentos() { return [...this.editores.values()].some((e) => e.hayCambios && e.afectaDocumentos); }
  get hayDescartables() { return [...this.editores.values()].some((e) => e.hayCambios && e.descartar); }
  get pendiente() { return this.guardando !== null || [...this.editores.values()].some((e) => e.pendiente); }
  /** Abandona los borradores de ventanas sin tocar las fichas editadas directamente. */
  descartar = () => {
    if (this.pendiente) return;
    for (const editor of [...this.editores.values()]) if (editor.hayCambios && editor.descartar) editor.descartar();
    this.estado = null;
    this.emitir();
  };
  guardar = (): Promise<void> => {
    if (this.guardando) return this.guardando;
    const tareas = [...this.editores.values()].filter((e) => e.hayCambios);
    if (!tareas.length) return Promise.resolve();
    const trabajo = async () => {
      try {
        // No reejecutar los editores ya guardados si otra ficha falla.
        for (const editor of tareas) await editor.guardar();
        this.estado = "ok";
        this.guardados++;
      } catch (error) { this.estado = "error"; throw error; }
      finally { this.guardando = null; this.emitir(); }
    };
    this.guardando = Promise.resolve().then(trabajo);
    this.emitir();
    return this.guardando;
  };
  cancelarEdicion = (): boolean => {
    if (this.pendiente) return false;
    const cambios = [...this.editores.values()].filter((e) => e.hayCambios);
    if (cambios.some((e) => !e.cancelar && !e.descartar)) return false;
    for (const editor of cambios) (editor.cancelar ?? editor.descartar)?.();
    this.estado = null;
    this.emitir();
    return true;
  };
}

/** Campos de Valores CIF que deben quedar guardados antes de emitir un documento. */
export const CAMPOS_VALORES_CIF = ["total_fob", "seguro", "seguro_modo", "seguro_tasa", "flete", "otros", "total_cif"] as const;

/** Compara solo Valores CIF: una edición de cliente, observaciones o logística no abre el aviso. */
export function hayCambiosValoresCif(anterior: Record<string, unknown> | null | undefined, actual: Record<string, unknown>): boolean {
  return CAMPOS_VALORES_CIF.some((campo) => JSON.stringify(anterior?.[campo] ?? null) !== JSON.stringify(actual[campo] ?? null));
}
