import { BadgeCheck, Check, ChevronDown, Clock, Globe, MapPin, Minus, Video } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Footer } from "@/components/Footer";
import { Header } from "@/components/Header";
import { Portrait } from "@/components/Portrait";
import { brand } from "@/config";
import { slotId } from "@/domain/availability/slots";
import { nextSlots } from "@/domain/booking/bookings";
import { getPublicProfile, type PublicEvidence, type PublicProfile, resolveExpertId, resolveService } from "@/domain/profiles/public";
import { getOwnExpert, isValidSlug } from "@/domain/profiles/owner";
import { CATEGORY_BY_KEY } from "@/domain/search/lexicon";
import { now } from "@/lib/clock";
import { formatPrice, formatSlotRelative, modeLabel, reviewsLabel } from "@/lib/format";
import { currentUser } from "@/server/auth";
import { BackToResults, ProfileViewed, ShareButton, WhyMatch } from "./ProfileClient";

export const dynamic = "force-dynamic";
type Props = { params: Promise<{ slug: string }>; searchParams: Promise<{ podglad?: string }> };

async function load(slug: string, preview: boolean): Promise<{ p: PublicProfile; preview: boolean } | null> {
  if (!isValidSlug(slug)) return null;
  const pub = await getPublicProfile(slug);
  if (pub && !preview) return { p: pub, preview: false };
  if (preview) {
    // Podgląd szkicu: tylko właściciel, sprawdzany po stronie serwera.
    const user = await currentUser();
    const own = user ? await getOwnExpert({ userId: user.id }) : null;
    if (own && own.slug === slug) {
      const p = await getPublicProfile(slug, { preview: true });
      if (p) return { p, preview: own.status !== "published" };
    }
  }
  return pub ? { p: pub, preview: false } : null;
}

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const { slug } = await params;
  const r = await load(slug, (await searchParams).podglad === "1");
  if (!r) return { title: "Nie znaleziono profilu", robots: { index: false } };
  const { p } = r;
  const title = `${p.name} — ${p.title}, ${modeLabel(p.offersOnline, p.offersInPerson, p.city)}`;
  const description = (p.headline || p.about).slice(0, 155);
  const index = p.indexingEnabled && !r.preview && !p.isDemo;
  return { title, description, alternates: { canonical: p.url }, robots: { index, follow: index }, openGraph: { title, description, url: p.url, type: "profile", siteName: brand.name, locale: brand.locale.replace("-", "_") } };
}

const KIND: Record<PublicEvidence["kind"], string> = { declaration: "deklaracja specjalisty", verified: "zweryfikowane", review: "z opinii po spotkaniu" };

