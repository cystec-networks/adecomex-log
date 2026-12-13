import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";
import { MODELO_EXTRACCION } from "./ia-consumo";
import { callGateway } from "./ai-gateway.server";
import { INSTRUCCIONES_LECTURA_FACTURA, normalizarLecturaFactura, type LecturaFactura } from "./factura-proveedor";

const Input = z.object({
  filename: z.string(),
  mime: z.string(),
  base64: z.string().min(20),
});

/**
 * Lee una factura de proveedor para Cuentas por Pagar. El lector devuelve los datos tal como están
 * impresos; fechas, comprobante, moneda e importes se normalizan con reglas fijas en `factura-proveedor`.
 */
export const extractCuentaPorPagarFromDocument = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => Input.parse(data))
  .handler(async ({ data }): Promise<LecturaFactura> => {
    const dataUrl = `data:${data.mime};base64,${data.base64}`;
    const isPdf = data.mime === "application/pdf";
    const raw = await callGateway({
      funcion: "cuenta_por_pagar",
      model: MODELO_EXTRACCION,
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: INSTRUCCIONES_LECTURA_FACTURA },
        {
          role: "user",
          content: [
            { type: "text", text: "Extrae los datos de la factura adjunta." },
            isPdf
              ? { type: "file", file: { filename: data.filename, file_data: dataUrl } }
              : { type: "image_url", image_url: { url: dataUrl } },
          ],
        },
      ],
    });

    let parsed: unknown = {};
    try {
      parsed = JSON.parse(raw);
    } catch {
      const m = raw.match(/\{[\s\S]*\}/);
      if (m) { try { parsed = JSON.parse(m[0]); } catch { parsed = {}; } }
    }
    return normalizarLecturaFactura(parsed);
  });
