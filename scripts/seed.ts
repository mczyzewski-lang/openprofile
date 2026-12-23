import { existsSync } from "node:fs";
import { join } from "node:path";
import "./env";
import { DateTime } from "luxon";
import { isDemoMode, isShowcase } from "../src/config";
import { now as clockNow } from "../src/lib/clock";
import { closePool, pool, type Db } from "../src/lib/db";
import { sha256 } from "../src/lib/ids";
import { hashPassword } from "../src/lib/password";
import { seedAds } from "../src/domain/ads/seed";
import { nextSlots } from "../src/domain/booking/bookings";
import { cityNorm } from "../src/domain/search/lexicon";
import { indexExpert } from "../src/domain/search/indexing";
import { syncTaxonomy } from "../src/domain/taxonomy";
import { CORE_EXPERTS } from "./seed-data-core";
import { MORE_EXPERTS } from "./seed-data-more";
import type { SeedExpert, SeedHours } from "./seed-types";

export const DEMO_PASSWORD = "demo1234";
export const DEMO_USERS = [
  { email: "anna@demo.profile-on.test", name: "Anna Malinowska", role: "owner", slug: "anna-malinowska" },
  { email: "tomasz@demo.profile-on.test", name: "Tomasz Wierzbicki", role: "owner", slug: "tomasz-wierzbicki" },
  { email: "admin@demo.profile-on.test", name: "Administrator demo", role: "admin", slug: null },
] as const;

const HOURS: Record<SeedHours, [number[], number, number, "online" | "in_person" | "both"][]> = {
  std: [[[1, 2, 3, 4, 5], 9 * 60, 17 * 60, "both"]],
  morn: [[[1, 2, 3, 4, 5], 7 * 60 + 30, 11 * 60, "both"]],
  eve: [[[1, 2, 3, 4], 16 * 60, 20 * 60, "both"]],
  aft: [[[1, 2, 3, 4, 5], 13 * 60, 18 * 60, "both"]],
  mix: [[[1, 3, 5], 10 * 60, 16 * 60, "both"], [[2, 4], 12 * 60, 19 * 60, "both"]],
  sat: [[[1, 2, 3, 4, 5], 9 * 60, 17 * 60, "both"], [[6], 9 * 60, 13 * 60, "both"]],
  none: [],
};

const pid = (prefix: string, key: string) => `${prefix}_${sha256(key).slice(0, 12)}`;

