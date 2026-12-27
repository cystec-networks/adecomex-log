import { describe, expect, it } from "vitest";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

/**
 * Structure of every screen that adopted the common table zone (`tabla-zona`).
 * It fails when a screen puts a second scroll or the old sticky header inside the zone,
 * leaves a fixed `colSpan` that ignores the «Columnas» menu, or drops Acciones/«Columnas»
 * without a written reason.
 */
const RAIZ = join(process.cwd(), "src");
const archivos = (dir: string): string[] => readdirSync(dir).flatMap((n) => {
  const ruta = join(dir, n);
  return statSync(ruta).isDirectory() ? archivos(ruta) : /\.tsx$/.test(n) ? [ruta] : [];
});
const corto = (ruta: string) => ruta.slice(RAIZ.length + 1);
const adoptadas = [...archivos(join(RAIZ, "routes")), ...archivos(join(RAIZ, "components"))]
  .filter((ruta) => !ruta.endsWith("tabla-zona.tsx"))
  .map((ruta) => ({ ruta: corto(ruta), texto: readFileSync(ruta, "utf8") }))
  .filter((a) => a.texto.includes("<ZonaTabla"));

/** Tablas sin columna de acciones: el motivo queda escrito. */
const SIN_ACCIONES: Record<string, string> = {
  "routes/_authenticated/consulta-arancelaria.tsx": "Lista de consulta: la fila entera abre el detalle; no hay botones por fila.",
  "routes/_authenticated/admin.honorarios-terceros.tsx": "Sin columna de botones: la fila se elige con su casilla y el selector de Estado sigue en su columna de datos.",
  "routes/_authenticated/admin.reembolsos.tsx": "Sin columna de botones: la fila se elige con su casilla y el pago se marca desde la barra de la tabla.",
};
/** Zonas alojadas en un componente: la página que las contiene aporta PaginaTabla. */
const ALOJADAS: Record<string, string> = {
  "components/correos/registro-correos.tsx": "routes/_authenticated/expedientes.correo.tsx",
  "components/documentos-papelera-lote.tsx": "routes/_authenticated/expedientes.papelera.tsx",
};
/** `colSpan` fijos permitidos, con motivo. */
const COLSPAN_FIJO: Record<string, string> = {
  "routes/_authenticated/admin.cuentas-por-cobrar.tsx": "Tabla anidada del historial de pagos y celdas del pie que suman columnas contiguas calculadas.",
  "routes/_authenticated/admin.conciliacion-bancaria.tsx": "Tablas de los cuadros de diálogo del mismo archivo, fuera de la zona.",
  "routes/_authenticated/admin.solicitudes-pago-transporte.tsx": "Tablas de los cuadros de diálogo del mismo archivo, fuera de la zona.",
};

/** Texto entre cada <ZonaTabla …> y su cierre. */
const zonas = (texto: string) => [...texto.matchAll(/<ZonaTabla\b[^>]*>([\s\S]*?)<\/ZonaTabla>/g)].map((m) => m[0]);

