import { type Db, pool } from "../lib/db";
import { CATEGORIES, PROFESSIONS, TAGS } from "./search/lexicon";

/** Synchronizuje słowniki (branże, zawody, cechy) z leksykonu w kodzie do bazy. Idempotentne. */
export async function syncTaxonomy(db: Db = pool()): Promise<void> {
  for (const [i, c] of CATEGORIES.entries()) {
    await db.query(
      `INSERT INTO categories (key, slug, name, icon, position, is_main, requires_verification) VALUES ($1,$2,$3,$4,$5,$6,$7)
       ON CONFLICT (key) DO UPDATE SET slug = EXCLUDED.slug, name = EXCLUDED.name, icon = EXCLUDED.icon, position = EXCLUDED.position, is_main = EXCLUDED.is_main, requires_verification = EXCLUDED.requires_verification`,
      [c.key, c.slug, c.name, c.icon, i, c.main, !!c.requiresVerification]);
  }
  for (const [i, p] of PROFESSIONS.entries()) {
    await db.query(
      `INSERT INTO professions (key, category_key, name, name_plural, position) VALUES ($1,$2,$3,$4,$5)
       ON CONFLICT (key) DO UPDATE SET category_key = EXCLUDED.category_key, name = EXCLUDED.name, name_plural = EXCLUDED.name_plural, position = EXCLUDED.position`,
      [p.key, p.category, p.name, p.plural, i]);
  }
  for (const t of TAGS) {
    await db.query(`INSERT INTO specialties (key, label, area) VALUES ($1,$2,$3) ON CONFLICT (key) DO UPDATE SET label = EXCLUDED.label, area = EXCLUDED.area`, [t.key, t.label, t.area]);
  }
}