async function insertExpert(db: Db, x: SeedExpert, now: Date, userId: string | null): Promise<string> {
  const published = (x.status ?? "published") === "published";
  const r = await db.query<{ id: string }>(
    `INSERT INTO experts (public_id, user_id, slug, status, first_name, last_name, title, profession_key, headline, about, helps, not_doing, faq, cancellation_policy,
       city, city_norm, languages, offers_online, offers_in_person, portrait, years_experience, min_notice_hours, mcp_enabled, indexing_enabled, is_demo, published_at, buffer_after_min)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23,false,true,$24,10) RETURNING id`,
    [pid("exp", x.slug), userId, x.slug, published ? "published" : "draft", x.first, x.last, x.title, x.prof, x.headline, x.about,
      JSON.stringify(x.helps), JSON.stringify(x.notDoing ?? []), JSON.stringify(x.faq ?? []),
      "Bezpłatna zmiana terminu lub odwołanie do rozpoczęcia spotkania, przez link z wiadomości potwierdzającej. Prosimy o informację najpóźniej 24 godziny wcześniej.",
      x.city, cityNorm(x.city), x.langs ?? ["pl"], x.modes !== "in_person", x.modes !== "online", JSON.stringify({ g: x.g, seed: x.slug }), x.years,
      x.noticeHours ?? 12, x.mcp ?? true, published ? now : null]);
  const id = r.rows[0].id;
  // Zdjęcia demonstracyjne (fikcyjne osoby, wygenerowane) — tylko jeśli pliki są w public/demo-photos.
  if (existsSync(join(process.cwd(), "public", "demo-photos", `${x.slug}-avatar.jpg`))) {
    await db.query(`UPDATE experts SET photo_path = $2, gallery = $3 WHERE id = $1`, [id, `/demo-photos/${x.slug}-avatar.jpg`, [1, 2, 3].map((n) => `/demo-photos/${x.slug}-${n}.jpg`)]);
  }
  await db.query(`INSERT INTO expert_private (expert_id, contact_email, contact_phone, notes) VALUES ($1,$2,$3,$4)`,
    [id, `${x.slug}@prywatny.profile-on.test`, "+48 000 000 000", "PRYWATNA NOTATKA DEMO — nie może pojawić się publicznie."]);
  if (x.modes !== "online") await db.query(`INSERT INTO locations (expert_id, label, address, city) VALUES ($1,$2,$3,$4)`, [id, "Gabinet", x.address ?? `ul. Przykładowa 1, ${x.city}`, x.city]);

  for (const [i, f] of x.facts.entries()) {
    await db.query(
      `INSERT INTO evidence (public_id, expert_id, tag, status, kind, section, public_excerpt, source, source_date, approved_at, created_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10, $10::timestamptz + ($11 * interval '1 second'))`,
      [pid("ev", `${x.slug}:${i}`), id, f.tag, f.status ?? "yes", { d: "declaration", v: "verified", r: "review" }[f.kind ?? "d"],
        f.section ?? "experience", f.text, f.source ?? "Deklaracja w profilu", DateTime.fromJSDate(now).minus({ days: 30 }).toISODate(), now, i]);
  }
  for (const [i, s] of x.services.entries()) {
    await db.query(
      `INSERT INTO services (public_id, expert_id, name, description, includes, price_note, duration_min, price_minor, mode, bookable, is_consultation, position)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)`,
      [pid("svc", `${x.slug}:${s.name}`), id, s.name, s.desc, s.includes ?? "", s.note ?? "", s.min, s.pln == null ? null : s.pln * 100,
        s.mode ?? (x.modes === "both" ? "both" : x.modes), s.bookable ?? true, s.consult ?? (s.pln != null && s.bookable !== false), i]);
  }
  for (const [days, a, b, mode] of HOURS[x.hours]) {
    for (const d of days) await db.query(`INSERT INTO availability_rules (expert_id, weekday, start_min, end_min, mode) VALUES ($1,$2,$3,$4,$5)`, [id, d, a, b, mode]);
  }
  if (x.soon) {
    // Dodatkowe godziny w trzech najbliższych dniach — dane dynamiczne względem dnia uruchomienia seeda.
    const [a, b] = x.hours === "morn" ? [7 * 60 + 30, 11 * 60] : x.hours === "eve" ? [15 * 60, 20 * 60] : [9 * 60, 18 * 60];
    for (let i = 1; i <= 3; i++) {
      await db.query(`INSERT INTO availability_exceptions (expert_id, day, closed, start_min, end_min, mode, note) VALUES ($1,$2,false,$3,$4,'both','Dodatkowe godziny (demo)')`,
        [id, DateTime.fromJSDate(now, { zone: "Europe/Warsaw" }).plus({ days: i }).toISODate(), a, b]);
    }
  }
  for (const [rating, body, ago] of x.reviews ?? []) {
    await db.query(`INSERT INTO reviews (expert_id, rating, body, service_name, visit_date, visit_confirmed, status, created_at) VALUES ($1,$2,$3,$4,$5,true,'published',$6)`,
      [id, rating, body, x.services[0].name, DateTime.fromJSDate(now).minus({ days: ago }).toISODate(), DateTime.fromJSDate(now).minus({ days: ago - 1 }).toJSDate()]);
  }
  if (x.verified) {
    await db.query(`INSERT INTO verifications (expert_id, scope, method, status, is_simulated, checked_at) VALUES ($1,$2,$3,'verified',true,$4)`,
      [id, x.verified, "Symulowane sprawdzenie w rejestrze (dane testowe)", DateTime.fromJSDate(now).minus({ days: 20 }).toJSDate()]);
  }
  return id;
}

