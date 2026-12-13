import { useCallback, useEffect, useRef, useState } from "react";
import { Columns3, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuCheckboxItem, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { supabase } from "@/integrations/supabase/client";
import { elegirPreferenciaSincronizada, guardarPreferenciaCuenta, leerPreferenciaCuenta } from "@/lib/preferencias-cuenta";
import { COLUMNAS_CXP, ETIQUETAS_COLUMNAS_CXP, alternarColumnaCxp, normalizarColumnasCxp, type ColumnaCxp, type PreferenciasColumnasCxp } from "@/lib/cxp-columnas";

const CLAVE_CUENTA = "cxp-columnas-v1";
const claveLocal = (usuarioId: string) => `adecomex:cxp-columnas:v1:${usuarioId}`;

function leerLocal(usuarioId: string): PreferenciasColumnasCxp {
  try { return normalizarColumnasCxp(JSON.parse(localStorage.getItem(claveLocal(usuarioId)) ?? "null")); } catch { return normalizarColumnasCxp(null); }
}
function guardarLocal(usuarioId: string, pref: PreferenciasColumnasCxp) {
  try { localStorage.setItem(claveLocal(usuarioId), JSON.stringify(pref)); } catch { /* sin almacenamiento local: queda la copia de la cuenta */ }
}

/** Columnas elegidas por la persona: se guardan en su cuenta con copia local; abrir la pantalla nunca escribe. */
export function useColumnasCxp(usuarioId: string | undefined) {
  const [pref, setPref] = useState<PreferenciasColumnasCxp>(() => normalizarColumnasCxp(null));
  const prefRef = useRef(pref);
  const instalar = useCallback((siguiente: PreferenciasColumnasCxp) => { prefRef.current = siguiente; setPref(siguiente); }, []);

  useEffect(() => {
    if (!usuarioId) return;
    let vivo = true;
    const local = leerLocal(usuarioId);
    instalar(local);
    leerPreferenciaCuenta(supabase, usuarioId, CLAVE_CUENTA).then((remota) => {
      if (!vivo) return;
      const { valor, subir } = elegirPreferenciaSincronizada(local, remota, normalizarColumnasCxp);
      instalar(valor);
      // Solo se sube una elección real hecha sin conexión, nunca los valores iniciales.
      if (subir && local.actualizadoEn) void guardarPreferenciaCuenta(supabase, usuarioId, CLAVE_CUENTA, local).catch(() => {});
      else if (!subir) guardarLocal(usuarioId, valor);
    }).catch(() => {});
    return () => { vivo = false; };
  }, [usuarioId, instalar]);

  const guardar = useCallback((siguiente: PreferenciasColumnasCxp) => {
    instalar(siguiente);
    if (!usuarioId) return;
    guardarLocal(usuarioId, siguiente);
    void guardarPreferenciaCuenta(supabase, usuarioId, CLAVE_CUENTA, siguiente).catch(() => {});
  }, [usuarioId, instalar]);

  const alternar = useCallback((columna: ColumnaCxp, visible: boolean) => guardar(alternarColumnaCxp(prefRef.current, columna, visible, new Date())), [guardar]);
  const restablecer = useCallback(() => guardar({ ...normalizarColumnasCxp(null), actualizadoEn: new Date().toISOString() }), [guardar]);
  return { pref, alternar, restablecer };
}

export function ColumnasCxpMenu({ pref, alternar, restablecer }: ReturnType<typeof useColumnasCxp>) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button type="button" variant="outline" className="shrink-0" title="Elegir las columnas de la tabla">
          <Columns3 className="mr-1 h-4 w-4" aria-hidden /> Columnas
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56">
        <DropdownMenuLabel>Columnas visibles</DropdownMenuLabel>
        <DropdownMenuCheckboxItem checked disabled>Proveedor</DropdownMenuCheckboxItem>
        {COLUMNAS_CXP.map((c) => (
          <DropdownMenuCheckboxItem key={c} checked={!pref.ocultas.includes(c)} onSelect={(e) => e.preventDefault()} onCheckedChange={(v) => alternar(c, v === true)}>
            {ETIQUETAS_COLUMNAS_CXP[c]}
          </DropdownMenuCheckboxItem>
        ))}
        <DropdownMenuCheckboxItem checked disabled>Acciones</DropdownMenuCheckboxItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={restablecer}><RotateCcw className="mr-2 h-4 w-4" aria-hidden /> Restablecer columnas</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
