import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Columns3, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuCheckboxItem, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { supabase } from "@/integrations/supabase/client";
import { elegirPreferenciaSincronizada, guardarPreferenciaCuenta, leerPreferenciaCuenta } from "@/lib/preferencias-cuenta";
import {
  alternarColumnaTabla, columnasVisiblesTabla, normalizarColumnasTabla, restablecerColumnasTabla,
  type ColumnaTabla, type PreferenciasColumnasTabla,
} from "@/lib/tabla-columnas";

/**
 * Columnas elegidas por la persona en una tabla de la zona común: se guardan en su
 * cuenta con copia local; abrir la pantalla nunca escribe. `tabla` identifica la
 * pantalla y `columnas` debe ser una constante del módulo.
 */
export function useColumnasTabla<Id extends string>(usuarioId: string | undefined, tabla: string, columnas: readonly ColumnaTabla<Id>[]) {
  const claveCuenta = `tabla-columnas:${tabla}:v1`;
  const [pref, setPref] = useState<PreferenciasColumnasTabla<Id>>(() => normalizarColumnasTabla(columnas, null));
  const prefRef = useRef(pref);
  const instalar = useCallback((siguiente: PreferenciasColumnasTabla<Id>) => { prefRef.current = siguiente; setPref(siguiente); }, []);

  useEffect(() => {
    if (!usuarioId) return;
    let vivo = true;
    const claveLocal = `adecomex:${claveCuenta}:${usuarioId}`;
    const normalizar = (v: unknown) => normalizarColumnasTabla(columnas, v);
    let local = normalizar(null);
    try { local = normalizar(JSON.parse(localStorage.getItem(claveLocal) ?? "null")); } catch { /* sin copia local */ }
    instalar(local);
    leerPreferenciaCuenta(supabase, usuarioId, claveCuenta).then((remota) => {
      if (!vivo) return;
      const { valor, subir } = elegirPreferenciaSincronizada(local, remota, normalizar);
      instalar(valor);
      // Solo se sube una elección real hecha sin conexión, nunca los valores iniciales.
      if (subir && local.actualizadoEn) void guardarPreferenciaCuenta(supabase, usuarioId, claveCuenta, local).catch(() => {});
      else if (!subir) { try { localStorage.setItem(claveLocal, JSON.stringify(valor)); } catch { /* queda la copia de la cuenta */ } }
    }).catch(() => {});
    return () => { vivo = false; };
  }, [usuarioId, claveCuenta, columnas, instalar]);

  const guardar = useCallback((siguiente: PreferenciasColumnasTabla<Id>) => {
    instalar(siguiente);
    if (!usuarioId) return;
    try { localStorage.setItem(`adecomex:${claveCuenta}:${usuarioId}`, JSON.stringify(siguiente)); } catch { /* queda la copia de la cuenta */ }
    void guardarPreferenciaCuenta(supabase, usuarioId, claveCuenta, siguiente).catch(() => {});
  }, [usuarioId, claveCuenta, instalar]);

  const alternar = useCallback((columna: Id, visible: boolean) => guardar(alternarColumnaTabla(columnas, prefRef.current, columna, visible, new Date())), [guardar, columnas]);
  const restablecer = useCallback(() => guardar(restablecerColumnasTabla(columnas, new Date())), [guardar, columnas]);
  const visibles = useMemo(() => new Set(columnasVisiblesTabla(columnas, pref)), [columnas, pref]);
  const ve = useCallback((columna: Id) => visibles.has(columna), [visibles]);
  return { columnas, ve, cantidad: visibles.size, alternar, restablecer };
}

export function ColumnasTablaMenu<Id extends string>({ columnas, ve, alternar, restablecer, alRestablecer }: ReturnType<typeof useColumnasTabla<Id>> & {
  /** Extra reset of the same table (e.g. a dragged column order), so one «Restablecer columnas» restores everything. */
  alRestablecer?: () => void;
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button type="button" variant="outline" size="sm" className="shrink-0" title="Elegir las columnas de la tabla">
          <Columns3 className="mr-1 h-4 w-4" aria-hidden /> Columnas
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56">
        <DropdownMenuLabel>Columnas visibles</DropdownMenuLabel>
        {columnas.map((c) => c.fija
          ? <DropdownMenuCheckboxItem key={c.id} checked disabled>{c.etiqueta}</DropdownMenuCheckboxItem>
          : (
            <DropdownMenuCheckboxItem key={c.id} checked={ve(c.id)} onSelect={(e) => e.preventDefault()} onCheckedChange={(v) => alternar(c.id, v === true)}>
              {c.etiqueta}
            </DropdownMenuCheckboxItem>
          ))}
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={() => { restablecer(); alRestablecer?.(); }}><RotateCcw className="mr-2 h-4 w-4" aria-hidden /> Restablecer columnas</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
