import { photoUrlOf } from "../../lib/photos";
import { absoluteUrl } from "../../config";
import { type Db, pool, q, q1 } from "../../lib/db";

export type Channel = "web" | "mcp";

export type PublicEvidence = {
  id: string; tag: string | null; status: "yes" | "no"; kind: "declaration" | "review" | "verified";
  section: "experience" | "credential" | "collaboration" | "scope" | "exclusion"; text: string; source: string; sourceDate: string | null;
};
export type PublicService = {
  id: string; name: string; description: string; includes: string; priceNote: string; durationMin: number;
  priceMinor: number | null; currency: string; mode: "online" | "in_person" | "both"; bookable: boolean; isConsultation: boolean;
};
export type PublicReview = { id: string; rating: number; body: string; serviceName: string; visitDate: string; visitConfirmed: boolean };
export type PublicVerification = { scope: string; method: string; checkedAt: string | null; simulated: boolean };

/** Publiczny widok eksperta. Nie zawiera danych prywatnych, szkiców, notatek ani niezatwierdzonych faktów. */
export type PublicProfile = {
  expertId: string; slug: string; url: string; firstName: string; lastName: string; name: string; title: string;
  professionKey: string | null; categoryKey: string | null; headline: string; about: string; helps: string[]; notDoing: string[];
  faq: { q: string; a: string }[]; cancellationPolicy: string; city: string; languages: string[]; offersOnline: boolean; offersInPerson: boolean;
  timezone: string; portrait: Record<string, unknown>; photoUrl: string | null; gallery: string[]; yearsExperience: number | null;
  locations: { label: string; address: string; city: string }[];
  evidence: PublicEvidence[]; services: PublicService[]; reviews: PublicReview[];
  rating: { average: number | null; count: number }; verifications: PublicVerification[];
  isDemo: boolean; indexingEnabled: boolean; mcpEnabled: boolean; publishedAt: string | null; updatedAt: string;
};

type ExpertRow = {
  id: string; public_id: string; slug: string; status: string; first_name: string; last_name: string; title: string; profession_key: string | null;
  category_key: string | null; headline: string; about: string; helps: string[]; not_doing: string[]; faq: { q: string; a: string }[]; cancellation_policy: string;
  city: string; languages: string[]; offers_online: boolean; offers_in_person: boolean; timezone: string; portrait: Record<string, unknown>; photo_path: string | null;
  gallery: string[] | null; years_experience: number | null; mcp_enabled: boolean; indexing_enabled: boolean; is_demo: boolean; published_at: Date | null; updated_at: Date;
};

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Pobiera profil po slugu lub publicznym ID. Zwraca null dla szkiców i profili wycofanych,
 * a w kanale MCP także dla profili bez włączonego udostępniania przez MCP.
 * `preview` pozwala właścicielowi obejrzeć własny szkic (uprawnienie sprawdza wywołujący).
 */
export async function getPublicProfile(ref: string, opts: { channel?: Channel; preview?: boolean } = {}, db: Db = pool()): Promise<PublicProfile | null> {
  const channel = opts.channel ?? "web";
  const col = ref.startsWith("exp_") ? "e.public_id" : UUID_RE.test(ref) ? "e.id::text" : "e.slug";
  const e = await q1<ExpertRow>(
    `SELECT e.*, p.category_key FROM experts e LEFT JOIN professions p ON p.key = e.profession_key WHERE ${col} = $1`, [ref.toLowerCase()], db);
  if (!e) return null;
  if (!opts.preview && e.status !== "published") return null;
  if (channel === "mcp" && !e.mcp_enabled) return null;
  return hydrate(e, db);
}