describe("zona común de tablas: estructura", () => {
  it("cubre las pantallas adoptadas en los cuatro tramos", () => {
    const rutas = adoptadas.map((a) => a.ruta);
    for (const esperada of [
      "routes/_authenticated/admin.solicitudes-pago-transferencia.tsx", "routes/_authenticated/admin.facturacion.tsx",
      "routes/_authenticated/admin.cuentas-por-cobrar.tsx", "routes/_authenticated/permisos.index.tsx", "routes/_authenticated/transportes.index.tsx",
      "routes/_authenticated/admin.catalogo-productos-dga.tsx", "routes/_authenticated/admin.solicitudes-pago-transporte.tsx",
      "routes/_authenticated/expedientes.correo.tsx", "components/correos/registro-correos.tsx", "routes/_authenticated/admin.archivos-sin-uso.tsx",
      "routes/_authenticated/consulta-arancelaria.tsx", "routes/_authenticated/admin.conciliacion-bancaria.tsx",
      "routes/_authenticated/expedientes.papelera.tsx", "components/documentos-papelera-lote.tsx",
      "routes/_authenticated/clientes.tsx", "routes/_authenticated/cotizaciones.index.tsx", "routes/_authenticated/ordenes.index.tsx",
      "routes/_authenticated/almacen.index.tsx", "routes/_authenticated/admin.honorarios-terceros.tsx", "routes/_authenticated/admin.reembolsos.tsx",
    ]) expect(rutas, esperada).toContain(esperada);
  });

  it.each(adoptadas)("$ruta: página, nombre de la zona y un solo desplazamiento", ({ ruta, texto }) => {
    const pagina = ALOJADAS[ruta] ? readFileSync(join(RAIZ, ALOJADAS[ruta]), "utf8") : texto;
    expect(pagina, "la página usa PaginaTabla").toContain("<PaginaTabla");
    const todas = zonas(texto);
    expect(todas.length).toBeGreaterThan(0);
    for (const zona of todas) {
      expect(zona, "cada zona lleva nombre para lectores de pantalla").toMatch(/^<ZonaTabla\b[^>]*aria-label=/);
      expect(zona, "sin encabezado fijo antiguo dentro de la zona").not.toContain("sticky-table-header");
      expect(zona, "sin segundo desplazamiento dentro de la zona").not.toMatch(/className="[^"]*\b(overflow-auto|overflow-x-auto|overflow-y-auto|max-h-\[\d+vh\])/);
      expect(zona, "un encabezado por tabla").toContain("<thead");
    }
    expect(texto, "ContenidoTabla sin tope ni desplazamiento propios").not.toMatch(/<ContenidoTabla[^>]*(overflow-|max-h-)/);
  });

  it.each(adoptadas)("$ruta: Acciones fija y menú «Columnas», o motivo escrito", ({ ruta, texto }) => {
    if (SIN_ACCIONES[ruta]) expect(SIN_ACCIONES[ruta].length).toBeGreaterThan(20);
    else for (const zona of zonas(texto)) {
      expect(zona, "encabezado de acciones marcado").toMatch(/<th\b[^>]*data-tabla-acciones|<TableHead\b[^>]*data-tabla-acciones/);
      expect(zona, "celdas de acciones marcadas").toMatch(/<td\b[^>]*data-tabla-acciones|<TableCell\b[^>]*data-tabla-acciones/);
    }
    expect(texto, "menú Columnas").toContain("<ColumnasTablaMenu");
    expect(texto, "preferencia por persona").toContain("useColumnasTabla(");
  });

  it.each(adoptadas)("$ruta: grupos, detalles y vacíos del ancho de las columnas visibles", ({ ruta, texto }) => {
    const fijos = zonas(texto).flatMap((zona) => [...zona.matchAll(/colSpan=\{(\d+)\}/g)].map((m) => Number(m[1]))).filter((n) => n > 2);
    if (COLSPAN_FIJO[ruta]) expect(COLSPAN_FIJO[ruta].length).toBeGreaterThan(20);
    else expect(fijos, "colSpan fijo dentro de la zona").toEqual([]);
  });

  /** Tramo 4: la columna que identifica la fila queda fija a la izquierda en encabezado y filas. */
  it.each([
    "routes/_authenticated/clientes.tsx", "routes/_authenticated/cotizaciones.index.tsx", "routes/_authenticated/ordenes.index.tsx",
    "routes/_authenticated/almacen.index.tsx", "routes/_authenticated/admin.honorarios-terceros.tsx", "routes/_authenticated/admin.reembolsos.tsx",
  ])("%s: identificación fija a la izquierda", (ruta) => {
    const texto = adoptadas.find((a) => a.ruta === ruta)?.texto ?? "";
    for (const zona of zonas(texto)) {
      expect(zona, "encabezado de identificación marcado").toMatch(/<(th|Th)\b[^>]*(data-tabla-id|\bfijo\b)/);
      expect(zona, "celda de identificación marcada").toMatch(/<td\b[^>]*data-tabla-id/);
    }
  });

  it("los motivos escritos corresponden a pantallas adoptadas", () => {
    const rutas = new Set(adoptadas.map((a) => a.ruta));
    for (const ruta of [...Object.keys(SIN_ACCIONES), ...Object.keys(ALOJADAS), ...Object.keys(COLSPAN_FIJO)]) expect(rutas.has(ruta), ruta).toBe(true);
  });
});
