import "./env";

/**
 * Test skali wyszukiwania. Pracuje WYŁĄCZNIE na osobnej bazie BENCH_DATABASE_URL (nigdy na bazie aplikacji):
 * migruje ją, zasila danymi demonstracyjnymi, powiela profile do zadanej liczby i mierzy czasy zapytań.
 *   npm run benchmark -- --experts 10000 --runs 60
 */
const arg = (name: string, def: number) => { const i = process.argv.indexOf(`--${name}`); return i > 0 ? Number(process.argv[i + 1]) || def : def; };
const TARGET = arg("experts", 10_000);
const RUNS = arg("runs", 60);
const QUERIES = [
  "Jestem w konflikcie ze wspólnikiem spółki z o.o. Potrzebuję prawnika, który będzie mnie reprezentował w sądzie. Poznań albo online, najlepiej jeszcze w tym tygodniu.",
  "Psycholog z doświadczeniem w pracy z przedsiębiorcami z ADHD, online, wieczorami, do 300 zł",
  "Doradca podatkowy od zmiany rezydencji z Polski do Hiszpanii, mam udziały w spółce",
  "fizjoterapeuta po operacji kręgosłupa Kraków",
  "księgowa dla jednoosobowej działalności, online",
  "rozwód z orzekaniem o winie i podział majątku Warszawa",
];
const CHILD = ["evidence", "services", "availability_rules", "locations", "search_documents", "expert_specialties", "verifications"];

async function main() {
  const url = process.env.BENCH_DATABASE_URL;
  if (!url) throw new Error("Ustaw BENCH_DATABASE_URL na osobną, pustą bazę (np. …/openprofile_bench). Benchmark nie działa na bazie aplikacji.");
  if (url === process.env.DATABASE_URL || url === process.env.TEST_DATABASE_URL) throw new Error("BENCH_DATABASE_URL musi wskazywać inną bazę niż DATABASE_URL i TEST_DATABASE_URL.");
  process.env.DATABASE_URL = url;
  const { migrate } = await import("./migrate");
  const { seed } = await import("./seed");
  const { pool, q, q1, closePool } = await import("../src/lib/db");
  const { searchExperts } = await import("../src/domain/search/service");
  const quiet = () => {};
  await migrate(quiet);
  await pool().query(`DELETE FROM experts WHERE slug LIKE 'bench-%'`);
  const base = await seed({ log: quiet });
  const copies = Math.max(0, Math.ceil((TARGET - base.published) / base.published));
  console.log(`Baza testowa: ${base.published} profili wzorcowych × ${copies + 1} → ok. ${base.published * (copies + 1)} opublikowanych profili.`);

  const t0 = Date.now();
  // Kopie mają deterministyczne identyfikatory: md5(id || numer kopii).
  const nid = (col: string) => `md5(${col}::text || g.n::text)::uuid`;
  for (let from = 1; from <= copies; from += 50) {
    const to = Math.min(copies, from + 49);
    await pool().query(
      `INSERT INTO experts SELECT (jsonb_populate_record(NULL::experts, to_jsonb(e) || jsonb_build_object(
         'id', ${nid("e.id")}, 'user_id', NULL, 'slug', 'bench-' || g.n || '-' || e.slug, 'public_id', 'exp_b' || substr(md5(e.id::text || g.n::text), 1, 14)))).*
       FROM experts e CROSS JOIN generate_series($1::int, $2::int) AS g(n) WHERE e.status = 'published' AND e.slug NOT LIKE 'bench-%'`, [from, to]);
    for (const t of CHILD) {
      const cols = (await q<{ column_name: string }>(`SELECT column_name FROM information_schema.columns WHERE table_name = $1 AND table_schema = 'public'`, [t])).map((c) => c.column_name);
      const patch = [`'expert_id', ${nid("x.expert_id")}`];
      if (cols.includes("id")) patch.push(`'id', ${nid("x.id")}`);
      if (cols.includes("public_id")) patch.push(`'public_id', left(x.public_id, 4) || 'b' || substr(md5(x.public_id || g.n::text), 1, 14)`);
      await pool().query(
        `INSERT INTO ${t} SELECT (jsonb_populate_record(NULL::${t}, to_jsonb(x) || jsonb_build_object(${patch.join(", ")}))).*
         FROM ${t} x JOIN experts e ON e.id = x.expert_id CROSS JOIN generate_series($1::int, $2::int) AS g(n) WHERE e.status = 'published' AND e.slug NOT LIKE 'bench-%'`, [from, to]);
    }
  }
  await pool().query("ANALYZE");
  const total = (await q1<{ n: number }>(`SELECT count(*)::int AS n FROM experts WHERE status = 'published'`))!.n;
  console.log(`Powielanie: ${((Date.now() - t0) / 1000).toFixed(1)} s. Profili w indeksie: ${total}.`);

  for (const query of QUERIES) await searchExperts({ query, channel: "web" }); // rozgrzewka
  const times: number[] = [];
  const perQuery: string[] = [];
  for (const query of QUERIES) {
    const own: number[] = [];
    let found = 0;
    for (let i = 0; i < Math.ceil(RUNS / QUERIES.length); i++) {
      const s = performance.now();
      found = (await searchExperts({ query, channel: "web" })).total;
      own.push(performance.now() - s);
    }
    times.push(...own);
    perQuery.push(`  ${pct(own, 50).toFixed(0).padStart(5)} ms  (${found} dopasowań w puli)  ${query.slice(0, 64)}…`);
  }
  console.log(`\nWyszukiwanie przy ${total} profilach, ${times.length} zapytań sekwencyjnie:`);
  console.log(`  p50 ${pct(times, 50).toFixed(0)} ms · p95 ${pct(times, 95).toFixed(0)} ms · max ${Math.max(...times).toFixed(0)} ms`);
  console.log("Mediana na zapytanie:\n" + perQuery.join("\n"));

  const c0 = performance.now();
  await Promise.all(Array.from({ length: 20 }, (_, i) => searchExperts({ query: QUERIES[i % QUERIES.length], channel: "web" })));
  console.log(`20 zapytań równolegle: ${(performance.now() - c0).toFixed(0)} ms łącznie.`);
  const size = await q1<{ s: string }>(`SELECT pg_size_pretty(pg_total_relation_size('search_documents')) AS s`);
  console.log(`Rozmiar indeksu wyszukiwania (search_documents z indeksami): ${size?.s}.`);
  console.log("Uwaga: pomiar lokalny na jednej maszynie, z lokalnym osadzeniem tekstu; nie obejmuje sieci ani zewnętrznego modelu.");
  await closePool();
}

function pct(a: number[], p: number): number {
  const s = [...a].sort((x, y) => x - y);
  return s[Math.min(s.length - 1, Math.floor((p / 100) * s.length))];
}

main().catch((e) => { console.error(e instanceof Error ? e.message : e); process.exitCode = 1; });
