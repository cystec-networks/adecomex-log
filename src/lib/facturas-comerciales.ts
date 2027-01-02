// Facturas comerciales de un Expediente (embarques consolidados: un BL, varias facturas de
// varios suplidores). Reglas puras compartidas por Documentos, el encabezado, Observaciones,
// el XML de la DGA y la recepción por correo. No enlaza líneas de mercancía con facturas.
export const TIPO_FACTURA_COMERCIAL = "Factura comercial";

/** Tipos del Checklist que admiten varios documentos a la vez (no son «casilla única»). */
export function admiteVariosDocumentos(tipo: string | null | undefined): boolean {
  return tipo === TIPO_FACTURA_COMERCIAL;
}

export type FacturaComercial = {
  id?: string | null;
  tipo?: string | null;
  storage_path?: string | null;
  referencia?: string | null;
  emitido_por?: string | null;
  orden_id?: string | null;
  created_at?: string | null;
  /** Datos impresos en la factura: fecha de emisión, orden de compra del cliente y moneda. */
  fecha_emision?: string | null;
  orden_compra?: string | null;
  moneda?: string | null;
  /** Importes propios de la factura (solo para el Cuadre; no alimentan Valores CIF). */
  incoterm?: string | null;
  valor_fob?: number | null;
  valor_flete?: number | null;
  valor_seguro?: number | null;
  valor_total?: number | null;
  /** Número de la Orden vinculada, cuando se leyó junto al documento. */
  orden_numero?: string | null;
  /** Pedido / PO del cliente de la Orden vinculada. */
  orden_pedido?: string | null;
  ordenes?: { numero?: string | null; pedido_cliente?: string | null } | null;
  /** Datos físicos leídos del PDF, usados solo para el Cuadre informativo. */
  lectura_operativa?: { datos?: Record<string, unknown> } | null;
};

const limpio = (v: unknown) => String(v ?? "").replace(/\s+/g, " ").trim();
const clave = (v: unknown) => limpio(v).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toUpperCase();

/** Facturas comerciales del Expediente, de la más antigua a la más reciente. */
export function facturasComerciales<T extends FacturaComercial>(documentos: readonly T[] | null | undefined): T[] {
  return (documentos ?? [])
    .filter((d) => d.tipo === TIPO_FACTURA_COMERCIAL && (limpio(d.storage_path) || limpio(d.referencia) || limpio(d.emitido_por)))
    .slice()
    .sort((a, b) => String(a.created_at ?? "").localeCompare(String(b.created_at ?? "")));
}

/** Suplidores distintos («emitido por») de las facturas, sin repetir por tildes o mayúsculas. */
export function suplidoresFacturas(facturas: readonly FacturaComercial[]): string[] {
  const vistos = new Map<string, string>();
  for (const f of facturas) {
    const nombre = limpio(f.emitido_por);
    if (nombre && !vistos.has(clave(nombre))) vistos.set(clave(nombre), nombre);
  }
  return [...vistos.values()];
}

/** Suplidor a mostrar: «Varios (N)» cuando las facturas son de más de un suplidor. */
export function etiquetaSuplidor(suplidorGuardado: string | null | undefined, facturas: readonly FacturaComercial[]): { texto: string; varios: string[] } {
  const suplidores = suplidoresFacturas(facturas);
  if (suplidores.length > 1) return { texto: `Varios (${suplidores.length})`, varios: suplidores };
  return { texto: limpio(suplidorGuardado), varios: [] };
}

/**
 * Documentos «Factura comercial» para el XML de la DGA: uno por factura con número. Sin ninguna
 * factura con número registrado devuelve vacío y el XML conserva su único documento de siempre.
 */
export function documentosFacturaXml(facturas: readonly FacturaComercial[]): Array<{ num: string; issuer: string }> {
  const vistos = new Set<string>();
  const salida: Array<{ num: string; issuer: string }> = [];
  for (const f of facturas) {
    const num = limpio(f.referencia);
    if (!num) continue;
    const issuer = limpio(f.emitido_por);
    const k = `${clave(num)}|${clave(issuer)}`;
    if (vistos.has(k)) continue;
    vistos.add(k);
    salida.push({ num, issuer });
  }
  return salida;
}

export type ModoPedido = "orden_o_factura" | "factura" | "orden";

/** Texto editable para Observaciones: «PED. a-b-c, SUPLIDOR 1, SUPLIDOR 2». Por factura: PO del cliente de la Orden, número de la Orden o N.º de factura. */
export function textoPedidosSuplidores(facturas: readonly FacturaComercial[], modo: ModoPedido = "orden_o_factura"): string {
  const pedidos: string[] = [];
  for (const f of facturas) {
    // Pedido/PO del cliente de la Orden; si falta, el número de la Orden.
    const orden = limpio(f.orden_pedido ?? f.ordenes?.pedido_cliente) || limpio(f.orden_numero ?? f.ordenes?.numero);
    const factura = limpio(f.referencia);
    const p = modo === "factura" ? factura : modo === "orden" ? orden : orden || factura;
    // Un mismo pedido puede llegar con barras, guiones o espacios distintos.
    const clavePedido = (v: string) => clave(v).replace(/[^A-Z0-9]/g, "");
    if (p && !pedidos.some((x) => clavePedido(x) === clavePedido(p))) pedidos.push(p);
  }
  const partes = [pedidos.length ? `PED. ${pedidos.join("-")}` : "", ...suplidoresFacturas(facturas)].filter(Boolean);
  return partes.join(", ");
}

/** N.º de factura y suplidor leídos de una factura (lectura automática), sin inventar valores. */
export function datosFacturaDesdeLectura(datos: Record<string, unknown> | null | undefined): { referencia: string | null; emitido_por: string | null } {
  const d = datos ?? {};
  return {
    referencia: limpio(d["factura_comercial"] ?? d["numero_documento"]).slice(0, 120) || null,
    emitido_por: limpio(d["suplidor"]).slice(0, 200) || null,
  };
}
