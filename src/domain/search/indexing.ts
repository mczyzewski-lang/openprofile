import { ai } from "../../config";
import { type Db, pool, q, q1, toVector, hasVector } from "../../lib/db";
import { sha256 } from "../../lib/ids";
import { embedExternal } from "../adapters/ai";
import { LOCAL_MODEL, localEmbed } from "./embedding";
import { cityNorm } from "./lexicon";
import { stems } from "./text";

/**
 * Kolejka indeksowania. Publikacja lub zmiana profilu dopisuje zadanie z wersją profilu;
 * worker przelicza dokument wyszukiwania. Embedding liczymy ponownie tylko, gdy zmienił się hash treści.
 * Ceny i dostępność NIE są częścią treści — odczytujemy je z aktualnych rekordów przy każdym wyszukaniu.
 */
export async function enqueueIndex(expertId: string, db: Db = pool()): Promise<void> {
  await db.query(`UPDATE experts SET profile_version = profile_version + 1, updated_at = now() WHERE id = $1`, [expertId]);
  await db.query(`INSERT INTO index_jobs (expert_id, profile_version) SELECT id, profile_version FROM experts WHERE id = $1`, [expertId]);
}

export async function processIndexJobs(limit = 50, db: Db = pool()): Promise<{ done: number; failed: number }> {
  let done = 0, failed = 0;
  const jobs = await q<{ id: number; expert_id: string; attempts: number }>(
    `SELECT id, expert_id, attempts FROM index_jobs WHERE status = 'queued' AND run_after <= now() ORDER BY id LIMIT $1`, [limit], db);
  const seen = new Set<string>();
  for (const j of jobs) {
    try {
      if (!seen.has(j.expert_id)) await indexExpert(j.expert_id, db);
      seen.add(j.expert_id);
      await db.query(`UPDATE index_jobs SET status = 'done', finished_at = now() WHERE id = $1`, [j.id]);
      done++;
    } catch (e) {
      failed++;
      const attempts = j.attempts + 1;
      // Ponowienia z rosnącym odstępem; po 5 próbach zadanie oznaczamy jako nieudane.
      await db.query(
        `UPDATE index_jobs SET attempts = $2, last_error = $3, status = CASE WHEN $2 >= 5 THEN 'failed' ELSE 'queued' END, run_after = now() + ($2 * interval '30 seconds') WHERE id = $1`,
        [j.id, attempts, (e as Error).message.slice(0, 300)]);
    }
  }
  return { done, failed };
}

export async function reindexAndWait(expertId: string, db: Db = pool()): Promise<void> {
  await enqueueIndex(expertId, db);
  await processIndexJobs(20, db);
}

type E = { id: string; status: string; profile_version: number; first_name: string; last_name: string; title: string; profession_key: string | null; category_key: string | null; headline: string; about: string; helps: string[]; city: string; languages: string[]; offers_online: boolean; offers_in_person: boolean };

