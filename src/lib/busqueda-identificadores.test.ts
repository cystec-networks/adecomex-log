import { describe, expect, it } from "vitest";
import { coincideFila, compactarIdentificador, indiceIdentificadores, patronIdentificador, prepararBusqueda, textoPegadoEnLinea } from "./busqueda-identificadores";
import { identificadoresExpediente, indiceBusquedaExpediente } from "./expedientes-busqueda";
import { coincideBusqueda } from "./busqueda-identificadores";

const fila = { textos: ["Lácteos del Norte SRL"], identificadores: ["HLBU 1404444", "2295HAIN-013", "E31-0000.1234", "1-31-12345-6", "A/123 456"] };
const encuentra = (escrito: string, fuente = fila) => coincideFila(prepararBusqueda(escrito), fuente);

describe("Identificadores sin espacios, guiones, puntos, barras ni mayúsculas", () => {
  for (const escrito of ["HLBU 1404444", "HLBU-1404444", "hlbu1404444", "  hlbu.1404/444  ", "1404444", "HLBU 14"]) {
    it(`«${escrito}» encuentra el contenedor guardado «HLBU 1404444»`, () => expect(encuentra(escrito)).toBe(true));
  }
  for (const escrito of ["2295HAIN-013", "2295hain013", "2295 HAIN 013", "hain-01"]) {
    it(`«${escrito}» encuentra el BL guardado con guion`, () => expect(encuentra(escrito)).toBe(true));
  }
  it("NCF con puntos y RNC con guiones", () => {
    expect(encuentra("e3100001234")).toBe(true);
    expect(encuentra("131123456")).toBe(true);
    expect(encuentra("a123456")).toBe(true);
  });
  it("lo guardado sin separadores se encuentra escribiéndolos", () => expect(encuentra("MRKU-123 4567", { textos: [], identificadores: ["MRKU1234567"] })).toBe(true));
  it("un código distinto no coincide", () => expect(encuentra("HLBU 1404445")).toBe(false));
  it("no une dos códigos guardados en la misma casilla", () => {
    expect(indiceIdentificadores(["HLBU 1404444, FANU 5023793"])).toBe("hlbu1404444\nfanu5023793");
    expect(encuentra("4444FANU", { textos: [], identificadores: ["HLBU 1404444, FANU 5023793"] })).toBe(false);
  });
});

describe("Nombres con búsqueda normal", () => {
  it("encuentra por nombre sin tildes", () => expect(encuentra("lacteos del")).toBe(true));
  it("no pega palabras de un nombre", () => expect(encuentra("lacteosdel")).toBe(false));
  it("no ignora guiones en nombres", () => expect(encuentra("lacteos-del")).toBe(false));
});

describe("Varios códigos pegados", () => {
  it("separa por coma y salto de línea, sin repetir", () => {
    expect(prepararBusqueda(" HLBU 1404444,\nfanu-5023793\r\n hlbu 1404444 ; ").terminos.map(t => t.compacto)).toEqual(["hlbu1404444", "fanu5023793"]);
  });
  it("basta con que coincida uno", () => expect(encuentra("ZZZZ 0000000, hlbu-1404444")).toBe(true));
  it("ninguno coincide", () => expect(encuentra("ZZZZ 0000000, YYYY 1111111")).toBe(false));
  it("vacío o solo separadores muestra todo", () => { expect(encuentra("")).toBe(true); expect(encuentra(" , \n")).toBe(true); });
  it("un término de solo signos no coincide con todo", () => expect(encuentra("-", { textos: ["abc"], identificadores: ["123"] })).toBe(false));
  it("pegar con saltos de línea conserva cada código", () => expect(textoPegadoEnLinea("HLBU 1404444\r\n\r\nFANU 5023793\n")).toBe("HLBU 1404444, FANU 5023793"));
});

describe("Patrón para la barra global", () => {
  it("admite separadores entre caracteres", () => {
    const patron = new RegExp(patronIdentificador(compactarIdentificador("HLBU-1404444")), "i");
    for (const guardado of ["HLBU 1404444", "hlbu1404444", "HLBU-140.4444", "X HLBU/1404444 Y"]) expect(patron.test(guardado)).toBe(true);
    expect(patron.test("HLBU 1404445")).toBe(false);
  });
  it("no deja pasar signos de expresión regular", () => expect(patronIdentificador("a(b)*c")).toBe("a[ ./_-]*b[ ./_-]*c"));
  it("un solo carácter no genera patrón", () => expect(patronIdentificador("a")).toBe(""));
});

describe("Expedientes", () => {
  const expediente = { numero: "202612I462", bl_awb: "2295HAIN-013", numeros_contenedores: "HLBU 1404444", clientes: { nombre: "Cliente Uno" } };
  const busca = (escrito: string) => coincideBusqueda(prepararBusqueda(escrito), indiceBusquedaExpediente(expediente), indiceIdentificadores(identificadoresExpediente(expediente)));
  for (const escrito of ["HLBU 1404444", "HLBU-1404444", "hlbu1404444", "2295hain013", "2026 12 I 462", "cliente uno"]) {
    it(`encuentra con «${escrito}»`, () => expect(busca(escrito)).toBe(true));
  }
  it("no encuentra el nombre pegado", () => expect(busca("clienteuno")).toBe(false));
});