async function demoBookings(db: Db, expertId: string, now: Date): Promise<void> {
  const svc = (await db.query<{ id: string; name: string; duration_min: number; price_minor: number; mode: "both" }>(`SELECT id, name, duration_min, price_minor, mode FROM services WHERE expert_id = $1 AND bookable ORDER BY position LIMIT 1`, [expertId])).rows[0];
  if (!svc) return;
  const ins = (start: Date, status: string, source: string, name: string, key: string) =>
    db.query(
      `INSERT INTO bookings (code, expert_id, service_id, starts_at, ends_at, block_start, block_end, mode, status, client_name, client_email, service_name, price_minor, source, idempotency_key, manage_token_hash, manage_token_expires_at, created_at)
       VALUES ($1,$2,$3,$4,$5,$4,$6,'online',$7,$8,$9,$10,$11,$12,$13,$14,$4,$15) ON CONFLICT DO NOTHING`,
      [`ON-${sha256(key).slice(0, 6).toUpperCase()}`, expertId, svc.id, start, new Date(start.getTime() + svc.duration_min * 60_000), new Date(start.getTime() + (svc.duration_min + 10) * 60_000),
        status, name, `${key}@klient.profile-on.test`, svc.name, svc.price_minor, source, `seed-${key}`, sha256(`seed-token-${key}`), new Date(start.getTime() - 3 * 86_400_000)]);
  // Przeszłe wizyty z różnych źródeł (do statystyk panelu).
  const past = DateTime.fromJSDate(now, { zone: "Europe/Warsaw" }).startOf("day");
  await ins(past.minus({ days: 9 }).set({ hour: 10 }).toJSDate(), "completed", "catalog", "Klient demo A", "demo-a");
  await ins(past.minus({ days: 6 }).set({ hour: 12 }).toJSDate(), "completed", "direct_link", "Klient demo B", "demo-b");
  await ins(past.minus({ days: 3 }).set({ hour: 14 }).toJSDate(), "completed", "mcp", "Klient demo C", "demo-c");
  await ins(past.minus({ days: 2 }).set({ hour: 11 }).toJSDate(), "cancelled", "unknown", "Klient demo D", "demo-d");
  // Nadchodząca wizyta na realnie wolnym terminie.
  const slots = await nextSlots(expertId, { durationMin: svc.duration_min, mode: svc.mode }, now, { days: 14 }, db);
  const later = slots.find((s) => s.start.getTime() > now.getTime() + 4 * 86_400_000) ?? slots[slots.length - 1];
  if (later) await ins(later.start, "confirmed", "direct_link", "Klient demo E", "demo-e");
}

export async function seed(opts: { log?: (s: string) => void; now?: Date } = {}): Promise<{ experts: number; published: number }> {
  const log = opts.log ?? console.log;
  const now = opts.now ?? clockNow();
  const db = pool();
  await syncTaxonomy(db);
  await seedAds(db);
  if (!isShowcase()) {
    log("Dane pokazowe wyłączone — pomijam fikcyjnych ekspertów i konta testowe.");
    return { experts: 0, published: 0 };
  }
  // Idempotencja: dane demonstracyjne usuwamy i odtwarzamy z tymi samymi publicznymi identyfikatorami.
  await db.query(`DELETE FROM bookings WHERE expert_id IN (SELECT id FROM experts WHERE is_demo)`);
  await db.query(`DELETE FROM experts WHERE is_demo`);
  const users = new Map<string, string>();
  const hash = await hashPassword(DEMO_PASSWORD);
  // Konta testowe ze znanym hasłem powstają wyłącznie lokalnie; na hostingu profile pokazowe nie mają właścicieli.
  const demoUsers = isDemoMode() ? DEMO_USERS : [];
  if (!isDemoMode()) await db.query(`DELETE FROM users WHERE is_demo`);
  for (const u of demoUsers) {
    const r = await db.query<{ id: string }>(
      `INSERT INTO users (email, password_hash, role, name, email_verified_at, is_demo) VALUES ($1,$2,$3,$4,$5,true)
       ON CONFLICT (email) DO UPDATE SET password_hash = EXCLUDED.password_hash, role = EXCLUDED.role, name = EXCLUDED.name, email_verified_at = EXCLUDED.email_verified_at RETURNING id`,
      [u.email, hash, u.role, u.name, now]);
    if (u.slug) users.set(u.slug, r.rows[0].id);
  }
  const all = [...CORE_EXPERTS, ...MORE_EXPERTS];
  let published = 0;
  for (const x of all) {
    const id = await insertExpert(db, x, now, users.get(x.slug) ?? null);
    if ((x.status ?? "published") === "published") {
      published++;
      await indexExpert(id, db);
    }
    if (x.slug === "anna-malinowska") {
      await demoBookings(db, id, now);
      await db.query(`UPDATE expert_private SET contact_email = 'anna@demo.profile-on.test' WHERE expert_id = $1`, [id]);
    }
  }
  log(`Seed: ${all.length} fikcyjnych ekspertów (${published} opublikowanych), ${demoUsers.length} konta demo.`);
  return { experts: all.length, published };
}

if (process.argv[1]?.endsWith("seed.ts")) {
  seed().catch((e) => { console.error(e); process.exitCode = 1; }).finally(closePool);
}
