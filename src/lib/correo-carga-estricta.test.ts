import { describe, expect, it } from "vitest";
import { adjuntosACargar, avisoBorrarRespaldo, cargaEstrictaActiva, respaldoDeCorreo, esDocumentoUnidoCorreo, partesDocumentoUnido, planCargaCorreo, type AdjuntoCarga } from "./correo-carga-estricta";
import { deduplicarAdjuntosCorreo } from "./correo-adjuntos";

const adj = (nombre: string, tipo: string, extra: Partial<AdjuntoCarga> = {}): AdjuntoCarga => ({ nombre, tipo, storage_path: `correo/x/${nombre}`, ...extra });
const resumen = (a: AdjuntoCarga[], estricta: boolean) => planCargaCorreo(a, estricta).map((d) => `${d.clase}:${d.tipo}:${d.nombres.length}`);

// PDF de 23 páginas con «Packing List» repetido (caso 202612I452).
const repetido = [
  adj("JUEGO.pdf", "Otro", { respaldo: "Original — separado en 4 documento(s)" }),
  adj("JUEGO · 1 Commercial Invoice (p1-3).pdf", "Factura comercial"),
  adj("JUEGO · 2 Packing List (p4-6).pdf", "Lista de empaque"),
  adj("JUEGO · 3 Bill of Lading (p7-18).pdf", "Bill of Lading"),
  adj("JUEGO · 4 Packing List (p19-21).pdf", "Lista de empaque"),
];

