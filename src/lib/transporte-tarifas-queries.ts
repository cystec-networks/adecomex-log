import { supabase } from "@/integrations/supabase/client";
import { leerPaginado } from "./lectura-completa";
export async function leerTarifasCliente() {
  const { data } = await leerPaginado(() => supabase.from("transporte_tarifas_cliente").select("*").eq("activo", true), "tarifas de venta al cliente");
  return data;
}