export default async function ProfilePage({ params, searchParams }: Props) {
  const { slug } = await params;
  const r = await load(slug, (await searchParams).podglad === "1");
  if (!r) notFound();
  const { p, preview } = r;
  const current = now();
  const bookable = p.services.filter((s) => s.bookable);
  const main = bookable.find((s) => s.isConsultation) ?? bookable[0] ?? null;
  let slots: { id: string; start: string }[] = [];
  if (main && !preview) {
    const uuid = await resolveExpertId(p.expertId);
    const svc = uuid ? await resolveService(uuid, main.id) : null;
    if (uuid && svc) slots = (await nextSlots(uuid, { durationMin: svc.duration_min, mode: svc.mode }, current, { limit: 6 })).map((s) => ({ id: slotId(s.start), start: s.start.toISOString() }));
  }
  const seen = new Set<string>();
  const ev = (section: PublicEvidence["section"][]) => p.evidence.filter((e) => section.includes(e.section) && !seen.has(e.text) && seen.add(e.text));
  const experience = ev(["experience", "credential"]).filter((e) => e.status === "yes");
  const collab = ev(["collaboration"]);
  const category = p.categoryKey ? CATEGORY_BY_KEY.get(p.categoryKey) : null;
  const bookHref = (service?: string, slot?: string) => `/rezerwuj/${p.slug}${service || slot ? `?${new URLSearchParams({ ...(service ? { usluga: service } : {}), ...(slot ? { termin: slot } : {}) })}` : ""}`;
  const verified = p.verifications[0];
  const jsonLd = {
    "@context": "https://schema.org", "@type": "ProfilePage", url: p.url, dateModified: p.updatedAt,
    mainEntity: {
      "@type": "Person", name: p.name, jobTitle: p.title, description: p.headline, url: p.url, knowsLanguage: p.languages,
      ...(p.offersInPerson && p.city ? { address: { "@type": "PostalAddress", addressLocality: p.city, addressCountry: "PL" } } : {}),
      makesOffer: p.services.map((s) => ({ "@type": "Offer", ...(s.priceMinor != null ? { price: (s.priceMinor / 100).toFixed(2), priceCurrency: s.currency } : {}), itemOffered: { "@type": "Service", name: s.name, description: s.description || undefined } })),
    },
  };

  return (
    <>
      <Header />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      {!preview && <ProfileViewed expert={p.expertId} />}
      <main id="tresc" className="container-page pb-28 pt-5 md:pt-8 lg:pb-16">
        {preview && <p role="status" className="mb-5 rounded-lg bg-warn-soft p-4 font-semibold text-warn" data-testid="preview-banner">Podgląd szkicu — tak zobaczą Twój profil klienci po publikacji. Teraz widzisz go tylko Ty. <Link href="/panel" className="underline">Wróć do panelu</Link></p>}
        <div className="flex min-h-11 items-center justify-between gap-3">
          <BackToResults slug={p.slug} fallback={category ? { href: `/specjalisci/${category.slug}`, label: category.name } : null} />
          <ShareButton url={p.url} expert={p.expertId} />
        </div>

        <div className="mt-3 grid gap-10 lg:grid-cols-[minmax(0,64fr)_minmax(0,36fr)]">
          <div className="min-w-0">
            <header className="flex flex-col gap-5 sm:flex-row sm:items-start">
              <Portrait name={p.name} portrait={p.portrait} photoUrl={p.photoUrl} size={112} rounded="xl" />
              <div className="min-w-0">
                <h1 className="text-[30px] font-extrabold leading-tight tracking-tight md:text-[38px]">{p.name}</h1>
                <p className="mt-1 text-[17px] text-muted">{p.title}</p>
                <ul className="mt-3 flex flex-wrap gap-x-5 gap-y-1.5 text-[14.5px] text-muted">
                  {p.offersInPerson && <li className="inline-flex items-center gap-1.5"><MapPin size={16} aria-hidden="true" />{p.city}</li>}
                  {p.offersOnline && <li className="inline-flex items-center gap-1.5"><Video size={16} aria-hidden="true" />Online</li>}
                  <li className="inline-flex items-center gap-1.5"><Globe size={16} aria-hidden="true" />{p.languages.join(", ")}</li>
                  {p.yearsExperience != null && <li className="inline-flex items-center gap-1.5"><Clock size={16} aria-hidden="true" />{p.yearsExperience} lat praktyki</li>}
                </ul>
                <p className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-[14.5px]">
                  {p.rating.count > 0 ? <a href="#opinie" className="hover:underline"><span className="font-bold">{p.rating.average?.toFixed(1).replace(".", ",")}</span> <span className="text-muted">· {reviewsLabel(p.rating.count)}</span></a> : <span className="chip">Nowy profil</span>}
                </p>
              </div>
            </header>

            {verified ? (
              <details className="mt-5 rounded-lg border border-accent/25 bg-soft/60" data-testid="verification">
                <summary className="flex min-h-12 cursor-pointer list-none items-center gap-2 px-4 font-semibold text-accent-strong"><BadgeCheck size={19} aria-hidden="true" />Sprawdzone uprawnienia: {verified.scope}<ChevronDown size={16} className="ml-auto" aria-hidden="true" /></summary>
                <div className="space-y-1 border-t border-accent/15 px-4 py-3 text-[14.5px]">
                  {p.verifications.map((v) => <p key={v.scope}><span className="font-semibold">{v.scope}</span> — {v.method}{v.checkedAt ? `, sprawdzono ${new Date(v.checkedAt).toLocaleDateString("pl-PL")}` : ""}{v.simulated ? " (weryfikacja symulowana w wersji demonstracyjnej)" : ""}.</p>)}
                  <p className="text-muted">Sprawdzamy wyłącznie wskazany zakres. Pozostałe informacje to deklaracje specjalisty.</p>
                </div>
              </details>
            ) : <p className="mt-5 rounded-lg border border-line bg-surface px-4 py-3 text-[14.5px] text-muted">Informacje w tym profilu to deklaracje specjalisty. Uprawnienia nie zostały jeszcze przez nas sprawdzone.</p>}

            {p.gallery.length > 0 && (
              <ul className="mt-5 grid grid-cols-3 gap-2.5 sm:gap-3" aria-label="Zdjęcia" data-testid="gallery">
                {p.gallery.map((src, i) => (
                  <li key={src}><a href={src} target="_blank" rel="noopener" className="block overflow-hidden rounded-xl border border-line">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={src} alt={`${p.name} — zdjęcie ${i + 1} z ${p.gallery.length}`} width={480} height={640} loading={i ? "lazy" : "eager"} className="aspect-[3/4] w-full object-cover transition-transform duration-300 hover:scale-[1.03]" />
                  </a></li>
                ))}
              </ul>
            )}
            {p.gallery.length > 0 && p.isDemo && <p className="mt-2 text-[12.5px] text-faint">Zdjęcia poglądowe: fikcyjna osoba, obraz wygenerowany na potrzeby wersji demonstracyjnej.</p>}
            <WhyMatch slug={p.slug} />
            {p.headline && <p className="mt-6 text-[19px] leading-relaxed">{p.headline}</p>}

            {p.helps.length > 0 && <Section id="w-czym-pomagam" title="W czym pomagam"><ul className="grid gap-2 sm:grid-cols-2">{p.helps.map((x) => <li key={x} className="flex gap-2"><Check size={18} className="mt-1 shrink-0 text-accent" aria-hidden="true" />{x}</li>)}</ul></Section>}
            {p.notDoing.length > 0 && <Section id="czego-nie-prowadze" title="Czego nie prowadzę"><ul className="space-y-2">{p.notDoing.map((x) => <li key={x} className="flex gap-2 text-muted"><Minus size={18} className="mt-1 shrink-0" aria-hidden="true" />{x}</li>)}</ul></Section>}
            {p.about && <Section id="o-mnie" title="O mnie"><div className="max-w-[68ch] space-y-3 whitespace-pre-line leading-relaxed">{p.about}</div></Section>}
            {experience.length > 0 && <Section id="doswiadczenie" title="Doświadczenie i uprawnienia"><Facts items={experience} /></Section>}
            {collab.length > 0 && <Section id="wspolpraca" title="Z kim współpracuję"><Facts items={collab} /></Section>}

            {p.services.length > 0 && (
              <Section id="uslugi" title="Usługi i ceny">
                <ul className="divide-y divide-line rounded-lg border border-line bg-surface">
                  {p.services.map((s) => (
                    <li key={s.id} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
                      <div className="min-w-0"><p className="font-bold">{s.name}</p>
                        <p className="text-[14px] text-muted">{s.durationMin} min · {s.mode === "both" ? "online lub na miejscu" : s.mode === "online" ? "online" : "na miejscu"}</p>
                        {s.description && <p className="mt-1 text-[15px]">{s.description}</p>}
                        {s.includes && <p className="mt-1 text-[14px] text-muted">W cenie: {s.includes}</p>}
                        {s.priceNote && <p className="mt-1 text-[14px] text-muted">{s.priceNote}</p>}</div>
                      <div className="flex shrink-0 items-center gap-4 sm:flex-col sm:items-end sm:gap-2"><p className="text-[17px] font-bold">{formatPrice(s.priceMinor, s.currency)}</p>
                        {s.bookable && !preview && <Link href={bookHref(s.id)} className="btn btn-secondary">Wybierz termin</Link>}</div>
                    </li>
                  ))}
                </ul>
              </Section>
            )}

            <Section id="opinie" title="Opinie po spotkaniach">
              {p.reviews.length ? (
                <>
                  <p className="text-[14.5px] text-muted">Średnia {p.rating.average?.toFixed(1).replace(".", ",")} z {reviewsLabel(p.rating.count)}. Opinię może wystawić tylko osoba po odbytym spotkaniu.</p>
                  <ul className="mt-4 space-y-3">{p.reviews.map((rv) => (
                    <li key={rv.id} className="rounded-lg border border-line bg-surface p-4">
                      <p className="flex flex-wrap items-center gap-x-3 text-[14px]"><span className="font-bold" aria-label={`Ocena ${rv.rating} na 5`}>{"★".repeat(rv.rating)}<span className="text-line-strong">{"★".repeat(5 - rv.rating)}</span></span><span className="text-muted">{rv.serviceName} · {new Date(rv.visitDate).toLocaleDateString("pl-PL", { month: "long", year: "numeric" })}</span>{rv.visitConfirmed && <span className="font-semibold text-accent">potwierdzona wizyta</span>}</p>
                      <p className="mt-2">{rv.body}</p>
                    </li>))}</ul>
                </>
              ) : <p className="text-muted">Ten profil nie ma jeszcze opinii. Pierwsze pojawią się po odbytych spotkaniach.</p>}
            </Section>

            {p.faq.length > 0 && <Section id="pytania" title="Częste pytania"><div className="divide-y divide-line rounded-lg border border-line bg-surface">{p.faq.map((f) => (
              <details key={f.q} className="group"><summary className="flex min-h-[52px] cursor-pointer list-none items-center justify-between gap-3 px-4 py-2 font-semibold">{f.q}<ChevronDown size={18} className="shrink-0 transition-transform group-open:rotate-180" aria-hidden="true" /></summary><p className="px-4 pb-4 text-muted">{f.a}</p></details>))}</div></Section>}
            {p.cancellationPolicy && <Section id="odwolanie" title="Zmiana i odwołanie terminu"><p className="max-w-[68ch]">{p.cancellationPolicy}</p></Section>}

            <p className="mt-10 text-[13.5px] text-faint">Profil zaktualizowano {new Date(p.updatedAt).toLocaleDateString("pl-PL")}. Informacje pochodzą od specjalisty i nie są poradą. <a className="underline" href={`mailto:pomoc@example.invalid?subject=${encodeURIComponent(`Błąd w profilu ${p.slug}`)}`}>Zgłoś błąd w profilu</a></p>
          </div>

          <aside id="terminy" className="lg:sticky lg:top-6 lg:self-start" aria-label="Rezerwacja">
            <div className="card p-5 shadow-card">
              {main ? (
                <>
                  <p className="text-[13px] font-bold uppercase tracking-wider text-muted">Najbliższe terminy</p>
                  <p className="mt-2 font-bold">{main.name}</p>
                  <p className="text-[15px] text-muted">{main.durationMin} min · <span className="font-bold text-ink">{formatPrice(main.priceMinor, main.currency)}</span></p>
                  {main.priceNote && <p className="mt-1 text-[13.5px] text-muted">{main.priceNote}</p>}
                  {slots.length > 0 ? <ul className="mt-4 grid grid-cols-2 gap-2">{slots.map((s) => <li key={s.id}><Link href={bookHref(main.id, s.id)} data-testid="profile-slot" className="flex min-h-11 items-center justify-center rounded-full border border-accent/40 px-2 text-center text-[14px] font-semibold text-accent-strong hover:bg-soft">{formatSlotRelative(s.start, p.timezone, current.toISOString())}</Link></li>)}</ul>
                    : <p className="mt-4 rounded-md bg-warn-soft p-3 text-[14.5px] font-semibold text-warn">{preview ? "Terminy pojawią się po publikacji profilu." : "Brak wolnych terminów w najbliższych 3 tygodniach."}</p>}
                  {!preview && slots.length > 0 && <Link href={bookHref(main.id)} className="btn btn-primary btn-lg mt-4 w-full" data-testid="profile-book">Wybierz termin</Link>}
                  <p className="mt-3 text-[13px] text-faint">Godziny w strefie {p.timezone}. Rezerwacja bez płatności z góry.</p>
                </>
              ) : <p className="text-muted">Ten specjalista nie udostępnia jeszcze rezerwacji online.</p>}
            </div>
            {p.locations.length > 0 && p.offersInPerson && <div className="mt-4 rounded-lg border border-line bg-surface p-4 text-[14.5px]"><p className="font-bold">Gabinet</p>{p.locations.map((l) => <p key={l.address} className="text-muted">{l.label ? `${l.label}: ` : ""}{l.address}{l.address.includes(l.city) ? "" : `, ${l.city}`}</p>)}</div>}
          </aside>
        </div>
      </main>
      {main && slots.length > 0 && !preview && (
        <div className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-surface/95 px-4 pb-[calc(12px+env(safe-area-inset-bottom))] pt-3 backdrop-blur lg:hidden">
          <div className="flex items-center justify-between gap-3"><p className="min-w-0 text-[14px] leading-tight"><span className="block font-bold">{formatPrice(main.priceMinor, main.currency)} · {main.durationMin} min</span><span className="text-muted">najbliżej: {formatSlotRelative(slots[0].start, p.timezone, current.toISOString())}</span></p>
            <Link href={bookHref(main.id)} className="btn btn-primary shrink-0">Wybierz termin</Link></div>
        </div>
      )}
      <Footer />
    </>
  );
}

function Section({ id, title, children }: { id: string; title: string; children: React.ReactNode }) {
  return <section id={id} aria-labelledby={`${id}-h`} className="mt-10 scroll-mt-6"><h2 id={`${id}-h`} className="mb-4 text-[22px] font-bold">{title}</h2>{children}</section>;
}

function Facts({ items }: { items: PublicEvidence[] }) {
  return (
    <ul className="space-y-3">{items.map((e) => (
      <li key={e.id} id={e.id} className="flex gap-2.5 scroll-mt-6">{e.status === "yes" ? <Check size={18} className="mt-1 shrink-0 text-accent" aria-hidden="true" /> : <Minus size={18} className="mt-1 shrink-0 text-muted" aria-hidden="true" />}
        <span>{e.text} <span className="whitespace-nowrap text-[13px] text-faint">({KIND[e.kind]}{e.sourceDate ? `, ${new Date(e.sourceDate).getFullYear()}` : ""})</span></span></li>))}</ul>
  );
}
