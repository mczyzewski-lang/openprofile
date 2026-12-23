import pg from "pg";
import { databaseUrl } from "../config";

// Daty (typ date) zwracamy jako tekst YYYY-MM-DD, bez konwersji do lokalnej strefy procesu.
pg.types.setTypeParser(1082, (v) => v);
// bigint → number (liczniki)
pg.types.setTypeParser(20, (v) => Number(v));

type G = typeof globalThis & { __opPool?: pg.Pool };

export function pool(): pg.Pool {
  const g = globalThis as G;
  if (!g.__opPool) {
    g.__opPool = new pg.Pool({ connectionString: databaseUrl(), max: 10, idleTimeoutMillis: 30_000 });
    g.__opPool.on("error", (e) => console.error("[db] błąd puli:", e.message));
  }
  return g.__opPool;
}

export type Db = Pick<pg.Pool, "query"> | pg.PoolClient;

export async function q<T extends pg.QueryResultRow = pg.QueryResultRow>(
  text: string,
  params: unknown[] = [],
  db: Db = pool(),
): Promise<T[]> {
  const r = await db.query<T>(text, params as never[]);
  return r.rows;
}

export async function q1<T extends pg.QueryResultRow = pg.QueryResultRow>(
  text: string,
  params: unknown[] = [],
  db: Db = pool(),
): Promise<T | null> {
  const rows = await q<T>(text, params, db);
  return rows[0] ?? null;
}

export async function tx<T>(fn: (c: pg.PoolClient) => Promise<T>): Promise<T> {
  const c = await pool().connect();
  try {
    await c.query("BEGIN");
    const out = await fn(c);
    await c.query("COMMIT");
    return out;
  } catch (e) {
    await c.query("ROLLBACK").catch(() => {});
    throw e;
  } finally {
    c.release();
  }
}

export async function closePool(): Promise<void> {
  const g = globalThis as G;
  if (g.__opPool) {
    await g.__opPool.end();
    g.__opPool = undefined;
  }
}

export const toVector = (v: number[]): string => `[${v.map((x) => +x.toFixed(6)).join(",")}]`;

let vectorReady: Promise<boolean> | null = null;
/** Czy baza ma rozszerzenie pgvector. Bez niego wyszukiwanie działa na filtrach i indeksie tekstowym. */
export function hasVector(db: Db = pool()): Promise<boolean> {
  vectorReady ??= db.query(`SELECT 1 FROM pg_extension WHERE extname = 'vector'`).then((r) => (r.rowCount ?? 0) > 0).catch(() => { vectorReady = null; return false; });
  return vectorReady;
}