async function hydrate(e: ExpertRow, db: Db): Promise<PublicProfile> {
  const [evidence, services, reviews, verifications, locations, agg] = await Promise.all([
    q<{ public_id: string; tag: string | null; status: "yes" | "no"; kind: PublicEvidence["kind"]; section: PublicEvidence["section"]; public_excerpt: string; source: string; source_date: string | null }>(
      `SELECT public_id, tag, status, kind, section, public_excerpt, source, source_date FROM evidence WHERE expert_id = $1 AND approved_at IS NOT NULL ORDER BY created_at, public_id`, [e.id], db),
    q<{ public_id: string; name: string; description: string; includes: string; price_note: string; duration_min: number; price_minor: number | null; currency: string; mode: PublicService["mode"]; bookable: boolean; is_consultation: boolean }>(
      `SELECT public_id, name, description, includes, price_note, duration_min, price_minor, currency, mode, bookable, is_consultation FROM services WHERE expert_id = $1 AND active ORDER BY position, created_at`, [e.id], db),
    q<{ id: string; rating: number; body: string; service_name: string; visit_date: string; visit_confirmed: boolean }>(
      `SELECT id, rating, body, service_name, visit_date, visit_confirmed FROM reviews WHERE expert_id = $1 AND status = 'published' ORDER BY visit_date DESC LIMIT 20`, [e.id], db),
    q<{ scope: string; method: string; checked_at: Date | null; is_simulated: boolean }>(
      `SELECT scope, method, checked_at, is_simulated FROM verifications WHERE expert_id = $1 AND status = 'verified' ORDER BY checked_at`, [e.id], db),
    q<{ label: string; address: string; city: string }>(`SELECT label, address, city FROM locations WHERE expert_id = $1 ORDER BY is_primary DESC`, [e.id], db),
    q1<{ n: number; s: number }>(`SELECT count(*)::int AS n, coalesce(sum(rating),0)::int AS s FROM reviews WHERE expert_id = $1 AND status = 'published'`, [e.id], db),
  ]);
  const count = agg?.n ?? 0;
  return {
    expertId: e.public_id, slug: e.slug, url: absoluteUrl(`/${e.slug}`), firstName: e.first_name, lastName: e.last_name,
    name: `${e.first_name} ${e.last_name}`.trim(), title: e.title, professionKey: e.profession_key, categoryKey: e.category_key,
    headline: e.headline, about: e.about, helps: e.helps ?? [], notDoing: e.not_doing ?? [], faq: e.faq ?? [], cancellationPolicy: e.cancellation_policy,
    city: e.city, languages: e.languages, offersOnline: e.offers_online, offersInPerson: e.offers_in_person, timezone: e.timezone,
    portrait: e.portrait ?? {}, photoUrl: photoUrlOf(e.photo_path), gallery: (e.gallery ?? []).filter((g) => g.startsWith("/")), yearsExperience: e.years_experience, locations,
    evidence: evidence.map((x) => ({ id: x.public_id, tag: x.tag, status: x.status, kind: x.kind, section: x.section, text: x.public_excerpt, source: x.source, sourceDate: x.source_date })),
    services: services.map((s) => ({ id: s.public_id, name: s.name, description: s.description, includes: s.includes, priceNote: s.price_note, durationMin: s.duration_min, priceMinor: s.price_minor, currency: s.currency, mode: s.mode, bookable: s.bookable, isConsultation: s.is_consultation })),
    reviews: reviews.map((r) => ({ id: r.id, rating: r.rating, body: r.body, serviceName: r.service_name, visitDate: r.visit_date, visitConfirmed: r.visit_confirmed })),
    rating: { average: count ? Math.round(((agg!.s / count) + Number.EPSILON) * 10) / 10 : null, count },
    verifications: verifications.map((v) => ({ scope: v.scope, method: v.method, checkedAt: v.checked_at?.toISOString() ?? null, simulated: v.is_simulated })),
    isDemo: e.is_demo, indexingEnabled: e.indexing_enabled, mcpEnabled: e.mcp_enabled, publishedAt: e.published_at?.toISOString() ?? null, updatedAt: e.updated_at.toISOString(),
  };
}

/** Wewnętrzne ID (uuid) dla publicznego identyfikatora — tylko dla profili widocznych w danym kanale. */
export async function resolveExpertId(ref: string, channel: Channel = "web", db: Db = pool()): Promise<string | null> {
  const col = ref.startsWith("exp_") ? "public_id" : UUID_RE.test(ref) ? "id::text" : "slug";
  const r = await q1<{ id: string }>(`SELECT id FROM experts WHERE ${col} = $1 AND status = 'published' ${channel === "mcp" ? "AND mcp_enabled" : ""}`, [ref.toLowerCase()], db);
  return r?.id ?? null;
}

export async function resolveService(expertUuid: string, serviceRef: string, db: Db = pool()): Promise<{ id: string; public_id: string; name: string; duration_min: number; price_minor: number | null; currency: string; mode: "online" | "in_person" | "both"; bookable: boolean } | null> {
  return q1(`SELECT id, public_id, name, duration_min, price_minor, currency, mode, bookable FROM services WHERE expert_id = $1 AND active AND (public_id = $2 OR id::text = $2)`, [expertUuid, serviceRef], db);
}
