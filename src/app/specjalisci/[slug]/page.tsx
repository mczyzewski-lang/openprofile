import { photoUrlOf } from "@/lib/photos";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Footer } from "@/components/Footer";
import { Header } from "@/components/Header";
import { Portrait } from "@/components/Portrait";
import { SearchBox } from "@/components/SearchBox";
import { CATEGORY_BY_SLUG, PROFESSIONS } from "@/domain/search/lexicon";
import { q } from "@/lib/db";
import { formatPrice, modeLabel, pluralPl, reviewsLabel } from "@/lib/format";

export const dynamic = "force-dynamic";
type Props = { params: Promise<{ slug: string }>; searchParams: Promise<{ zawod?: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const c = CATEGORY_BY_SLUG.get((await params).slug);
  return c ? { title: `${c.name} — porównaj doświadczenie, ceny i terminy`, description: `${c.name}: opisz swoją sytuację i porównaj specjalistów według doświadczenia, cen oraz wolnych terminów.` } : { title: "Nie znaleziono" };
}

type Row = { slug: string; first_name: string; last_name: string; title: string; headline: string; city: string; offers_online: boolean; offers_in_person: boolean; portrait: Record<string, unknown>; photo_path: string | null; price: number | null; n: number; avg: number | null; verified: boolean };

export default async function CategoryPage({ params, searchParams }: Props) {
  const c = CATEGORY_BY_SLUG.get((await params).slug);
  if (!c) notFound();
  const profs = PROFESSIONS.filter((p) => p.category === c.key);
  const wanted = (await searchParams).zawod;
  const chosen = profs.find((p) => p.key === wanted) ?? null;
  const rows = await q<Row>(
    `SELECT e.slug, e.first_name, e.last_name, e.title, e.headline, e.city, e.offers_online, e.offers_in_person, e.portrait, e.photo_path,
       (SELECT min(price_minor) FROM services s WHERE s.expert_id = e.id AND s.active AND s.bookable) AS price,
       (SELECT count(*)::int FROM reviews r WHERE r.expert_id = e.id AND r.status = 'published') AS n,
       (SELECT round(avg(rating)::numeric, 1)::float FROM reviews r WHERE r.expert_id = e.id AND r.status = 'published') AS avg,
       EXISTS (SELECT 1 FROM verifications v WHERE v.expert_id = e.id AND v.status = 'verified') AS verified
     FROM experts e JOIN professions p ON p.key = e.profession_key
     WHERE e.status = 'published' AND p.category_key = $1 AND ($2::text IS NULL OR e.profession_key = $2)
     ORDER BY e.last_name, e.first_name LIMIT 60`, [c.key, chosen?.key ?? null]);
  return (
    <>
      <Header />
      <main id="tresc" className="container-page pb-16 pt-8 md:pt-12">
        <nav aria-label="Okruszki" className="text-[14px] text-muted"><Link href="/" className="hover:underline">Strona główna</Link> / <Link href="/#branze" className="hover:underline">Specjalizacje</Link></nav>
        <h1 className="mt-3 text-[34px] font-extrabold leading-tight tracking-tight md:text-[44px]">{c.name}</h1>
        <p className="mt-3 max-w-[640px] text-[17px] text-muted">Opisz swoją sytuację — dopasujemy osoby, które potwierdzają doświadczenie w takich sprawach, i pokażemy ich ceny oraz wolne terminy.</p>
        <div className="mt-6 max-w-[800px]"><SearchBox category={c.key} examples={false} placeholder="Napisz, w czym potrzebujesz pomocy…" /></div>

        {profs.length > 1 && (
          <nav aria-label="Zawód" className="mt-10 flex flex-wrap gap-2">
            <Link href={`/specjalisci/${c.slug}`} aria-current={!chosen ? "page" : undefined} className={`inline-flex min-h-11 items-center rounded-full border px-4 text-[14.5px] font-semibold ${!chosen ? "border-accent bg-soft text-accent-strong" : "border-line-strong bg-surface hover:border-ink"}`}>Wszyscy</Link>
            {profs.map((p) => <Link key={p.key} href={`/specjalisci/${c.slug}?zawod=${p.key}`} aria-current={chosen?.key === p.key ? "page" : undefined} className={`inline-flex min-h-11 items-center rounded-full border px-4 text-[14.5px] font-semibold ${chosen?.key === p.key ? "border-accent bg-soft text-accent-strong" : "border-line-strong bg-surface hover:border-ink"}`}>{p.plural}</Link>)}
          </nav>
        )}
        <h2 className="mt-8 text-[18px] font-bold" data-testid="category-count">{rows.length ? `${rows.length} ${pluralPl(rows.length, "profil", "profile", "profili")}, alfabetycznie` : "Nie mamy jeszcze profili w tej specjalizacji"}</h2>
        {rows.length === 0 && <p className="mt-2 text-muted">Jesteś specjalistą w tej dziedzinie? <Link href="/dolacz" className="link">Dodaj bezpłatny profil</Link>.</p>}
        <ul className="mt-4 grid gap-4 md:grid-cols-2">
          {rows.map((r) => {
            const name = `${r.first_name} ${r.last_name}`;
            return (
              <li key={r.slug}><Link href={`/${r.slug}`} className="card flex h-full gap-4 p-5 hover:border-accent" data-testid="category-expert">
                <Portrait name={name} portrait={r.portrait} photoUrl={photoUrlOf(r.photo_path)} size={64} />
                <span className="min-w-0"><span className="block text-[17px] font-bold leading-tight">{name}</span>
                  <span className="block text-[14.5px] text-muted">{r.title} · {modeLabel(r.offers_online, r.offers_in_person, r.city)}</span>
                  <span className="mt-1.5 block text-[15px]">{r.headline}</span>
                  <span className="mt-2 block text-[14px] text-muted">{r.price != null ? <>konsultacja od <span className="font-bold text-ink">{formatPrice(r.price)}</span> · </> : null}{r.n ? `${String(r.avg).replace(".", ",")} · ${reviewsLabel(r.n)}` : "nowy profil"}{r.verified ? " · sprawdzone uprawnienia" : ""}</span></span>
              </Link></li>
            );
          })}
        </ul>
        <p className="mt-6 text-[13px] text-faint">Lista alfabetyczna, bez wyróżnień płatnych. Dopasowanie do Twojej sytuacji zobaczysz po wpisaniu opisu. <Link href="/zasady-rankingu" className="underline">Zasady rankingu</Link></p>
      </main>
      <Footer />
    </>
  );
}
