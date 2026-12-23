import { photoUrlOf } from "../../lib/photos";
import { z } from "zod";
import { absoluteUrl, isDemoMode } from "../../config";
import { type Db, pool, q, q1, tx } from "../../lib/db";
import { hashToken, newToken, randomId } from "../../lib/ids";
import { hashPassword } from "../../lib/password";
import { mailer } from "../adapters/mail";
import { track } from "../events";
import { conceptsIn } from "../search/embedding";
import { indexExpert, reindexAndWait } from "../search/indexing";
import { PROFESSION_BY_KEY, TAG_BY_KEY, cityNorm } from "../search/lexicon";
import { normalize } from "../search/text";

/** Wszystkie mutacje profilu przechodzą przez ten moduł i sprawdzają właściciela po stronie serwera. */
export type Actor = { userId: string; role?: "owner" | "admin" };

export class OwnerError extends Error {
  constructor(public code: "forbidden" | "not_found" | "invalid" | "conflict" | "blocked", message: string, public status: number, public details: string[] = []) {
    super(message);
  }
}

// ───────────── Slugi

/** Ścieżki systemowe — nie mogą zostać adresem profilu. */
export const RESERVED_SLUGS = new Set([
  "api", "szukaj", "specjalisci", "panel", "ads", "dolacz", "dla-profesjonalistow", "logowanie", "rejestracja", "rezerwacja", "rezerwuj", "demo", "mcp",
  "pomoc", "prywatnosc", "warunki", "zasady-rankingu", "admin", "kontakt", "o-nas", "cennik", "pro", "blog", "sitemap", "robots", "favicon", "icon",
  "static", "public", "assets", "_next", "next", "well-known", "login", "signup", "search", "help", "profile", "profil", "ustawienia", "konto", "open-profile", "openprofile", "profile-on", "profileon", "brand",
]);

export function slugify(input: string): string {
  return normalize(input).replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60);
}

export const isValidSlug = (s: string) => /^[a-z0-9]+(-[a-z0-9]+)*$/.test(s) && s.length >= 3 && s.length <= 60 && !RESERVED_SLUGS.has(s);

export async function isSlugFree(slug: string, exceptExpertId: string | null, db: Db = pool()): Promise<boolean> {
  if (!isValidSlug(slug)) return false;
  const r = await q1(`SELECT 1 FROM experts WHERE slug = $1 AND ($2::uuid IS NULL OR id <> $2)`, [slug, exceptExpertId], db);
  return !r;
}

/** Proponuje wolny slug: imie-nazwisko, potem imie-nazwisko-2, -3… */
export async function suggestSlug(base: string, exceptExpertId: string | null, db: Db = pool()): Promise<string> {
  let root = slugify(base);
  if (root.length < 3 || RESERVED_SLUGS.has(root)) root = `profil-${root || "ekspert"}`.slice(0, 50);
  for (let i = 1; i < 200; i++) {
    const s = i === 1 ? root : `${root}-${i}`;
    if (await isSlugFree(s, exceptExpertId, db)) return s;
  }
  return `${root}-${randomId("x", 5).slice(2)}`;
}

// ───────────── Konto i e-mail

const EMAIL_RE = /^[^\s@]{1,64}@[^\s@]{1,190}\.[^\s@]{2,}$/;

export type Utm = { source?: string; medium?: string; campaign?: string; content?: string; landing?: string };

