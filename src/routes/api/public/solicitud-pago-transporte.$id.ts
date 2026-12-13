import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "content-type",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
};

export const Route = createFileRoute("/api/public/solicitud-pago-transporte/$id")({
  server: {
    handlers: {
      OPTIONS: async () => new Response(null, { status: 204, headers: CORS }),
      GET: async ({ params }) => {
        const parsed = z.string().uuid().safeParse(params.id);
        if (!parsed.success) {
          return Response.json({ error: "No encontrada" }, { status: 404, headers: CORS });
        }

        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const { data, error } = await (supabaseAdmin as any)
          .from("solicitudes_pago_transporte")
          .select(
            "numero_control, numero_viaje, transporte_id, transportista_nombre, transportista_rnc, telefono, referencia_viaje, placa_contenedor, cantidad_viajes, precio_viaje, porcentaje_margen, monto, descuento_cxc, factura_costo_numero, factura_costo_fecha, moneda, descripcion, created_at, clientes(nombre)",
          )
          .eq("id", parsed.data)
          .maybeSingle();

        if (error || !data) {
          return Response.json({ error: "No encontrada" }, { status: 404, headers: CORS });
        }

        // Un viaje puede tener varios pagos: el transporte vinculado prevalece
        // sobre el TR reservado individualmente al crear cada solicitud.
        // lectura-acotada: se filtra por el transporte o por la solicitud y pide una sola fila.
        const transporte = (supabaseAdmin as any).from("transportes").select("numero_viaje");
        const { data: t } = data.transporte_id
          ? await transporte.eq("id", data.transporte_id).maybeSingle()
          : await transporte.eq("solicitud_pago_id", parsed.data)
              .order("created_at", { ascending: true }).limit(1).maybeSingle();

        const { clientes, transporte_id, ...rest } = data as any;
        return Response.json(
          {
            solicitud: {
              ...rest,
              cliente_nombre: clientes?.nombre ?? null,
              numero_viaje: t?.numero_viaje || data.numero_viaje || null,
            },
          },
          { headers: CORS },
        );
      },
    },
  },
});
