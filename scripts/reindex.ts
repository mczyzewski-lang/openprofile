import "./env";
import { closePool, q } from "../src/lib/db";
import { indexExpert, processIndexJobs } from "../src/domain/search/indexing";

/** Przetwarza kolejkę indeksowania; z flagą --all przelicza wszystkie opublikowane profile. */
async function main() {
  if (process.argv.includes("--all")) {
    const rows = await q<{ id: string }>(`SELECT id FROM experts WHERE status = 'published'`);
    for (const r of rows) await indexExpert(r.id);
    console.log(`Przeliczono ${rows.length} profili.`);
  }
  const r = await processIndexJobs(500);
  console.log(`Kolejka: ${r.done} wykonanych, ${r.failed} nieudanych.`);
}
main().catch((e) => { console.error(e); process.exitCode = 1; }).finally(closePool);
