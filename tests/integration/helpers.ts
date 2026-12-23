/** Wspólne narzędzia testów integracyjnych (baza testowa z vitest.config.ts). */
import { pool } from "../../src/lib/db";

export const MAIN_QUERY =
  "Jestem w konflikcie ze wspólnikiem spółki z o.o. Potrzebuję prawnika, który będzie mnie reprezentował w sądzie. " +
  "Najlepiej, żeby na stałe współpracował z doradcą podatkowym i prowadził spory powyżej miliona złotych. " +
  "Poznań albo online, najlepiej jeszcze w tym tygodniu.";

/** Wszystkie dane tworzone przez testy mają adresy w tej domenie — po nich sprzątamy. */
export const TEST_EMAIL_LIKE = "%@example.test";
export const uniq = (): string => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
export const testEmail = (prefix = "test"): string => `${prefix}-${uniq()}@example.test`;

export async function expertBySlug(slug: string): Promise<{ id: string; userId: string | null; publicId: string }> {
  const r = await pool().query<{ id: string; user_id: string | null; public_id: string }>(`SELECT id, user_id, public_id FROM experts WHERE slug = $1`, [slug]);
  if (!r.rows[0]) throw new Error(`Brak eksperta ${slug} w bazie testowej — czy seed się wykonał?`);
  return { id: r.rows[0].id, userId: r.rows[0].user_id, publicId: r.rows[0].public_id };
}

export async function consultationOf(expertId: string): Promise<{ id: string; durationMin: number; mode: "online" | "in_person" | "both" }> {
  const r = await pool().query<{ id: string; duration_min: number; mode: "online" | "in_person" | "both" }>(
    `SELECT id, duration_min, mode FROM services WHERE expert_id = $1 AND active AND bookable AND is_consultation ORDER BY position LIMIT 1`, [expertId]);
  if (!r.rows[0]) throw new Error("Brak konsultacji z rezerwacją");
  return { id: r.rows[0].id, durationMin: r.rows[0].duration_min, mode: r.rows[0].mode };
}

/** Usuwa rezerwacje, konta i profile utworzone przez testy. */
export async function cleanupTestData(): Promise<void> {
  const db = pool();
  await db.query(`DELETE FROM bookings WHERE client_email LIKE $1`, [TEST_EMAIL_LIKE]);
  const experts = await db.query<{ id: string }>(`SELECT e.id FROM experts e JOIN users u ON u.id = e.user_id WHERE u.email LIKE $1`, [TEST_EMAIL_LIKE]);
  const ids = experts.rows.map((r) => r.id);
  if (ids.length) {
    await db.query(`DELETE FROM bookings WHERE expert_id = ANY($1)`, [ids]);
    await db.query(`DELETE FROM events WHERE expert_id = ANY($1)`, [ids]);
    await db.query(`DELETE FROM experts WHERE id = ANY($1)`, [ids]);
  }
  await db.query(`DELETE FROM users WHERE email LIKE $1`, [TEST_EMAIL_LIKE]);
  await db.query(`DELETE FROM email_outbox WHERE to_email LIKE $1`, [TEST_EMAIL_LIKE]);
}
