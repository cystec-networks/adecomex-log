import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { ErrorLecturaIncompleta, leerPaginado, leerTodasLasFilas, tablaPosiblementeTruncada } from "./lectura-completa";
import { lecturasSinTope } from "./lecturas-de-lista";

const archivos = (dir: string): string[] => readdirSync(dir).flatMap((f) => {
  const ruta = join(dir, f);
  if (statSync(ruta).isDirectory()) return archivos(ruta);
  return /\.(ts|tsx)$/.test(f) && !/\.test\.|routeTree\.gen|^types\.ts$/.test(f) ? [ruta] : [];
});

describe("ninguna lista se corta en silencio", () => {
  it("todo el código lee las listas por páginas, con tope declarado o acotadas por su registro", () => {
    const halladas = archivos(join(process.cwd(), "src")).flatMap((ruta) =>
      lecturasSinTope(readFileSync(ruta, "utf8")).map((l) => `${ruta.replace(process.cwd(), "")}:${l.linea} (${l.tabla})`));
    expect(halladas).toEqual([]);
  });

  it("detecta una lectura de lista nueva sin páginas ni tope", () => {
    expect(lecturasSinTope('const { data } = await supabase.from("documentos").select("id").in("expediente_id", ids);').map((l) => l.tabla)).toEqual(["documentos"]);
    expect(lecturasSinTope('const r = (await supabase.from("expedientes").select("*").is("eliminado_en", null)).data ?? [];')).toHaveLength(1);
  });

  it("acepta páginas, tope declarado, una sola fila, registro padre, tabla pequeña y motivo escrito", () => {
    const seguras = [
      'leerTodasLasFilas((a, b) => supabase.from("documentos").select("id").order("id").range(a, b), "x")',
      'await leerPaginado(() => supabase.from("documentos").select("id").in("expediente_id", ids), "x")',
      'await supabase.from("auditoria").select("*").order("created_at").limit(100);',
      'await supabase.from("expedientes").select("id").eq("numero", n).maybeSingle();',
      'await supabase.from("documentos").select("*").eq("expediente_id", id);',
      'await supabase.from("expedientes").select("id", { count: "exact", head: true });',
      'await supabase.from("catalogo_regimenes").select("codigo,nombre");',
      '// lectura-acotada: se pagina más abajo.\nlet q = supabase.from("expedientes").select("*");',
    ];
    for (const codigo of seguras) expect(lecturasSinTope(codigo), codigo).toEqual([]);
  });
});

describe("lectura completa por páginas", () => {
  const filas = Array.from({ length: 2531 }, (_, i) => ({ id: i }));
  const pagina = (a: number, b: number) => Promise.resolve({ data: filas.slice(a, b + 1), error: null });

  it("lee todas las filas aunque pasen de 1.000", async () => {
    const rangos: number[] = [];
    const leidas = await leerTodasLasFilas((a, b) => { rangos.push(a); return pagina(a, b); }, "documentos");
    expect(leidas).toHaveLength(2531);
    expect(rangos).toEqual([0, 1000, 2000]);
  });

  it("si una página falla no devuelve una parte: lanza un error con el origen", async () => {
    const lectura = leerTodasLasFilas((a, b) => a === 1000 ? Promise.resolve({ data: null, error: { message: "fallo" } }) : pagina(a, b), "documentos");
    await expect(lectura).rejects.toBeInstanceOf(ErrorLecturaIncompleta);
    await expect(lectura).rejects.toThrow("No se pudieron leer todos los datos de documentos");
  });

  it("leerPaginado añade orden estable y páginas a una consulta ya escrita", async () => {
    const ordenes: string[] = [];
    const consulta = () => ({ order: (col: string) => { ordenes.push(col); return { range: pagina }; } });
    const { data, error } = await leerPaginado(consulta, "gastos");
    expect(error).toBeNull();
    expect(data).toHaveLength(2531);
    expect(ordenes).toEqual(["id", "id", "id"]);
  });

  it("avisa cuando una lista sin páginas llega con exactamente el máximo de filas", () => {
    const base = "https://x.supabase.co/rest/v1/";
    expect(tablaPosiblementeTruncada(`${base}documentos?select=id`, "GET", "0-999/*")).toBe("documentos");
    expect(tablaPosiblementeTruncada(`${base}documentos?select=id`, "GET", "0-530/*")).toBeNull();
    expect(tablaPosiblementeTruncada(`${base}documentos?select=id&offset=0&limit=1000`, "GET", "0-999/*")).toBeNull();
    expect(tablaPosiblementeTruncada(`${base}documentos?select=id`, "POST", "0-999/*")).toBeNull();
    expect(tablaPosiblementeTruncada(`${base}rpc/archivos_sin_uso`, "GET", "0-999/*")).toBeNull();
  });
});