describe("carga estricta de documentos por correo", () => {
  it("solo el valor exacto «true» la enciende", () => {
    expect(cargaEstrictaActiva("true")).toBe(true);
    for (const v of [undefined, null, "", "false", "1", "TRUE", true]) expect(cargaEstrictaActiva(v)).toBe(v === true);
  });

  it("apagada: el plan es el de hoy (original y piezas entran como «Otros»)", () => {
    expect(resumen(repetido, false)).toEqual([
      "respaldo_original:Otro:1", "simple:Factura comercial:1", "unido:Lista de empaque:2",
      "respaldo_pieza:Otro:1", "respaldo_pieza:Otro:1", "simple:Bill of Lading:1",
    ]);
    expect(adjuntosACargar(repetido, false)).toBe(repetido);
  });

  it("mismo tipo repetido: un solo documento unido, sin original ni piezas en «Otros»", () => {
    expect(resumen(repetido, true)).toEqual(["simple:Factura comercial:1", "unido:Lista de empaque:2", "simple:Bill of Lading:1"]);
  });

  it("dos facturas distintas: se unen igual que hoy y las dos quedan visibles en «Ver partes»", () => {
    const dos = [adj("FACTURA A-100.pdf", "Factura comercial"), adj("FACTURA B-200.pdf", "Factura comercial")];
    expect(resumen(dos, true)).toEqual(["unido:Factura comercial:2"]);
    expect(partesDocumentoUnido(dos, "Factura comercial").piezas.map((p) => p.nombre)).toEqual(["FACTURA A-100.pdf", "FACTURA B-200.pdf"]);
  });

  it("archivo idéntico enviado dos veces: se carga una sola vez, encendida o apagada", () => {
    const dos = deduplicarAdjuntosCorreo([
      { ...adj("BL 1.pdf", "Bill of Lading"), file_hash: "abc" }, { ...adj("BL copia.pdf", "Bill of Lading"), file_hash: "abc" },
    ]);
    expect(resumen(dos, true)).toEqual(["simple:Bill of Lading:1"]);
    expect(resumen(dos, false)).toEqual(["simple:Bill of Lading:1"]);
  });

  it("lo no reconocido sigue entrando como «Otros»", () => {
    const a = [adj("Aviso de Llegada.pdf", "Otro"), adj("BL.pdf", "Bill of Lading"), adj("Datos Bancario.pdf", "Otro")];
    expect(resumen(a, true)).toEqual(resumen(a, false));
    expect(resumen(a, true)).toEqual(["no_reconocido:Otro:1", "simple:Bill of Lading:1", "no_reconocido:Otro:1"]);
  });

  it("original aún en separación: no entra con la regla encendida", () => {
    const a = [adj("JUEGO.pdf", "Otro", { procesando: true }), adj("BL.pdf", "Bill of Lading")];
    expect(resumen(a, true)).toEqual(["simple:Bill of Lading:1"]);
    expect(resumen(a, false)).toEqual(["respaldo_original:Otro:1", "simple:Bill of Lading:1"]);
  });

  it("documentos firmados nunca se unen", () => {
    const a = [adj("CO 1.pdf", "Certificado de origen", { firmado: true }), adj("CO 2.pdf", "Certificado de origen", { firmado: true })];
    expect(resumen(a, true)).toEqual(["simple:Certificado de origen:1", "simple:Certificado de origen:1"]);
  });

  it("«Ver partes» muestra las piezas del tipo y el original del que salieron", () => {
    const { piezas, originales } = partesDocumentoUnido(repetido, "Lista de empaque");
    expect(piezas.map((p) => p.nombre)).toEqual(["JUEGO · 2 Packing List (p4-6).pdf", "JUEGO · 4 Packing List (p19-21).pdf"]);
    expect(originales.map((o) => o.nombre)).toEqual(["JUEGO.pdf"]);
    expect(partesDocumentoUnido([...repetido, adj("OTRO JUEGO.pdf", "Otro", { respaldo: "Original — separado en 2 documento(s)" })], "Lista de empaque").originales).toHaveLength(1);
  });

  it("reconoce el documento unido por su observación de origen", () => {
    expect(esDocumentoUnidoCorreo("Adjuntos de correo unidos (2): a.pdf, b.pdf")).toBe(true);
    expect(esDocumentoUnidoCorreo("Adjunto de correo: a.pdf")).toBe(false);
    expect(esDocumentoUnidoCorreo(null)).toBe(false);
  });
  it("reconoce el respaldo de correo por su nota y los códigos que cita", () => {
    expect(respaldoDeCorreo("Original — ya incluido en LEM-001 · JUEGO · 2 Packing List (p4-6).pdf")).toEqual({ codigos: ["LEM-001"], nombre: "JUEGO · 2 Packing List (p4-6).pdf" });
    expect(respaldoDeCorreo("Original — ya incluido en FAC-001, DOE-001 · JUEGO.pdf")?.codigos).toEqual(["FAC-001", "DOE-001"]);
    expect(respaldoDeCorreo("Original — ya incluido en documentos separados · JUEGO.pdf")?.codigos).toEqual([]);
    expect(respaldoDeCorreo("Adjunto de correo: a.pdf")).toBeNull();
    expect(respaldoDeCorreo(null)).toBeNull();
  });

  it("advertencia al borrar definitivamente un respaldo: pieza, original y documento ausente", () => {
    const unido = { tipo: "Lista de Empaque", codigo_siga: "LEM-001", observaciones: "Adjuntos de correo unidos (2): a.pdf, b.pdf" };
    const pieza = avisoBorrarRespaldo({ codigos: ["LEM-001"], nombre: "a.pdf" }, [unido]);
    expect(pieza.sinDestino).toBe(false);
    expect(pieza.texto).toBe("Este archivo es una pieza del documento unido «Lista de Empaque (LEM-001)». Borrarlo lo elimina también del correo de origen; el contenido sigue dentro del documento unido.");
    const original = avisoBorrarRespaldo({ codigos: ["FAC-001", "LEM-001"], nombre: "JUEGO.pdf" }, [unido, { tipo: "Factura comercial", codigo_siga: "FAC-001", observaciones: null }]);
    expect(original.sinDestino).toBe(false);
    expect(original.texto).toContain("PDF original del correo");
    expect(original.texto).toContain("elimina también del correo de origen");
    // El documento que lo contenía ya no está: no se puede afirmar que el contenido siga en otro lado.
    expect(avisoBorrarRespaldo({ codigos: ["LEM-001"], nombre: "a.pdf" }, []).sinDestino).toBe(true);
    expect(avisoBorrarRespaldo({ codigos: ["FAC-001", "LEM-001"], nombre: "JUEGO.pdf" }, [unido]).sinDestino).toBe(true);
    expect(avisoBorrarRespaldo({ codigos: [], nombre: null }, [unido]).sinDestino).toBe(true);
  });
});
