import pg from 'pg';

/**
 * Acesso ao PostgreSQL por uma interface mínima, com duas implementações:
 * `pg` (produção e preview, via DATABASE_URL) e PGlite (Postgres embutido,
 * para testes de integração e desenvolvimento sem instalar nada).
 */
export interface Banco {
  query<T = Record<string, unknown>>(sql: string, params?: unknown[]): Promise<T[]>;
  transacao<R>(fn: (tx: Banco) => Promise<R>): Promise<R>;
  fechar(): Promise<void>;
}

export function bancoPg(url: string): Banco {
  const pool = new pg.Pool({ connectionString: url, max: 5, ssl: /sslmode=require|neon\.tech/.test(url) ? { rejectUnauthorized: false } : undefined });
  const com = (c: pg.Pool | pg.PoolClient): Banco => ({
    query: async <T,>(sql: string, params: unknown[] = []) => (await c.query(sql, params)).rows as T[],
    transacao: async (fn) => {
      if (c !== pool) return fn(com(c));
      const cli = await pool.connect();
      try {
        await cli.query('BEGIN');
        const r = await fn(com(cli));
        await cli.query('COMMIT');
        return r;
      } catch (e) {
        await cli.query('ROLLBACK');
        throw e;
      } finally {
        cli.release();
      }
    },
    fechar: () => pool.end(),
  });
  return com(pool);
}

/** Postgres embutido (WASM). Sem caminho: em memória (testes). */
export async function bancoEmbutido(pasta?: string): Promise<Banco> {
  const { PGlite } = await import('@electric-sql/pglite');
  const db = new PGlite(pasta);
  type Tx = { query: (sql: string, params?: unknown[]) => Promise<{ rows: unknown[] }> };
  const com = (c: Tx, raiz: boolean): Banco => ({
    query: async <T,>(sql: string, params: unknown[] = []) => (await c.query(sql, params)).rows as T[],
    transacao: (fn) => (raiz ? db.transaction((tx) => fn(com(tx, false))) : fn(com(c, false))),
    fechar: () => (raiz ? db.close() : Promise.resolve()),
  });
  return com(db, true);
}
