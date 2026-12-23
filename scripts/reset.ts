import "./env";
import { closePool, pool } from "../src/lib/db";

/** Usuwa wszystkie tabele aplikacji (rozszerzenia zostają). Tylko do pracy lokalnej i testów. */
export async function resetDb(): Promise<void> {
  const r = await pool().query<{ tablename: string }>(`SELECT tablename FROM pg_tables WHERE schemaname = 'public'`);
  for (const t of r.rows) await pool().query(`DROP TABLE IF EXISTS "${t.tablename}" CASCADE`);
}

if (process.argv[1]?.endsWith("reset.ts")) {
  if (process.env.NODE_ENV === "production") throw new Error("reset jest zablokowany w produkcji");
  resetDb().then(() => console.log("Baza wyczyszczona.")).finally(closePool);
}
