import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';

// Runs the deployed SQL in an isolated PostgreSQL; never touches real Expedientes.
const migration = (name: string) => readFileSync(`drizzle/migrations/${name}.sql`, 'utf8');
const functionSql = (sql: string, name: string) => {
  const start = sql.indexOf(`CREATE OR REPLACE FUNCTION public.${name}(`);
  const end = sql.indexOf('END $$;', start);
  if (start < 0 || end < 0) throw new Error(`Missing migration function ${name}`);
  return sql.slice(start, end + 'END $$;'.length);
};

describe('Numeración: sufijos con letra y borrado del último', () => {
  const db = new PGlite();
  beforeAll(async () => {
    await db.exec(`
      CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role;
      CREATE TABLE public.expedientes(id uuid PRIMARY KEY DEFAULT gen_random_uuid(), numero text UNIQUE, orden_id uuid, created_at timestamptz NOT NULL DEFAULT clock_timestamp());
      CREATE TABLE public.ordenes(id uuid PRIMARY KEY DEFAULT gen_random_uuid(), numero text, cotizacion_id uuid);
      CREATE TABLE public.cotizaciones(id uuid PRIMARY KEY DEFAULT gen_random_uuid(), numero text);
      CREATE TABLE public.numeracion_expedientes_referencia(singleton boolean PRIMARY KEY, numero text NOT NULL, actualizado_at timestamptz);
    `);
    const original = migration('0101_expedientes_ultimo_numero_guardado');
    await db.exec(original.slice(original.indexOf('CREATE FUNCTION public.incrementar_numero_expediente'), original.indexOf('REVOKE ALL ON FUNCTION public.incrementar_numero_expediente')));
    await db.exec(functionSql(original, 'asignar_numero_expediente'));
    await db.exec(functionSql(migration('0086_numeracion_unificada_compras'), 'validar_numero_operacion_unico'));
    await db.exec(`
      CREATE FUNCTION public.sincronizar_contador_numeracion() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RETURN NULL; END $$;
      CREATE FUNCTION public.siguiente_numero_expediente() RETURNS text LANGUAGE sql AS $$ SELECT NULL::text $$;
    `);
    await db.exec(migration('0159_numeracion_sufijo_letra_y_borrado'));
    await db.exec(`
      CREATE TRIGGER trg_asignar BEFORE INSERT ON public.expedientes FOR EACH ROW EXECUTE FUNCTION public.asignar_numero_expediente();
      CREATE TRIGGER zz_validar BEFORE INSERT OR UPDATE OF numero ON public.expedientes FOR EACH ROW EXECUTE FUNCTION public.validar_numero_operacion_unico();
      CREATE TRIGGER zz_sincronizar AFTER INSERT OR UPDATE OF numero ON public.expedientes FOR EACH ROW EXECUTE FUNCTION public.sincronizar_contador_numeracion();
    `);
  });
  beforeEach(async () => {
    await db.exec('TRUNCATE public.expedientes, public.ordenes, public.cotizaciones, public.numeracion_expedientes_referencia;');
    // Fechas de creación explícitas y distintas: el reloj de esta base de prueba solo distingue milisegundos y,
    // con tres altas en el mismo instante, «el último creado» quedaba al azar (la prueba fallaba a veces).
    await db.exec("INSERT INTO public.expedientes(numero, created_at) VALUES('202611I443', now() - interval '3 minutes'); INSERT INTO public.expedientes(numero, created_at) VALUES('202612I453', now() - interval '2 minutes'); INSERT INTO public.expedientes(numero, created_at) VALUES('202612I454', now() - interval '1 minute');");
  });
  afterAll(async () => { await db.close(); });
  const create = async (numero: string | null = null) => {
    const result = await db.query<{ numero: string }>('INSERT INTO public.expedientes(numero) VALUES($1) RETURNING numero', [numero]);
    return result.rows[0]?.numero;
  };
  const referencia = async () => (await db.query<{ numero: string }>('SELECT numero FROM public.numeracion_expedientes_referencia')).rows[0]?.numero;

  it('un número con letra se acepta, no mueve la referencia y el siguiente sigue la secuencia', async () => {
    expect(await create('202610I385A')).toBe('202610I385A');
    expect(await referencia()).toBe('202612I454');
    expect(await create()).toBe('202612I455');
  });
  it('renombrar el último con letra devuelve la referencia al anterior y reutiliza su número', async () => {
    expect(await create()).toBe('202612I455');
    await db.exec("UPDATE public.expedientes SET numero='202610I385A' WHERE numero='202612I455';");
    expect(await referencia()).toBe('202612I454');
    expect(await create()).toBe('202612I455');
  });
  it('borrar el último guardado vuelve al consecutivo anterior existente, sin aviso ni salto', async () => {
    expect(await create()).toBe('202612I455');
    await db.exec("DELETE FROM public.expedientes WHERE numero='202612I455';");
    expect(await referencia()).toBe('202612I454');
    expect(await create()).toBe('202612I455');
  });
  it('borrar un Expediente que no era el último no cambia la referencia', async () => {
    await db.exec("DELETE FROM public.expedientes WHERE numero='202612I453';");
    expect(await referencia()).toBe('202612I454');
  });
  it('una referencia que quedó con letra ya no bloquea: sigue desde el numérico más reciente', async () => {
    await db.exec("UPDATE public.numeracion_expedientes_referencia SET numero='202610I385A';");
    expect(await create()).toBe('202612I455');
    expect(await referencia()).toBe('202612I455');
  });
  it('borrar el primero de una serie nueva vuelve al último numérico creado', async () => {
    expect(await create('202701I460')).toBe('202701I460');
    await db.exec("DELETE FROM public.expedientes WHERE numero='202701I460';");
    expect(await referencia()).toBe('202612I454');
  });
  it('altas seguidas nunca repiten número', async () => {
    const numeros = [await create(), await create(), await create()];
    expect(numeros).toEqual(['202612I455', '202612I456', '202612I457']);
  });
  it('un número ya usado escrito a mano se bloquea', async () => {
    await expect(create('202612I454')).rejects.toMatchObject({ code: '23505' });
  });
  it('cambiar de serie a mano sigue funcionando', async () => {
    await create('202799E41');
    expect(await create()).toBe('202799E42');
  });
  it('una Orden convertida conserva su número', async () => {
    const order = await db.query<{ id: string }>("INSERT INTO public.ordenes(numero) VALUES('202612I470') RETURNING id");
    const result = await db.query<{ numero: string }>('INSERT INTO public.expedientes(orden_id) VALUES($1) RETURNING numero', [order.rows[0]?.id]);
    expect(result.rows[0]?.numero).toBe('202612I470');
  });
});
