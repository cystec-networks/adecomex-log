// Detector estático de lecturas de lista sin páginas ni tope declarado (lo usa la prueba automática).
// Una lectura es segura si pagina (`.range`), declara un tope (`.limit`), pide una sola fila o un conteo,
// se acota por la clave de su registro padre, su tabla está declarada como pequeña, o lleva encima
// un comentario `// lectura-acotada: <motivo>` que explica por qué no puede crecer sin límite.

/** Catálogos y configuración: tablas pequeñas por naturaleza. La red de `tablaPosiblementeTruncada` avisa si alguna llegara al máximo. */
export const TABLAS_PEQUENAS: ReadonlySet<string> = new Set([
  "user_roles", "profiles", "clientes", "cliente_usuarios", "estudiante_usuarios", "almacenes", "system_settings", "ia_limites", "ia_configuracion",
  "plantillas_documentos", "documentos_legales_empresa", "asistente_preguntas_frecuentes", "fuentes_novedades", "remitentes_ignorados",
  "remitentes_clientes", "banco_config", "banco_reglas", "banco_cuentas_beneficiario", "empleados", "programas_academia", "estudiantes",
  "capitulo_notas", "dga_areas", "dga_paises", "dga_depositos_destino", "dga_puerto_area", "novedades_revision_estado",
]);

const esTablaPequena = (tabla: string) => TABLAS_PEQUENAS.has(tabla) || (tabla.startsWith("catalogo_") && !["catalogo_arancelario", "catalogo_puertos"].includes(tabla));

const TOPE = /\.range\(|\.limit\(|\.single\(|\.maybeSingle\(|head:\s*true/;
/** Acotada por la clave de su registro (o por una columna única). */
const ACOTADA = /\.eq\(\s*["'`](id|\w+_id|clave|codigo|numero|encf|storage_path|token|user_id|hito_codigo|url_clave|documento_clave)["'`]|\.in\(\s*["'`](id|codigo|clave|numero|url_clave|documento_clave)["'`]|\.match\(\{\s*id\b/;

export type LecturaSinTope = { tabla: string; linea: number; fragmento: string };

export function lecturasSinTope(codigo: string): LecturaSinTope[] {
  const halladas: LecturaSinTope[] = [];
  const patron = /\.from\(\s*["'`](\w+)["'`]\s*(?:as any)?\)\s*\.select\(/g;
  for (let m = patron.exec(codigo); m; m = patron.exec(codigo)) {
    const tabla = m[1] ?? "";
    if (esTablaPequena(tabla)) continue;
    // La sentencia termina en el primer `;` al nivel de la llamada, o cuando se cierra el paréntesis que la contiene.
    let nivel = 0, fin = m.index;
    for (; fin < codigo.length && fin < m.index + 2500; fin++) {
      const c = codigo[fin];
      if (c === "(" || c === "[" || c === "{") nivel++;
      else if (c === ")" || c === "]" || c === "}") { if (--nivel < 0) break; }
      else if ((c === ";" || c === "," || (c === ":" && codigo[fin + 1] === " ")) && nivel === 0) break;
    }
    const sentencia = codigo.slice(m.index, fin);
    const antes = codigo.slice(Math.max(0, m.index - 400), m.index);
    // Envuelta en la lectura completa, o declarada acotada con su motivo en las tres líneas anteriores.
    if (/leerPaginado\(\(\) => [\w$.()\s]*$/.test(antes) || /\/\/ lectura-acotada: \S[^\n]*\n(?:[^\n]*\n){0,2}[^\n]*$/.test(antes)) continue;
    // Consulta construida por pasos dentro de una fábrica `const x = () => { ... }` que luego se pasa a `leerPaginado(x, ...)`.
    const fabrica = [...antes.matchAll(/const (\w+) = \(\) => \{/g)].pop()?.[1];
    if (fabrica && new RegExp(`leerPaginado(?:<[^>]*>)?\\(${fabrica},`).test(codigo)) continue;
    if (TOPE.test(sentencia) || ACOTADA.test(sentencia)) continue;
    halladas.push({ tabla, linea: codigo.slice(0, m.index).split("\n").length, fragmento: sentencia.replace(/\s+/g, " ").slice(0, 140) });
  }
  return halladas;
}
