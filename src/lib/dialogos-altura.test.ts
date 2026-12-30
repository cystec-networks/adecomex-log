import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { TOPE_ALTURA_DIALOGO, modoDialogo, tieneAlturaPropia, tieneRellenoPropio } from "@/components/ui/dialog";

// Guardia de estructura (sin navegador). La medición real en pantalla está en
// tests/navegador/dialogos_altura.py, que abre los cuadros y falla si alguno supera
// la ventana, deja «Guardar» o el título fuera de la vista, o muestra doble barra.
//
// Norma: todo cuadro usa la cabecera y el pie comunes (DialogHeader / DialogFooter) y deja
// el desplazamiento a la pieza común. Un cuadro nuevo que no la cumpla hace fallar esta
// prueba, salvo que se anote abajo con su motivo.
const fuentes = import.meta.glob("/src/**/*.tsx", { query: "?raw", eager: true, import: "default" }) as Record<string, string>;

type Cuadro = { ruta: string; tipo: "DialogContent" | "AlertDialogContent"; etiqueta: string; texto: string };
const cuadros: Cuadro[] = Object.entries(fuentes)
  .filter(([ruta]) => !ruta.includes("/components/ui/") && !ruta.endsWith(".test.tsx"))
  .flatMap(([ruta, fuente]) =>
    [...fuente.matchAll(/<(DialogContent|AlertDialogContent)\b/g)].map((m) => {
      const tipo = m[1] as Cuadro["tipo"];
      let fin = m.index!;
      for (let llaves = 0; fin < fuente.length; fin++) {
        const c = fuente[fin];
        if (c === "{") llaves++;
        else if (c === "}") llaves--;
        else if (c === ">" && llaves === 0) break;
      }
      const cierre = fuente.indexOf(`</${tipo}>`, fin);
      return { ruta: ruta.replace("/src/", ""), tipo, etiqueta: fuente.slice(m.index!, fin + 1), texto: fuente.slice(m.index!, cierre < 0 ? undefined : cierre) };
    }),
  );