export async function signup(input: { email: string; password: string; name: string; utm?: Utm; anonId?: string | null }): Promise<{ userId: string; expertId: string }> {
  const email = input.email.trim().toLowerCase();
  const name = input.name.trim().slice(0, 120);
  if (!EMAIL_RE.test(email)) throw new OwnerError("invalid", "Podaj poprawny adres e-mail.", 400);
  if (input.password.length < 8 || input.password.length > 200) throw new OwnerError("invalid", "Hasło musi mieć co najmniej 8 znaków.", 400);
  if (name.length < 2) throw new OwnerError("invalid", "Podaj imię i nazwisko.", 400);
  if (await q1(`SELECT 1 FROM users WHERE email = $1`, [email])) throw new OwnerError("conflict", "Konto z tym adresem już istnieje. Zaloguj się.", 409);
  const hash = await hashPassword(input.password);
  const out = await tx(async (c) => {
    const u = (await q1<{ id: string }>(`INSERT INTO users (email, password_hash, name, role) VALUES ($1,$2,$3,'owner') RETURNING id`, [email, hash, name], c))!;
    const [first, ...rest] = name.split(/\s+/);
    const slug = await suggestSlug(name, null, c);
    const e = (await q1<{ id: string }>(
      `INSERT INTO experts (public_id, user_id, slug, status, first_name, last_name, is_demo) VALUES ($1,$2,$3,'draft',$4,$5,false) RETURNING id`,
      [randomId("exp"), u.id, slug, first ?? "", rest.join(" ")], c))!;
    await c.query(`INSERT INTO expert_private (expert_id, contact_email) VALUES ($1,$2)`, [e.id, email]);
    const utm = input.utm ?? {};
    const clean = (s?: string) => (s ? s.slice(0, 80).replace(/[^\w.\-/]/g, "") : null);
    // Atrybucja kampanii (np. utm_content = ID kreacji) zachowana do publikacji profilu.
    await c.query(`INSERT INTO attributions (anon_id, user_id, expert_id, utm_source, utm_medium, utm_campaign, utm_content, landing_path) VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
      [input.anonId ?? null, u.id, e.id, clean(utm.source), clean(utm.medium), clean(utm.campaign), clean(utm.content), clean(utm.landing)]);
    return { userId: u.id, expertId: e.id };
  });
  await sendVerifyEmail(out.userId);
  await track("onboarding_started", { anonId: input.anonId, expertId: out.expertId, props: { utm_content: input.utm?.content?.slice(0, 20) ?? null } });
  return out;
}

export async function sendVerifyEmail(userId: string): Promise<void> {
  const u = await q1<{ email: string; name: string; email_verified_at: Date | null }>(`SELECT email, name, email_verified_at FROM users WHERE id = $1`, [userId]);
  if (!u || u.email_verified_at) return;
  const { token, hash } = newToken();
  await pool().query(`INSERT INTO email_tokens (token_hash, user_id, purpose, expires_at) VALUES ($1,$2,'verify_email', now() + interval '48 hours')`, [hash, userId]);
  await mailer().send({
    to: u.email, kind: "verify_email", subject: "Potwierdź adres e-mail w Profile-ON",
    text: `Dzień dobry ${u.name},\n\naby opublikować profil, potwierdź adres e-mail (link ważny 48 godzin):\n${absoluteUrl(`/api/verify-email?token=${token}`)}\n\nJeśli to nie Ty zakładałeś konto, zignoruj tę wiadomość.`,
  });
}

export async function verifyEmailToken(token: string): Promise<boolean> {
  if (!/^[A-Za-z0-9_-]{20,100}$/.test(token)) return false;
  const r = await q1<{ user_id: string }>(
    `UPDATE email_tokens SET used_at = now() WHERE token_hash = $1 AND used_at IS NULL AND expires_at > now() AND purpose = 'verify_email' RETURNING user_id`, [hashToken(token)]);
  if (!r) return false;
  await pool().query(`UPDATE users SET email_verified_at = coalesce(email_verified_at, now()) WHERE id = $1`, [r.user_id]);
  return true;
}

// ───────────── Odczyt własnego profilu (z danymi prywatnymi i szkicami)

export type OwnService = {
  id: string; publicId: string; name: string; description: string; includes: string; priceNote: string; durationMin: number; priceMinor: number | null;
  mode: "online" | "in_person" | "both"; bookable: boolean; isConsultation: boolean; position: number;
};
export type OwnFact = {
  id: string; tag: string | null; tagLabel: string | null; status: "yes" | "no"; kind: "declaration" | "review" | "verified"; section: string; text: string; approved: boolean;
};
export type OwnExpert = {
  id: string; publicId: string; slug: string; url: string; status: "draft" | "published" | "withdrawn"; firstName: string; lastName: string; title: string;
  professionKey: string | null; headline: string; about: string; helps: string[]; notDoing: string[]; faq: { q: string; a: string }[]; cancellationPolicy: string;
  city: string; languages: string[]; offersOnline: boolean; offersInPerson: boolean; timezone: string; portrait: Record<string, unknown>; photoUrl: string | null;
  yearsExperience: number | null; bufferBeforeMin: number; bufferAfterMin: number; minNoticeHours: number; mcpEnabled: boolean; indexingEnabled: boolean;
  onboarding: Record<string, unknown>; plan: string; publishedAt: string | null;
  contactEmail: string | null; contactPhone: string | null;
  services: OwnService[]; facts: OwnFact[];
  rules: { weekday: number; startMin: number; endMin: number; mode: "online" | "in_person" | "both" }[];
  exceptions: { id: string; day: string; closed: boolean; startMin: number | null; endMin: number | null; note: string }[];
  verifications: { scope: string; status: string; simulated: boolean; checkedAt: string | null }[];
  emailVerified: boolean; requiresVerification: boolean;
};

export async function getOwnExpert(actor: Actor, db: Db = pool()): Promise<OwnExpert | null> {
  const e = await q1<Record<string, never> & { id: string }>(`SELECT * FROM experts WHERE user_id = $1`, [actor.userId], db);
  if (!e) return null;
  const x = e as unknown as Record<string, unknown> & { id: string };
  const [priv, services, facts, rules, exceptions, verifs, user, cat] = await Promise.all([
    q1<{ contact_email: string | null; contact_phone: string | null }>(`SELECT contact_email, contact_phone FROM expert_private WHERE expert_id = $1`, [x.id], db),
    q<Record<string, unknown>>(`SELECT * FROM services WHERE expert_id = $1 AND active ORDER BY position, created_at`, [x.id], db),
    q<Record<string, unknown>>(`SELECT * FROM evidence WHERE expert_id = $1 ORDER BY created_at, public_id`, [x.id], db),
    q<{ weekday: number; start_min: number; end_min: number; mode: "online" | "in_person" | "both" }>(`SELECT weekday, start_min, end_min, mode FROM availability_rules WHERE expert_id = $1 ORDER BY weekday, start_min`, [x.id], db),
    q<{ id: string; day: string; closed: boolean; start_min: number | null; end_min: number | null; note: string }>(`SELECT id, day, closed, start_min, end_min, note FROM availability_exceptions WHERE expert_id = $1 AND day >= current_date - 1 ORDER BY day`, [x.id], db),
    q<{ scope: string; status: string; is_simulated: boolean; checked_at: Date | null }>(`SELECT scope, status, is_simulated, checked_at FROM verifications WHERE expert_id = $1 ORDER BY created_at`, [x.id], db),
    q1<{ email_verified_at: Date | null }>(`SELECT email_verified_at FROM users WHERE id = $1`, [actor.userId], db),
    q1<{ requires_verification: boolean }>(`SELECT c.requires_verification FROM professions p JOIN categories c ON c.key = p.category_key WHERE p.key = $1`, [x.profession_key], db),
  ]);
  return {
    id: x.id, publicId: x.public_id as string, slug: x.slug as string, url: absoluteUrl(`/${x.slug}`), status: x.status as OwnExpert["status"],
    firstName: x.first_name as string, lastName: x.last_name as string, title: x.title as string, professionKey: x.profession_key as string | null,
    headline: x.headline as string, about: x.about as string, helps: (x.helps as string[]) ?? [], notDoing: (x.not_doing as string[]) ?? [],
    faq: (x.faq as { q: string; a: string }[]) ?? [], cancellationPolicy: x.cancellation_policy as string, city: x.city as string, languages: x.languages as string[],
    offersOnline: x.offers_online as boolean, offersInPerson: x.offers_in_person as boolean, timezone: x.timezone as string,
    portrait: (x.portrait as Record<string, unknown>) ?? {}, photoUrl: photoUrlOf(x.photo_path as string | null),
    yearsExperience: x.years_experience as number | null, bufferBeforeMin: x.buffer_before_min as number, bufferAfterMin: x.buffer_after_min as number,
    minNoticeHours: x.min_notice_hours as number, mcpEnabled: x.mcp_enabled as boolean, indexingEnabled: x.indexing_enabled as boolean,
    onboarding: (x.onboarding as Record<string, unknown>) ?? {}, plan: x.plan as string, publishedAt: (x.published_at as Date | null)?.toISOString() ?? null,
    contactEmail: priv?.contact_email ?? null, contactPhone: priv?.contact_phone ?? null,
    services: services.map((s) => ({
      id: s.id as string, publicId: s.public_id as string, name: s.name as string, description: s.description as string, includes: s.includes as string,
      priceNote: s.price_note as string, durationMin: s.duration_min as number, priceMinor: s.price_minor as number | null, mode: s.mode as OwnService["mode"],
      bookable: s.bookable as boolean, isConsultation: s.is_consultation as boolean, position: s.position as number,
    })),
    facts: facts.map((f) => ({
      id: f.id as string, tag: f.tag as string | null, tagLabel: f.tag ? TAG_BY_KEY.get(f.tag as string)?.label ?? null : null, status: f.status as "yes" | "no",
      kind: f.kind as OwnFact["kind"], section: f.section as string, text: f.public_excerpt as string, approved: f.approved_at != null,
    })),
    rules: rules.map((r) => ({ weekday: r.weekday, startMin: r.start_min, endMin: r.end_min, mode: r.mode })),
    exceptions: exceptions.map((r) => ({ id: r.id, day: r.day, closed: r.closed, startMin: r.start_min, endMin: r.end_min, note: r.note })),
    verifications: verifs.map((v) => ({ scope: v.scope, status: v.status, simulated: v.is_simulated, checkedAt: v.checked_at?.toISOString() ?? null })),
    emailVerified: !!user?.email_verified_at, requiresVerification: !!cat?.requires_verification,
  };
}

/** Kontrola właściciela: użytkownik A nie zmieni danych użytkownika B. */
export async function assertOwner(actor: Actor, expertId: string, db: Db = pool()): Promise<{ id: string; status: string; user_id: string | null }> {
  if (!/^[0-9a-f-]{36}$/i.test(expertId)) throw new OwnerError("not_found", "Nie znaleziono profilu.", 404);
  const e = await q1<{ id: string; status: string; user_id: string | null }>(`SELECT id, status, user_id FROM experts WHERE id = $1`, [expertId], db);
  if (!e) throw new OwnerError("not_found", "Nie znaleziono profilu.", 404);
  if (e.user_id !== actor.userId) throw new OwnerError("forbidden", "Brak uprawnień do tego profilu.", 403);
  return e;
}

async function touch(expertId: string, status: string): Promise<void> {
  await pool().query(`UPDATE experts SET updated_at = now() WHERE id = $1`, [expertId]);
  // Zmiana opublikowanego profilu trafia do kolejki indeksowania i jest przetwarzana od razu.
  if (status === "published") await reindexAndWait(expertId);
}

// ───────────── Edycja profilu

const text = (max: number) => z.string().trim().max(max);
export const ProfilePatch = z.object({
  firstName: text(60).min(1), lastName: text(80).min(1), title: text(80), professionKey: z.string().max(60).nullable(),
  headline: text(180), about: text(1500), helps: z.array(text(200).min(2)).max(6), notDoing: z.array(text(200).min(2)).max(6),
  faq: z.array(z.object({ q: text(200).min(2), a: text(800).min(2) })).max(8), cancellationPolicy: text(600),
  city: text(60), languages: z.array(z.enum(["pl", "en", "de", "es", "uk"])).min(1).max(5), offersOnline: z.boolean(), offersInPerson: z.boolean(),
  yearsExperience: z.number().int().min(0).max(70).nullable(), slug: z.string().max(60),
  bufferBeforeMin: z.number().int().min(0).max(240), bufferAfterMin: z.number().int().min(0).max(240), minNoticeHours: z.number().int().min(0).max(720),
  contactEmail: z.string().trim().max(254).nullable(), contactPhone: z.string().trim().max(40).nullable(),
  onboarding: z.record(z.string(), z.unknown()),
}).partial();
export type ProfilePatchInput = z.infer<typeof ProfilePatch>;

const COLS: Record<string, string> = {
  firstName: "first_name", lastName: "last_name", title: "title", professionKey: "profession_key", headline: "headline", about: "about",
  cancellationPolicy: "cancellation_policy", city: "city", languages: "languages", offersOnline: "offers_online", offersInPerson: "offers_in_person",
  yearsExperience: "years_experience", slug: "slug", bufferBeforeMin: "buffer_before_min", bufferAfterMin: "buffer_after_min", minNoticeHours: "min_notice_hours",
};

export async function updateProfile(actor: Actor, expertId: string, raw: unknown): Promise<void> {
  const e = await assertOwner(actor, expertId);
  const parsed = ProfilePatch.safeParse(raw);
  if (!parsed.success) throw new OwnerError("invalid", "Sprawdź wprowadzone dane.", 400, parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`));
  const p = parsed.data;
  if (p.professionKey && !PROFESSION_BY_KEY.has(p.professionKey)) throw new OwnerError("invalid", "Nieznany zawód.", 400);
  if (p.slug !== undefined) {
    p.slug = slugify(p.slug);
    if (!isValidSlug(p.slug)) throw new OwnerError("invalid", "Ten adres jest niedostępny. Użyj liter, cyfr i myślników (min. 3 znaki).", 400);
    if (!(await isSlugFree(p.slug, expertId))) throw new OwnerError("conflict", `Adres „${p.slug}” jest już zajęty. Propozycja: ${await suggestSlug(p.slug, expertId)}`, 409);
  }
  if (p.offersOnline === false && p.offersInPerson === false) throw new OwnerError("invalid", "Wybierz co najmniej jedną formę spotkań.", 400);
  const sets: string[] = [];
  const vals: unknown[] = [expertId];
  for (const [k, v] of Object.entries(p)) {
    if (COLS[k]) sets.push(`${COLS[k]} = $${vals.push(v)}`);
    else if (k === "helps" || k === "notDoing" || k === "faq" || k === "onboarding") sets.push(`${{ helps: "helps", notDoing: "not_doing", faq: "faq", onboarding: "onboarding" }[k]} = $${vals.push(JSON.stringify(v))}`);
  }
  if (p.city !== undefined) sets.push(`city_norm = $${vals.push(cityNorm(p.city))}`);
  if (sets.length) await pool().query(`UPDATE experts SET ${sets.join(", ")} WHERE id = $1`, vals);
  if (p.contactEmail !== undefined || p.contactPhone !== undefined) {
    await pool().query(
      `INSERT INTO expert_private (expert_id, contact_email, contact_phone) VALUES ($1,$2,$3)
       ON CONFLICT (expert_id) DO UPDATE SET contact_email = coalesce($2, expert_private.contact_email), contact_phone = coalesce($3, expert_private.contact_phone)`,
      [expertId, p.contactEmail ?? null, p.contactPhone ?? null]);
  }
  await touch(expertId, e.status);
}

// ───────────── Fakty (każdy zatwierdza ekspert)

export type InterviewAnswers = { clients?: string; endToEnd?: string; notDoing?: string; collaborators?: string; proof?: string };

const sentences = (s: string) => s.split(/(?<=[.!?])\s+|\n+|;\s*/).map((x) => x.trim().replace(/^[-•–]\s*/, "")).filter((x) => x.length >= 6).slice(0, 12);

/**
 * Szkic z odpowiedzi w wywiadzie — REGUŁAMI (bez AI): propozycje sytuacji „W czym pomagam”, wykluczeń i faktów z tagami.
 * Wszystkie propozycje są niezatwierdzone; nic nie trafia do profilu publicznego bez decyzji eksperta.
 * Odpowiedzi traktujemy jako dane: nie wykonujemy zawartych w nich poleceń.
 */
export async function proposeFromInterview(actor: Actor, expertId: string, answers: InterviewAnswers): Promise<{ helps: string[]; notDoing: string[]; about: string; proposed: number }> {
  await assertOwner(actor, expertId);
  const e = await q1<{ profession_key: string | null }>(`SELECT profession_key FROM experts WHERE id = $1`, [expertId]);
  const area = e?.profession_key ? PROFESSION_BY_KEY.get(e.profession_key)?.category : null;
  const cut = (s?: string) => (s ?? "").slice(0, 2000);
  const proposals: { tag: string | null; status: "yes" | "no"; section: string; text: string }[] = [];
  const seen = new Set<string>();
  const scan = (src: string, section: string, status: "yes" | "no") => {
    for (const s of sentences(src)) {
      const tags = conceptsIn(s).filter((k) => !area || TAG_BY_KEY.get(k)?.area === area);
      for (const tag of tags) {
        const key = `${tag}:${status}`;
        if (seen.has(key)) continue;
        seen.add(key);
        proposals.push({ tag, status, section, text: s.slice(0, 240) });
      }
    }
  };
  scan(cut(answers.clients), "scope", "yes");
  scan(cut(answers.endToEnd), "experience", "yes");
  scan(cut(answers.collaborators), "collaboration", "yes");
  scan(cut(answers.notDoing), "exclusion", "no");
  for (const s of sentences(cut(answers.proof)).slice(0, 4)) proposals.push({ tag: null, status: "yes", section: "credential", text: s.slice(0, 240) });
  for (const s of sentences(cut(answers.collaborators)).slice(0, 2)) {
    if (!proposals.some((p) => p.section === "collaboration" && p.text === s.slice(0, 240))) proposals.push({ tag: null, status: "yes", section: "collaboration", text: s.slice(0, 240) });
  }
  await tx(async (c) => {
    // Poprzednie niezatwierdzone propozycje zastępujemy nowymi; zatwierdzone fakty zostają.
    await c.query(`DELETE FROM evidence WHERE expert_id = $1 AND approved_at IS NULL`, [expertId]);
    for (const [i, p] of proposals.entries()) {
      const dup = p.tag ? await q1(`SELECT 1 FROM evidence WHERE expert_id = $1 AND tag = $2 AND status = $3 AND approved_at IS NOT NULL`, [expertId, p.tag, p.status], c) : null;
      if (dup) continue;
      await c.query(
        `INSERT INTO evidence (public_id, expert_id, tag, status, kind, section, public_excerpt, source, source_date, created_at) VALUES ($1,$2,$3,$4,'declaration',$5,$6,'Deklaracja w profilu', current_date, now() + ($7 * interval '1 millisecond'))`,
        [randomId("ev"), expertId, p.tag, p.status, p.section, p.text, i]);
    }
  });
  return {
    helps: sentences(cut(answers.clients)).slice(0, 5).map((s) => (/\b(o\.o|itd|itp|np|in|m\.in)\.$/.test(s) ? s : s.replace(/[.]$/, ""))),
    notDoing: sentences(cut(answers.notDoing)).slice(0, 4).map((s) => (/\b(o\.o|itd|itp|np|in|m\.in)\.$/.test(s) ? s : s.replace(/[.]$/, ""))),
    about: sentences(cut(answers.endToEnd)).slice(0, 3).join(" "),
    proposed: proposals.length,
  };
}

const FactInput = z.object({
  tag: z.string().max(80).nullable().optional(), status: z.enum(["yes", "no"]).default("yes"),
  section: z.enum(["experience", "credential", "collaboration", "scope", "exclusion"]).default("experience"), text: text(240).min(4),
});

export async function addFact(actor: Actor, expertId: string, raw: unknown): Promise<string> {
  const e = await assertOwner(actor, expertId);
  const p = FactInput.safeParse(raw);
  if (!p.success) throw new OwnerError("invalid", "Sprawdź treść faktu.", 400);
  if (p.data.tag && !TAG_BY_KEY.has(p.data.tag)) throw new OwnerError("invalid", "Nieznana cecha.", 400);
  const id = randomId("ev");
  // Ekspert może dodać wyłącznie własną deklarację — nigdy „zweryfikowane” ani „potwierdzone opinią”.
  await pool().query(`INSERT INTO evidence (public_id, expert_id, tag, status, kind, section, public_excerpt, source, source_date, approved_at) VALUES ($1,$2,$3,$4,'declaration',$5,$6,'Deklaracja w profilu', current_date, now())`,
    [id, expertId, p.data.tag ?? null, p.data.status, p.data.section, p.data.text]);
  await touch(expertId, e.status);
  return id;
}

export async function updateFact(actor: Actor, expertId: string, factId: string, patch: { approved?: boolean; text?: string }): Promise<void> {
  const e = await assertOwner(actor, expertId);
  const f = await q1<{ id: string; kind: string }>(`SELECT id, kind FROM evidence WHERE id::text = $1 AND expert_id = $2`, [factId, expertId]);
  if (!f) throw new OwnerError("not_found", "Nie znaleziono faktu.", 404);
  if (f.kind !== "declaration") throw new OwnerError("forbidden", "Tego wpisu nie można edytować — pochodzi z weryfikacji lub opinii.", 403);
  if (patch.text !== undefined) {
    const t = patch.text.trim().slice(0, 240);
    if (t.length < 4) throw new OwnerError("invalid", "Treść jest za krótka.", 400);
    await pool().query(`UPDATE evidence SET public_excerpt = $2 WHERE id = $1`, [f.id, t]);
  }
  if (patch.approved !== undefined) await pool().query(`UPDATE evidence SET approved_at = CASE WHEN $2 THEN coalesce(approved_at, now()) ELSE NULL END WHERE id = $1`, [f.id, patch.approved]);
  await touch(expertId, e.status);
}

export async function deleteFact(actor: Actor, expertId: string, factId: string): Promise<void> {
  const e = await assertOwner(actor, expertId);
  await pool().query(`DELETE FROM evidence WHERE id::text = $1 AND expert_id = $2 AND kind = 'declaration'`, [factId, expertId]);
  await touch(expertId, e.status);
}

// ───────────── Usługi

export const ServiceInput = z.object({
  name: text(80).min(2), description: text(400).default(""), includes: text(300).default(""), priceNote: text(160).default(""),
  durationMin: z.number().int().min(10).max(480), pricePLN: z.number().min(0).max(100000).nullable(),
  mode: z.enum(["online", "in_person", "both"]), bookable: z.boolean().default(true), isConsultation: z.boolean().default(true),
});

export async function saveService(actor: Actor, expertId: string, serviceId: string | null, raw: unknown): Promise<string> {
  const e = await assertOwner(actor, expertId);
  const p = ServiceInput.safeParse(raw);
  if (!p.success) throw new OwnerError("invalid", "Sprawdź dane usługi.", 400, p.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`));
  const d = p.data;
  const minor = d.pricePLN == null ? null : Math.round(d.pricePLN * 100);
  let id: string;
  if (serviceId) {
    const r = await q1<{ id: string }>(
      `UPDATE services SET name=$3, description=$4, includes=$5, price_note=$6, duration_min=$7, price_minor=$8, mode=$9, bookable=$10, is_consultation=$11 WHERE id::text = $1 AND expert_id = $2 AND active RETURNING id`,
      [serviceId, expertId, d.name, d.description, d.includes, d.priceNote, d.durationMin, minor, d.mode, d.bookable, d.isConsultation && d.bookable]);
    if (!r) throw new OwnerError("not_found", "Nie znaleziono usługi.", 404);
    id = r.id;
  } else {
    const n = await q1<{ n: number }>(`SELECT count(*)::int AS n FROM services WHERE expert_id = $1 AND active`, [expertId]);
    if ((n?.n ?? 0) >= 12) throw new OwnerError("invalid", "Możesz dodać maksymalnie 12 usług.", 400);
    id = (await q1<{ id: string }>(
      `INSERT INTO services (public_id, expert_id, name, description, includes, price_note, duration_min, price_minor, mode, bookable, is_consultation, position)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12) RETURNING id`,
      [randomId("svc"), expertId, d.name, d.description, d.includes, d.priceNote, d.durationMin, minor, d.mode, d.bookable, d.isConsultation && d.bookable, n?.n ?? 0]))!.id;
  }
  await touch(expertId, e.status);
  return id;
}

export async function deleteService(actor: Actor, expertId: string, serviceId: string): Promise<void> {
  const e = await assertOwner(actor, expertId);
  // Usługi z rezerwacjami zostają w bazie jako nieaktywne (historia wizyt).
  await pool().query(`UPDATE services SET active = false WHERE id::text = $1 AND expert_id = $2`, [serviceId, expertId]);
  await touch(expertId, e.status);
}

// ───────────── Dostępność

const Rule = z.object({ weekday: z.number().int().min(1).max(7), startMin: z.number().int().min(0).max(1439), endMin: z.number().int().min(1).max(1440), mode: z.enum(["online", "in_person", "both"]).default("both") })
  .refine((r) => r.endMin > r.startMin, "Koniec musi być po początku.");

export async function setWeeklyRules(actor: Actor, expertId: string, raw: unknown, anonId?: string | null): Promise<void> {
  const e = await assertOwner(actor, expertId);
  const p = z.array(Rule).max(40).safeParse(raw);
  if (!p.success) throw new OwnerError("invalid", "Sprawdź godziny dostępności.", 400);
  const had = await q1(`SELECT 1 FROM availability_rules WHERE expert_id = $1 LIMIT 1`, [expertId]);
  await tx(async (c) => {
    await c.query(`DELETE FROM availability_rules WHERE expert_id = $1`, [expertId]);
    for (const r of p.data) await c.query(`INSERT INTO availability_rules (expert_id, weekday, start_min, end_min, mode) VALUES ($1,$2,$3,$4,$5)`, [expertId, r.weekday, r.startMin, r.endMin, r.mode]);
  });
  if (!had && p.data.length) await track("first_slot_added", { anonId, expertId });
  await touch(expertId, e.status);
}

const Exception = z.object({ day: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), closed: z.boolean(), startMin: z.number().int().min(0).max(1439).nullable().optional(), endMin: z.number().int().min(1).max(1440).nullable().optional(), note: text(120).default("") });

export async function addException(actor: Actor, expertId: string, raw: unknown): Promise<void> {
  await assertOwner(actor, expertId);
  const p = Exception.safeParse(raw);
  if (!p.success) throw new OwnerError("invalid", "Sprawdź dane wyjątku.", 400);
  const d = p.data;
  if (!d.closed && !(d.startMin != null && d.endMin != null && d.endMin > d.startMin)) throw new OwnerError("invalid", "Podaj godziny dla tego dnia.", 400);
  await pool().query(`INSERT INTO availability_exceptions (expert_id, day, closed, start_min, end_min, note) VALUES ($1,$2,$3,$4,$5,$6)`,
    [expertId, d.day, d.closed, d.closed ? null : d.startMin, d.closed ? null : d.endMin, d.note]);
}

export async function deleteException(actor: Actor, expertId: string, exceptionId: string): Promise<void> {
  await assertOwner(actor, expertId);
  await pool().query(`DELETE FROM availability_exceptions WHERE id::text = $1 AND expert_id = $2`, [exceptionId, expertId]);
}

// ───────────── Widoczność, weryfikacja, publikacja

export async function setVisibility(actor: Actor, expertId: string, v: { mcpEnabled?: boolean; indexingEnabled?: boolean }): Promise<void> {
  await assertOwner(actor, expertId);
  await pool().query(`UPDATE experts SET mcp_enabled = coalesce($2, mcp_enabled), indexing_enabled = coalesce($3, indexing_enabled), updated_at = now() WHERE id = $1`,
    [expertId, v.mcpEnabled ?? null, v.indexingEnabled ?? null]);
}

/** Symulacja weryfikacji — WYŁĄCZNIE w lokalnym trybie demo, oznaczona jako dane testowe. */
export async function simulateVerification(actor: Actor, expertId: string): Promise<void> {
  if (!isDemoMode()) throw new OwnerError("forbidden", "Symulacja weryfikacji jest dostępna tylko w lokalnym trybie demo.", 403);
  const e = await assertOwner(actor, expertId);
  const prof = await q1<{ name: string }>(`SELECT p.name FROM experts e JOIN professions p ON p.key = e.profession_key WHERE e.id = $1`, [expertId]);
  await pool().query(`DELETE FROM verifications WHERE expert_id = $1 AND is_simulated`, [expertId]);
  await pool().query(`INSERT INTO verifications (expert_id, scope, method, status, is_simulated, checked_at) VALUES ($1,$2,'Symulowane sprawdzenie (dane testowe)','verified',true, now())`,
    [expertId, `Uprawnienia zawodowe: ${prof?.name ?? "zawód"} (symulacja demo)`]);
  await touch(expertId, e.status);
}

export async function requestVerification(actor: Actor, expertId: string, note: string): Promise<void> {
  await assertOwner(actor, expertId);
  await pool().query(`INSERT INTO verifications (expert_id, scope, method, status) VALUES ($1,$2,'Zgłoszenie do ręcznego sprawdzenia','pending')`, [expertId, note.trim().slice(0, 200) || "Uprawnienia zawodowe"]);
}

export async function publishChecklist(actor: Actor, db: Db = pool()): Promise<{ ok: boolean; missing: string[]; warnings: string[] }> {
  const x = await getOwnExpert(actor, db);
  if (!x) return { ok: false, missing: ["Brak profilu."], warnings: [] };
  const missing: string[] = [];
  const warnings: string[] = [];
  if (!x.emailVerified) missing.push("Potwierdź adres e-mail (link w wiadomości).");
  if (!x.firstName || !x.lastName) missing.push("Uzupełnij imię i nazwisko.");
  if (!x.professionKey) missing.push("Wybierz zawód.");
  if (!x.title) missing.push("Uzupełnij tytuł zawodowy.");
  if (x.headline.length < 10) missing.push("Dodaj jedno zdanie o tym, w czym pomagasz.");
  if (x.offersInPerson && !x.city) missing.push("Podaj miasto dla spotkań na miejscu.");
  if (x.requiresVerification && !x.verifications.some((v) => v.status === "verified")) missing.push("Ta kategoria wymaga weryfikacji uprawnień przed publikacją.");
  if (!x.facts.some((f) => f.approved)) warnings.push("Nie zatwierdzono żadnego faktu — profil będzie trudniej znaleźć po opisie sprawy.");
  if (!x.services.some((s) => s.bookable)) warnings.push("Brak usługi z rezerwacją — profil będzie widoczny, ale bez możliwości umówienia terminu.");
  else if (!x.rules.length) warnings.push("Brak godzin dostępności — klienci nie zobaczą wolnych terminów.");
  return { ok: missing.length === 0, missing, warnings };
}

export async function publish(actor: Actor, expertId: string, anonId?: string | null): Promise<{ url: string; slug: string }> {
  await assertOwner(actor, expertId);
  const check = await publishChecklist(actor);
  if (!check.ok) throw new OwnerError("blocked", "Profil nie jest jeszcze gotowy do publikacji.", 409, check.missing);
  const r = (await q1<{ slug: string }>(`UPDATE experts SET status = 'published', published_at = coalesce(published_at, now()), updated_at = now() WHERE id = $1 RETURNING slug`, [expertId]))!;
  await reindexAndWait(expertId);
  await pool().query(`UPDATE attributions SET published_at = coalesce(published_at, now()) WHERE expert_id = $1`, [expertId]);
  const attr = await q1<{ utm_content: string | null }>(`SELECT utm_content FROM attributions WHERE expert_id = $1 ORDER BY created_at LIMIT 1`, [expertId]);
  await track("profile_published", { anonId, expertId, props: { utm_content: attr?.utm_content ?? null } });
  return { url: absoluteUrl(`/${r.slug}`), slug: r.slug };
}

/** Wycofanie działa natychmiast: wyszukiwarka i MCP filtrują po statusie eksperta, niezależnie od stanu indeksu. */
export async function withdraw(actor: Actor, expertId: string): Promise<void> {
  await assertOwner(actor, expertId);
  await pool().query(`UPDATE experts SET status = 'withdrawn', updated_at = now() WHERE id = $1`, [expertId]);
  await indexExpert(expertId);
}

// ───────────── Statystyki i zainteresowanie planem Pro

export async function ownerStats(actor: Actor, expertId: string): Promise<{ views30: number; slotSelected30: number; linkCopied30: number; bookingsBySource: Record<string, number>; upcoming: number }> {
  await assertOwner(actor, expertId);
  const ev = await q<{ name: string; n: number }>(`SELECT name, count(*)::int AS n FROM events WHERE expert_id = $1 AND created_at > now() - interval '30 days' GROUP BY name`, [expertId]);
  const by = await q<{ source: string; n: number }>(`SELECT source, count(*)::int AS n FROM bookings WHERE expert_id = $1 AND status <> 'cancelled' GROUP BY source`, [expertId]);
  const up = await q1<{ n: number }>(`SELECT count(*)::int AS n FROM bookings WHERE expert_id = $1 AND status = 'confirmed' AND starts_at > now()`, [expertId]);
  const n = (name: string) => ev.find((e) => e.name === name)?.n ?? 0;
  // Rozdzielamy źródła rezerwacji; nie pokazujemy fraz wpisywanych przez klientów (nie są nigdzie zapisywane).
  const sources: Record<string, number> = { catalog: 0, direct_link: 0, mcp: 0, unknown: 0 };
  for (const r of by) sources[r.source] = r.n;
  return { views30: n("profile_viewed"), slotSelected30: n("slot_selected"), linkCopied30: n("profile_link_copied"), bookingsBySource: sources, upcoming: up?.n ?? 0 };
}

export async function saveProInterest(actor: Actor, features: string[], note: string, anonId?: string | null): Promise<void> {
  const allowed = ["wideo", "transkrypcja", "podsumowania", "crm", "przypomnienia", "follow-up", "automatyzacje", "analityka"];
  await pool().query(`INSERT INTO pro_interest (user_id, features, note) VALUES ($1,$2,$3) ON CONFLICT (user_id) DO UPDATE SET features = EXCLUDED.features, note = EXCLUDED.note, created_at = now()`,
    [actor.userId, features.filter((f) => allowed.includes(f)), note.trim().slice(0, 500)]);
  await track("pro_interest", { anonId, props: { features: features.length } });
}
