import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { fmtRD } from "@/lib/facturas-ecf";
import { etiquetaMotivoCargo } from "@/lib/transporte-facturacion";

const fecha = (iso: string) => { const [a, m, d] = iso.slice(0, 10).split("-"); return `${d}/${m}/${a}`; };

/** Cargos adicionales del Transporte (solo lectura): se registran al vincular una factura que supera el total del pedido. */
export function TransporteCargosAdicionales({ transporteId, totalBase }: { transporteId: string; totalBase: number | null }) {
  const { data: cargos = [] } = useQuery({
    queryKey: ["transporte-cargos-adicionales", transporteId],
    queryFn: async () => {
      const { data, error } = await supabase.from("transporte_cargos_adicionales")
        .select("id,monto,motivo,nota,created_at,created_by,facturas_ecf(encf,eliminado_en)").eq("transporte_id", transporteId).is("retirado_en", null).order("created_at");
      if (error) throw error;
      const filas = (data ?? []).filter((c) => !c.facturas_ecf?.eliminado_en);
      const ids = [...new Set(filas.map((c) => c.created_by).filter((x): x is string => !!x))];
      const nombres = new Map<string, string>();
      if (ids.length) {
        const { data: p } = await supabase.from("profiles").select("id,nombre").in("id", ids);
        for (const u of p ?? []) if (u.nombre) nombres.set(u.id, u.nombre);
      }
      return filas.map((c) => ({ ...c, usuario: c.created_by ? nombres.get(c.created_by) ?? null : null }));
    },
  });
  if (!cargos.length) return null;
  const suma = Math.round(cargos.reduce((s, c) => s + (Number(c.monto) || 0), 0) * 100) / 100;
  return (
    <div className="rounded-md border bg-muted/30 p-2 text-xs space-y-1" data-transporte-cargos>
      <p className="font-semibold">
        Cargos adicionales: <span className="tabular-nums">{fmtRD(suma)}</span>
        {totalBase != null && <span className="font-normal text-muted-foreground"> · Total del pedido {fmtRD(totalBase)} + cargos = <span className="tabular-nums text-foreground">{fmtRD(totalBase + suma)}</span></span>}
      </p>
      <ul className="space-y-0.5">
        {cargos.map((c) => (
          <li key={c.id} className="flex flex-wrap gap-x-2 text-muted-foreground">
            <span className="tabular-nums font-medium text-foreground">{fmtRD(Number(c.monto) || 0)}</span>
            <span>{etiquetaMotivoCargo(c.motivo)}</span>
            <span>Factura {c.facturas_ecf?.encf ?? "—"}</span>
            <span>{c.usuario ?? "Usuario"} · {fecha(c.created_at)}</span>
            {c.nota && <span className="break-words">Nota: {c.nota}</span>}
          </li>
        ))}
      </ul>
    </div>
  );
}
