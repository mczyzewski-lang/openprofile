import { SetupNotice } from "@/components/SetupNotice";
import { isLocalBaseUrl, isShowcase } from "@/config";
import Link from "next/link";
import { CategoryGrid } from "@/components/CategoryGrid";
import { Footer } from "@/components/Footer";
import { Header } from "@/components/Header";
import { Portrait } from "@/components/Portrait";
import { SearchBox } from "@/components/SearchBox";
import { brand } from "@/config";
import { soonestExperts } from "@/domain/search/service";
import type { SearchResult } from "@/domain/search/types";
import { m } from "@/i18n";
import { now } from "@/lib/clock";
import { formatPrice, formatSlotRelative } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const h = m.home;
  const current = now();
  let soon: SearchResult[] = [];
  let dbDown = false;
  try {
    soon = await soonestExperts(4, current);
  } catch {
    soon = []; // sekcja znika, gdy brak danych
    dbDown = true;
  }
  return (
    <>
      <Header />
      <main id="tresc">
        {dbDown && (isShowcase() || isLocalBaseUrl()) && <SetupNotice />}
        <section id="szukaj" className="container-page pb-10 pt-10 md:pb-14 md:pt-16">
          <div className="mx-auto max-w-[800px]">
            <p className="eyebrow">{h.eyebrow}</p>
            <h1 className="mt-3 text-[36px] font-extrabold md:text-[60px]">{h.h1}</h1>
            <p className="mt-4 max-w-[620px] text-[17px] text-muted md:text-[18px]">{h.sub}</p>
            <div className="mt-7"><SearchBox /></div>
          </div>
        </section>

        <section id="branze" aria-labelledby="branze-h" className="container-page pb-6 pt-4">
          <h2 id="branze-h" className="text-[24px] font-bold md:text-[28px]">{h.categoriesTitle}</h2>
          <div className="mt-5"><CategoryGrid /></div>
        </section>

        {soon.length > 0 && (
          <section aria-labelledby="soon-h" className="container-page pt-16 md:pt-20">
            <h2 id="soon-h" className="text-[24px] font-bold md:text-[28px]">{h.soonTitle}</h2>
            <p className="mt-2 text-muted">{h.soonSub}</p>
            <ul className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {soon.map((e) => (
                <li key={e.expertId}>
                  <Link href={`/${e.slug}`} className="card flex h-full flex-col p-5 transition-colors hover:border-accent">
                    <div className="flex items-center gap-3.5">
                      <Portrait name={e.name} portrait={e.portrait} photoUrl={e.photoUrl} size={60} />
                      <div className="min-w-0">
                        <p className="truncate font-bold">{e.name}</p>
                        <p className="truncate text-sm text-muted">{e.title}</p>
                      </div>
                    </div>
                    <p className="mt-4 text-[14.5px] font-semibold">{e.service?.name}</p>
                    <p className="text-sm text-muted">{e.service?.durationMin} min · {formatPrice(e.service?.priceMinor)}</p>
                    <p className="mt-auto pt-4 text-sm font-semibold text-accent">Najbliższy termin: {formatSlotRelative(e.slots[0].start, brand.timezone, current.toISOString())}</p>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}

        <section aria-labelledby="kroki-h" className="container-page pt-16 md:pt-24">
          <h2 id="kroki-h" className="text-[24px] font-bold md:text-[28px]">{h.stepsTitle}</h2>
          <ol className="mt-6 grid gap-6 md:grid-cols-3 md:gap-10">
            {h.steps.map((s, i) => (
              <li key={s.t} className="border-t-2 border-ink pt-4">
                <p className="text-sm font-bold text-accent">{String(i + 1).padStart(2, "0")}</p>
                <h3 className="mt-1 text-[19px] font-bold">{s.t}</h3>
                <p className="mt-1.5 text-muted">{s.d}</p>
              </li>
            ))}
          </ol>
        </section>

        <section aria-labelledby="faq-h" className="container-page pt-16 md:pt-24">
          <div className="grid gap-6 md:grid-cols-[1fr_2fr] md:gap-16">
            <h2 id="faq-h" className="text-[24px] font-bold md:text-[28px]">{h.faqTitle}</h2>
            <div className="divide-y divide-line border-y border-line">
              {h.faq.map((f) => (
                <details key={f.q} className="group py-1">
                  <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 text-[17px] font-semibold marker:hidden">
                    {f.q}<span aria-hidden="true" className="text-2xl font-normal text-accent transition-transform group-open:rotate-45">+</span>
                  </summary>
                  <p className="pb-5 pr-8 text-muted">{f.a}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

        <section aria-labelledby="b2b-h" className="container-page pt-16 md:pt-24">
          <div className="rounded-xl bg-soft px-6 py-10 md:px-14 md:py-14">
            <p className="eyebrow">{m.nav.pros}</p>
            <h2 id="b2b-h" className="mt-3 max-w-[720px] text-[26px] font-bold md:text-[34px]">{h.b2bTitle}</h2>
            <div className="mt-6 flex flex-wrap gap-3">
              <Link href="/dolacz" className="btn btn-primary btn-lg">{h.b2bCta}</Link>
              <Link href="/dla-profesjonalistow" className="btn btn-quiet btn-lg">Zobacz, jak to działa</Link>
            </div>
          </div>
        </section>
      </main>
      <Footer />
    </>
  );
}
