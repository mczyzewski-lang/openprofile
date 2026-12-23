/**
 * Globalne przygotowanie testów (vitest globalSetup): migracje + dane demonstracyjne w bazie testowej.
 * Baza testowa pochodzi z DATABASE_URL_TEST / TEST_DATABASE_URL (patrz vitest.config.ts).
 * Gdy osobna baza nie jest skonfigurowana, seed uruchamiamy tylko na pustej bazie — nie nadpisujemy danych roboczych.
 */
import { closePool, pool } from "../../src/lib/db";

export default async function setup(): Promise<void> {
  // Testy jednostkowe nie potrzebują bazy.
  const args = process.argv.slice(2).filter((a) => !a.startsWith("-") && a !== "run");
  if (args.length && args.every((a) => a.includes("tests/unit"))) return;

  const { migrate } = await import("../../scripts/migrate");
  const { seed } = await import("../../scripts/seed");
  const quiet = () => {};
  try {
    await migrate(quiet);
    const dedicated = process.env.OP_TEST_DB === "1";
    const count = (await pool().query<{ n: number }>(`SELECT count(*)::int AS n FROM experts WHERE is_demo`)).rows[0].n;
    if (dedicated || count === 0) await seed({ log: quiet });
  } finally {
    await closePool();
  }
}
