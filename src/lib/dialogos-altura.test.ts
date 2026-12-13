import { describe, expect, it } from "vitest";
import { TOPE_ALTURA_DIALOGO, tieneAlturaPropia } from "@/components/ui/dialog";

// Guardia de estructura (sin navegador). La medición real en pantalla está en
// tests/navegador/dialogos_altura.py, que abre los cuadros y falla si alguno
// supera la ventana o deja «Guardar» fuera de la vista.
const fuentes = import.meta.glob("/src/**/*.tsx", { query: "?raw", eager: true, import: "default" }) as Record<string, string>;
const aperturas = Object.entries(fuentes)
  .filter(([ruta]) => !ruta.includes("/components/ui/"))
  .flatMap(([ruta, texto]) => [...texto.matchAll(/<(?:Alert)?DialogContent\b[^>]*>/g)].map((m) => ({ ruta, etiqueta: m[0] })));

const FORMULARIOS_FIJOS: Array<[string, string]> = [
  ["/src/routes/_authenticated/admin.cuentas-por-pagar.tsx", "Nueva cuenta por pagar"],
  ["/src/routes/_authenticated/admin.gastos-operativos.tsx", "Nuevo gasto operativo"],
  ["/src/components/factura-ecf-selector.tsx", "Registrar factura"],
  ["/src/routes/_authenticated/admin.plantillas-documentos.tsx", "Nueva plantilla"],
  ["/src/routes/_authenticated/rrhh.empleados.index.tsx", "Nuevo empleado"],
  ["/src/routes/_authenticated/admin.novedades.tsx", "Agregar novedad"],
  ["/src/routes/_authenticated/academia.inscripciones.tsx", "Nueva inscripción"],
];

describe("altura de los cuadros de diálogo", () => {
  it("la pieza común limita la altura a la ventana y desplaza por dentro", () => {
    expect(TOPE_ALTURA_DIALOGO).toContain("max-h-[calc(100dvh-2rem)]");
    expect(TOPE_ALTURA_DIALOGO).toContain("overflow-y-auto");
    expect(fuentes["/src/components/ui/alert-dialog.tsx"]).toContain("max-h-[calc(100dvh-2rem)] overflow-y-auto");
  });

  it("los visores con altura propia conservan sus clases; el resto recibe el tope", () => {
    expect(tieneAlturaPropia("flex h-[85vh] w-[95vw] max-w-5xl flex-col gap-0 p-0")).toBe(true);
    expect(tieneAlturaPropia("max-w-2xl")).toBe(false);
    expect(tieneAlturaPropia("max-w-lg max-h-[85vh] overflow-y-auto")).toBe(false);
    expect(tieneAlturaPropia(undefined)).toBe(false);
  });

  it("ningún cuadro anula el tope ni fija una altura mayor que la ventana", () => {
    expect(aperturas.length).toBeGreaterThan(100);
    const malos = aperturas.filter(({ etiqueta }) => {
      const alturas = [...etiqueta.matchAll(/(?:^|[\s"'`])(?:max-)?h-\[(\d+)(?:d|s|l)?vh\]/g)].map((m) => Number(m[1]));
      return /max-h-none|\bh-screen\b|overflow-visible|overflow-y-visible/.test(etiqueta) || alturas.some((a) => a > 95);
    });
    expect(malos.map((m) => `${m.ruta}: ${m.etiqueta}`)).toEqual([]);
  });

  it.each(FORMULARIOS_FIJOS)("%s mantiene título y botones fijos («%s»)", (ruta, marca) => {
    const texto = fuentes[ruta] ?? "";
    const cuadros = texto.split("<DialogContent").slice(1).map((t) => "<DialogContent" + t.slice(0, t.indexOf("</DialogContent>")));
    const cuadro = cuadros.find((c) => c.includes(marca)) ?? "";
    expect(cuadro.startsWith("<DialogContent fijo")).toBe(true);
    expect(cuadro).toContain("<DialogBody");
    const pie = cuadro.indexOf("<DialogFooter");
    expect(pie).toBeGreaterThan(cuadro.lastIndexOf("</DialogBody>"));
  });
});