const dialogos = cuadros.filter((c) => c.tipo === "DialogContent");
const avisos = cuadros.filter((c) => c.tipo === "AlertDialogContent");
const esFijo = (c: Cuadro) => /^<DialogContent\s+fijo\b/.test(c.etiqueta);
const esVisor = (c: Cuadro) => /[\s"'`]h-\[/.test(c.etiqueta);
const titulo = (c: Cuadro) => (c.texto.match(/<(?:Alert)?DialogTitle[^>]*>\s*([^\n]{0,60})/)?.[1] ?? "(sin título)").replace(/<\/.*$/, "");
const nombre = (c: Cuadro) => `${c.ruta} · ${titulo(c)}`;

/** Visores y vistas previas: un cuadro con altura propia por archivo. Quedan fuera de la forma común. */
const VISORES: Record<string, string> = {
  "components/documento-preview-dialog.tsx": "Visor unificado de documentos: el PDF ocupa toda la altura y tiene su propia barra.",
  "components/generar-documento-dialog.tsx": "Editor y vista previa del documento generado desde plantilla, a pantalla casi completa.",
  "components/oficio-rectificacion-button.tsx": "Vista previa editable del Oficio de Rectificación, con hoja a tamaño real.",
  "components/paquete-vista-previa.tsx": "Vista previa del paquete antes de guardar: visor de PDF con barra propia.",
  "components/pdf-generado-preview-button.tsx": "Visor del PDF recién generado (Portada, Liquidación, Pre-Liquidación…).",
  "components/solicitud-pago-pdf-dialog.tsx": "Comprobante de solicitud de pago en PDF, con altura fija de visor.",
  "components/solicitud-reembolso-pdf-button.tsx": "Solicitud de Reembolso en PDF dentro del visor.",
  "components/normativa/visor-normativa-dialog.tsx": "Visor de normativa: PDF con buscador y paginación propios.",
  "components/novedades/enlace-novedad.tsx": "Aviso de novedad con su documento en el visor.",
  "routes/_authenticated/admin.facturacion.tsx": "Visor de la Factura e-CF generada o adjunta.",
  "routes/_authenticated/admin.honorarios-terceros.tsx": "Estado de cuenta de Honorarios en PDF (vista previa local).",
  "routes/_authenticated/admin.reembolsos.tsx": "Estado de cuenta de Reembolsos en PDF (vista previa local).",
};
// documento-historial no tiene altura propia: usa la forma común.

/** Confirmaciones cortas (AlertDialog): pregunta y dos botones; solo reciben el tope de altura. */
const CONFIRMACION = "Confirmación corta de";
const AVISOS: Array<[archivo: string, marca: string, motivo: string]> = [
  ["components/confirmar-ingreso-transporte.tsx", "Cambio en el ingreso del Transporte", `${CONFIRMACION} un cambio de ingreso.`],
  ["components/factura-ecf-selector.tsx", "Factura ya registrada", "Aviso corto de duplicado antes de registrar."],
  ["components/generacion-expediente-guardada.tsx", "Cambios sin guardar", `${CONFIRMACION} guardar antes de generar un documento.`],
  ["components/generar-documento-dialog.tsx", "Actualizar checklist", `${CONFIRMACION} actualizar el Checklist.`],
  ["components/generar-xml-certificado-origen.tsx", "¿Borrar todos los datos del certificado", `${CONFIRMACION} borrado de datos del certificado.`],
  ["components/prestamos-empleado.tsx", "¿Cancelar este préstamo?", `${CONFIRMACION} cancelar un préstamo.`],
  ["components/conciliacion/automatica-dialogs.tsx", "¿Deshacer toda la conciliación automática?", `${CONFIRMACION} deshacer la conciliación automática.`],
  ["components/conciliacion/deshacer-dialog.tsx", "¿Deshacer la conciliación?", `${CONFIRMACION} deshacer una conciliación.`],
  ["components/correos/registro-correos.tsx", "del registro?", `${CONFIRMACION} quitar correos del registro.`],
  ["components/correos/registro-correos.tsx", "¿Reemplazar el archivo de", `${CONFIRMACION} reemplazar el archivo de una casilla ocupada.`],
  ["components/correos/registro-correos.tsx", "¿Descartar este archivo?", `${CONFIRMACION} descartar un archivo llegado a una casilla ocupada.`],
  ["routes/_authenticated/academia.estudiantes.tsx", "Eliminar estudiante", `${CONFIRMACION} eliminar un estudiante.`],
  ["routes/_authenticated/admin.catalogo-productos-dga.tsx", "¿Eliminar producto del histórico?", `${CONFIRMACION} eliminar un producto del histórico.`],
  ["routes/_authenticated/admin.catalogo-viajes-transporte.tsx", "Eliminar viaje", `${CONFIRMACION} eliminar un viaje.`],
  ["routes/_authenticated/admin.cotizaciones-servicios.tsx", "¿Eliminar cotización", `${CONFIRMACION} eliminar una cotización.`],
  ["routes/_authenticated/admin.cuentas-por-pagar.tsx", "Vas a guardar sin la factura adjunta", "Aviso corto antes de guardar sin adjunto."],
  ["routes/_authenticated/admin.cuentas-por-pagar.tsx", "Ya existe una cuenta con este comprobante", "Aviso corto de comprobante duplicado."],
  ["routes/_authenticated/admin.cuentas-por-pagar.tsx", "Eliminar cuenta por pagar", `${CONFIRMACION} eliminar una cuenta por pagar.`],
  ["routes/_authenticated/admin.hitos-retroactivos.tsx", "¿Aplicar el lote de", `${CONFIRMACION} aplicar un lote de hitos.`],
  ["routes/_authenticated/admin.hitos-retroactivos.tsx", "¿Deshacer el lote completo?", `${CONFIRMACION} deshacer un lote de hitos.`],
  ["routes/_authenticated/admin.plantillas-documentos.tsx", "¿Eliminar la plantilla?", `${CONFIRMACION} eliminar una plantilla.`],
  ["routes/_authenticated/admin.solicitudes-pago-transferencia.tsx", "¿Enviar a papelera?", `${CONFIRMACION} enviar una solicitud a la papelera.`],
  ["routes/_authenticated/admin.solicitudes-pago-transporte.tsx", "Eliminar solicitud", `${CONFIRMACION} eliminar una solicitud de pago.`],
  ["routes/_authenticated/admin.usuarios.tsx", "¿Eliminar usuario?", `${CONFIRMACION} eliminar un usuario.`],
  ["routes/_authenticated/cotizaciones.index.tsx", "Mover a la papelera", `${CONFIRMACION} mover una cotización a la papelera.`],
  ["routes/_authenticated/expedientes.$id.tsx", "¿Agregar estos productos a la mercancía ya cargada?", `${CONFIRMACION} agregar productos leídos.`],
  ["routes/_authenticated/expedientes.$id.tsx", "¿Cambiar la tasa fija?", `${CONFIRMACION} cambio de tasa fija.`],
  ["routes/_authenticated/expedientes.$id.tsx", "Número de una Orden de Compras", `${CONFIRMACION} vincular el Expediente con la Orden del mismo número.`],
  ["routes/_authenticated/expedientes.index.tsx", "Mover a la papelera", `${CONFIRMACION} mover un Expediente a la papelera.`],
  ["routes/_authenticated/legal.documentos.index.tsx", "Eliminar documento", `${CONFIRMACION} eliminar un documento legal.`],
  ["routes/_authenticated/logistica.index.tsx", "Mover a la papelera", `${CONFIRMACION} mover una operación a la papelera.`],
  ["routes/_authenticated/ordenes.index.tsx", "Mover a la papelera", `${CONFIRMACION} mover una orden a la papelera.`],
  ["routes/_authenticated/permisos.index.tsx", "Mover a la papelera", `${CONFIRMACION} mover un permiso a la papelera.`],
  ["routes/_authenticated/rrhh.empleados.index.tsx", "Eliminar empleado", `${CONFIRMACION} eliminar un empleado.`],
  ["routes/_authenticated/rrhh.prestamos-terceros.index.tsx", "¿Cancelar este préstamo?", `${CONFIRMACION} cancelar un préstamo a tercero.`],
  ["routes/_authenticated/rrhh.prestamos-terceros.index.tsx", "¿Enviar a la papelera?", `${CONFIRMACION} enviar un préstamo a la papelera.`],
  ["routes/_authenticated/transportes.index.tsx", "Mover a la papelera", `${CONFIRMACION} mover un transporte a la papelera.`],
];

/** Botones de acción que, por decisión del dueño, también van fuera del pie. */
const ACCION_FUERA_DEL_PIE: Array<[archivo: string, marca: string, motivo: string]> = [
  ["routes/_authenticated/expedientes.$id.tsx", "Nuevo gasto", "«Guardar» también en la cabecera del gasto del Expediente (memoria: ventana de gasto operativo)."],
  ["routes/_authenticated/academia.estudiantes.tsx", "Nuevo estudiante", "Edición en línea del correo real del portal, dentro del formulario; no es la barra de acciones."],
  ["routes/_authenticated/clientes.tsx", "Nuevo cliente", "Edición en línea del correo real del portal, dentro del formulario; no es la barra de acciones."],
  ["routes/_authenticated/admin.gastos-operativos.tsx", "Nuevo gasto operativo", "«Guardar» arriba y al pie, pedido por el dueño (memoria: ventana de gasto operativo)."],
];

const sinPies = (c: Cuadro) => c.texto.replace(/<DialogFooter[\s\S]*?<\/DialogFooter>/g, "");
const botonesDeAccionFuera = (c: Cuadro) =>
  [...sinPies(c).matchAll(/<Button\b(?:[^>{]|\{(?:[^{}]|\{(?:[^{}]|\{[^{}]*\})*\})*\})*>([\s\S]{0,300}?)<\/Button>/g)]
    .map((m) => m[1].replace(/<[^>]*>/g, "").replace(/\{[^}]*\?\s*"[^"]*"\s*:\s*/g, "").replace(/[{}"'`]/g, "").trim())
    .filter((t) => /^(Guardar|Cancelar)\b/.test(t));

const comunes = dialogos.filter((c) => !esVisor(c));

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
    expect(cuadros.length).toBeGreaterThan(100);
    const malos = cuadros.filter(({ etiqueta, ruta }) => {
      const alturas = [...etiqueta.matchAll(/(?:^|[\s"'`])(?:max-)?h-\[(\d+)(?:d|s|l)?vh\]/g)].map((m) => Number(m[1]));
      // Única excepción: visor de paquetes al pulsar Pantalla completa (100dvh,
      // no más). El tamaño inicial sigue en 92dvh; título y pie permanecen fijos.
      const pantallaCompletaPaquete = ["components/paquete-vista-previa.tsx", "components/documento-preview-dialog.tsx"].includes(ruta)
        && etiqueta.includes("data-paquete-visor")
        && etiqueta.includes('pantallaCompleta ? "h-[100dvh]');
      return /max-h-none|\bh-screen\b|overflow-visible|overflow-y-visible/.test(etiqueta)
        || alturas.some((a) => a > 95 && !(pantallaCompletaPaquete && a === 100));
    });
    expect(malos.map(nombre)).toEqual([]);
  });
});

describe("forma común de los cuadros de diálogo", () => {
  it("la forma fija es el comportamiento por defecto de la pieza común", () => {
    expect(modoDialogo(undefined)).toBe("auto");
    expect(modoDialogo("max-w-2xl")).toBe("auto");
    expect(modoDialogo("w-[95vw] max-w-4xl overflow-x-hidden")).toBe("auto");
    expect(modoDialogo("max-w-2xl", true)).toBe("fijo");
    expect(modoDialogo("flex h-[85vh] w-[95vw] flex-col gap-0 p-0")).toBe("visor");
    expect(modoDialogo("max-w-md p-0")).toBe("libre");
    expect(tieneRellenoPropio("pointer-events-none place-items-center")).toBe(false);
    const estilos = readFileSync("src/styles.css", "utf8");
    expect(estilos).toMatch(/\[data-dialogo-auto\] \[data-slot="dialog-header"\] \{\s*position: sticky;\s*top: -1\.5rem;/);
    expect(estilos).toMatch(/\[data-dialogo-auto\] \[data-slot="dialog-footer"\] \{\s*position: sticky;\s*bottom: -1\.5rem;/);
  });

  it("cada visor excluido está anotado con su motivo, y no hay visores sin anotar", () => {
    const conVisor = dialogos.filter(esVisor).map((c) => c.ruta).sort();
    expect(conVisor).toEqual(Object.keys(VISORES).sort());
    expect(Object.values(VISORES).every((motivo) => motivo.length > 20)).toBe(true);
  });

  it("cada confirmación corta está anotada con su motivo, y no hay confirmaciones sin anotar", () => {
    const pendientes = [...AVISOS];
    const sinAnotar = avisos.filter((c) => {
      const i = pendientes.findIndex(([archivo, marca]) => archivo === c.ruta && c.texto.includes(marca));
      if (i < 0) return true;
      pendientes.splice(i, 1);
      return false;
    });
    expect(sinAnotar.map(nombre)).toEqual([]);
    expect(pendientes.map(([archivo, marca]) => `${archivo} · ${marca}`)).toEqual([]);
    expect(AVISOS.every(([, , motivo]) => motivo.length > 20)).toBe(true);
  });

  it("todo cuadro usa la cabecera común con su título", () => {
    expect(comunes.length).toBeGreaterThan(100);
    expect(comunes.filter((c) => !c.texto.includes("<DialogHeader") || !c.texto.includes("<DialogTitle")).map(nombre)).toEqual([]);
  });

  it("ningún cuadro pone su propio desplazamiento, tope o relleno: lo da la pieza común", () => {
    const malos = comunes.filter((c) => /(?:^|[\s"'`])(?:max-h-|h-\d|overflow-y-|overflow-auto|overflow-hidden|overflow-scroll|(?:[a-z]+:)?p[xytblr]?-)/.test(c.etiqueta));
    expect(malos.map(nombre)).toEqual([]);
  });

  it("los botones de acción («Guardar», «Cancelar») van en el pie común", () => {
    const permitido = (c: Cuadro) => ACCION_FUERA_DEL_PIE.some(([archivo, marca]) => archivo === c.ruta && c.texto.includes(marca));
    const malos = comunes.filter((c) => botonesDeAccionFuera(c).length > 0 && !permitido(c));
    expect(malos.map((c) => `${nombre(c)} → ${botonesDeAccionFuera(c).join(", ")}`)).toEqual([]);
    for (const [archivo, marca] of ACCION_FUERA_DEL_PIE) {
      expect(comunes.some((c) => c.ruta === archivo && c.texto.includes(marca)), `${archivo} · ${marca}`).toBe(true);
    }
  });

  it("los cuadros `fijo` llevan su cuerpo en DialogBody, antes del pie", () => {
    const fijos = comunes.filter(esFijo);
    expect(fijos.length).toBeGreaterThanOrEqual(9);
    const malos = fijos.filter((c) => {
      const pie = c.texto.lastIndexOf("<DialogFooter");
      return !c.texto.includes("<DialogBody") || (pie >= 0 && pie < c.texto.lastIndexOf("</DialogBody>"));
    });
    expect(malos.map(nombre)).toEqual([]);
  });
});
