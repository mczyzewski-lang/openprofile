import { NextResponse } from "next/server";
import { absoluteUrl, isShowcase, publicBaseUrl } from "@/config";
import { getPublicProfile } from "@/domain/profiles/public";
import { searchExperts } from "@/domain/search/service";
import { hasVector, q1 } from "@/lib/db";
import { recentErrors } from "@/lib/errorLog";
import { dbProblem } from "@/lib/setupHelp";

export const dynamic = "force-dynamic";

/** Stan instalacji — bez sekretów i danych osobowych. Pomaga ustalić, czego brakuje po wdrożeniu. */
export async function GET(req: Request) {
  // Strona błędu pyta o komunikat dla swojego skrótu; pełną listę zwracamy tylko na wdrożeniu pokazowym.
  const digest = new URL(req.url).searchParams.get("digest");
  if (digest) {
    const hit = isShowcase() ? recentErrors().find((e) => e.digest === digest) : undefined;
    let db = true;
    if (!process.env.DATABASE_URL) db = false;
    else await q1(`SELECT 1`).catch(() => { db = false; });
    return NextResponse.json({ error: hit ?? null, node: process.version, setup: !db && isShowcase() ? dbProblem() : null });
  }
  if (!process.env.DATABASE_URL) return NextResponse.json({ ok: false, problem: "Brak zmiennej DATABASE_URL — dodaj bazę PostgreSQL i podłącz ją do usługi." }, { status: 503 });
  try {
    await q1(`SELECT 1`);
  } catch {
    return NextResponse.json({ ok: false, problem: "Nie można połączyć się z bazą wskazaną w DATABASE_URL." }, { status: 503 });
  }
  try {
    const r = await q1<{ n: number }>(`SELECT count(*)::int AS n FROM experts WHERE status = 'published'`);
    // Autotest głównych ścieżek — krótkie komunikaty błędów, bez danych i sekretów.
    const checks: Record<string, string> = {};
    const check = async (name: string, fn: () => Promise<unknown> | unknown) => {
      try { await fn(); checks[name] = "ok"; } catch (e) { checks[name] = String((e as Error).message ?? e).slice(0, 200); }
    };
    await check("adres", () => absoluteUrl("/x"));
    await check("profil", async () => { const f = await q1<{ slug: string }>(`SELECT slug FROM experts WHERE status = 'published' ORDER BY slug LIMIT 1`); if (f) await getPublicProfile(f.slug); });
    await check("wyszukiwanie", () => searchExperts({ query: "prawnik od sporów wspólników", limit: 1, internal: true }));
    await check("kategoria", () => q1(`SELECT e.slug, (SELECT round(avg(rating)::numeric, 1)::float FROM reviews r WHERE r.expert_id = e.id AND r.status = 'published') AS avg
      FROM experts e JOIN professions p ON p.key = e.profession_key WHERE e.status = 'published' AND p.category_key = $1 AND ($2::text IS NULL OR e.profession_key = $2) LIMIT 1`, ["prawo", null]));
    const ok = Object.values(checks).every((v) => v === "ok");
    return NextResponse.json({ ok, profiles: r?.n ?? 0, vectorSearch: await hasVector(), showcaseData: isShowcase(), baseUrl: publicBaseUrl(), node: process.version, checks, recentErrors: isShowcase() ? recentErrors().slice(0, 5) : undefined }, { status: ok ? 200 : 500 });
  } catch {
    return NextResponse.json({ ok: false, problem: "Baza jest pusta — migracje nie zostały wykonane. Uruchom ponownie wdrożenie i sprawdź log startu." }, { status: 503 });
  }
}