export async function indexExpert(expertId: string, db: Db = pool()): Promise<void> {
  const e = await q1<E>(`SELECT e.*, p.category_key FROM experts e LEFT JOIN professions p ON p.key = e.profession_key WHERE e.id = $1`, [expertId], db);
  if (!e) return;
  if (e.status !== "published") {
    await db.query(`DELETE FROM search_documents WHERE expert_id = $1`, [expertId]);
    await db.query(`DELETE FROM expert_specialties WHERE expert_id = $1`, [expertId]);
    return;
  }
  const [evidence, services, rating] = await Promise.all([
    q<{ tag: string | null; status: string; public_excerpt: string }>(`SELECT tag, status, public_excerpt FROM evidence WHERE expert_id = $1 AND approved_at IS NOT NULL ORDER BY created_at, public_id`, [expertId], db),
    q<{ name: string; description: string; price_minor: number | null; is_consultation: boolean; bookable: boolean }>(`SELECT name, description, price_minor, is_consultation, bookable FROM services WHERE expert_id = $1 AND active ORDER BY position`, [expertId], db),
    q1<{ n: number; s: number }>(`SELECT count(*)::int AS n, coalesce(sum(rating),0)::int AS s FROM reviews WHERE expert_id = $1 AND status = 'published'`, [expertId], db),
  ]);
  const tagsYes = [...new Set(evidence.filter((x) => x.tag && x.status === "yes").map((x) => x.tag!))].sort();
  const tagsNo = [...new Set(evidence.filter((x) => x.tag && x.status === "no" && !tagsYes.includes(x.tag!)).map((x) => x.tag!))].sort();
  // Treść do wyszukiwania: opis, zakres pomocy, usługi i zatwierdzone fakty „tak”.
  // Treść opinii klientów celowo NIE trafia do indeksu rankingowego — to dane niezaufane.
  const summary = [
    e.title, e.headline, ...(e.helps ?? []), e.about,
    ...services.map((s) => `${s.name}. ${s.description}`),
    ...evidence.filter((x) => x.status === "yes").map((x) => x.public_excerpt),
  ].filter(Boolean).join("\n").slice(0, 6000);
  const hash = sha256(JSON.stringify([summary, tagsYes, tagsNo, e.profession_key]));
  const priced = services.filter((s) => s.is_consultation && s.bookable && s.price_minor != null).map((s) => s.price_minor!);
  const minPrice = priced.length ? Math.min(...priced) : null;
  const prev = await q1<{ content_hash: string; embedding_model: string | null }>(`SELECT content_hash, embedding_model FROM search_documents WHERE expert_id = $1`, [expertId], db);
  const contentChanged = !prev || prev.content_hash !== hash;

  await db.query(
    `INSERT INTO search_documents (expert_id, profile_version, content_hash, profession_key, category_key, city_norm, offers_online, offers_in_person, languages, tags_yes, tags_no, min_price_minor, has_bookable, rating_sum, rating_count, indexed_at)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15, now())
     ON CONFLICT (expert_id) DO UPDATE SET profile_version = EXCLUDED.profile_version, content_hash = EXCLUDED.content_hash, profession_key = EXCLUDED.profession_key,
       category_key = EXCLUDED.category_key, city_norm = EXCLUDED.city_norm, offers_online = EXCLUDED.offers_online, offers_in_person = EXCLUDED.offers_in_person,
       languages = EXCLUDED.languages, tags_yes = EXCLUDED.tags_yes, tags_no = EXCLUDED.tags_no, min_price_minor = EXCLUDED.min_price_minor,
       has_bookable = EXCLUDED.has_bookable, rating_sum = EXCLUDED.rating_sum, rating_count = EXCLUDED.rating_count, indexed_at = now()`,
    [expertId, e.profile_version, hash, e.profession_key, e.category_key, cityNorm(e.city), e.offers_online, e.offers_in_person, e.languages, tagsYes, tagsNo, minPrice,
      services.some((s) => s.bookable), rating?.s ?? 0, rating?.n ?? 0]);

  if (contentChanged) {
    const lex = [...stems(summary), ...stems(`${e.first_name} ${e.last_name} ${e.city}`)].join(" ");
    const local = localEmbed(summary, tagsYes, e.profession_key ? [e.profession_key] : []);
    const vector = await hasVector();
    await db.query(`UPDATE search_documents SET summary = $2, lexemes = to_tsvector('simple', $3) WHERE expert_id = $1`, [expertId, summary, lex]);
    if (vector) await db.query(`UPDATE search_documents SET embedding_local = $2::vector WHERE expert_id = $1`, [expertId, toVector(local)]);
    if (!vector) { /* bez pgvector: tylko indeks tekstowy */ } else if (ai.enabled()) {
      const ext = await embedExternal(summary, "embedding_profile");
      if (ext) await db.query(`UPDATE search_documents SET embedding_ext = $2::vector, embedding_model = $3 WHERE expert_id = $1`, [expertId, toVector(ext), ai.embeddingModel()]);
    } else if (prev?.embedding_model && prev.embedding_model !== LOCAL_MODEL) {
      await db.query(`UPDATE search_documents SET embedding_ext = NULL, embedding_model = NULL WHERE expert_id = $1`, [expertId]);
    }
  }
  await db.query(`DELETE FROM expert_specialties WHERE expert_id = $1 AND NOT (specialty_key = ANY($2))`, [expertId, tagsYes]);
  for (const t of tagsYes) await db.query(`INSERT INTO expert_specialties (expert_id, specialty_key) VALUES ($1, $2) ON CONFLICT DO NOTHING`, [expertId, t]);
}
