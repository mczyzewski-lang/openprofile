import "./env";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { closePool, pool } from "../src/lib/db";

export async function migrate(log: (s: string) => void = console.log): Promise<void> {
  const db = pool();
  await db.query(`CREATE TABLE IF NOT EXISTS schema_migrations (name text PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now())`);
  // Rozszerzenia: próbujemy utworzyć (wymaga uprawnień). pgvector jest opcjonalny — bez niego kolumny wektorowe są zwykłymi tablicami.
  for (const ext of ["pg_trgm", "btree_gist", "unaccent", "vector"]) {
    await db.query(`CREATE EXTENSION IF NOT EXISTS ${ext}`).catch((e) => log(`! rozszerzenie ${ext}: ${(e as Error).message}`));
  }
  const vector = ((await db.query(`SELECT 1 FROM pg_extension WHERE extname = 'vector'`)).rowCount ?? 0) > 0;
  if (!vector) log("! brak pgvector — wyszukiwanie działa bez części wektorowej (filtry + indeks tekstowy).");
  const dir = join(process.cwd(), "migrations");
  const files = readdirSync(dir).filter((f) => f.endsWith(".sql")).sort();
  for (const f of files) {
    const done = await db.query(`SELECT 1 FROM schema_migrations WHERE name = $1`, [f]);
    if (done.rowCount) continue;
    let sql = readFileSync(join(dir, f), "utf8");
    if (!vector) sql = sql.replace(/\bvector\(\d+\)/g, "real[]").replace(/^CREATE INDEX .* USING hnsw .*$/gm, "");
    const c = await db.connect();
    try {
      await c.query("BEGIN");
      await c.query(sql);
      await c.query(`INSERT INTO schema_migrations (name) VALUES ($1)`, [f]);
      await c.query("COMMIT");
      log(`✓ migracja ${f}`);
    } catch (e) {
      await c.query("ROLLBACK");
      throw new Error(`Migracja ${f} nie powiodła się: ${(e as Error).message}`);
    } finally {
      c.release();
    }
  }
}

if (process.argv[1]?.endsWith("migrate.ts")) {
  migrate()
    .then(() => console.log("Migracje aktualne."))
    .catch((e) => {
      console.error(e.message);
      process.exitCode = 1;
    })
    .finally(closePool);
}
