import type { Metadata } from "next";
import Link from "next/link";
import { Footer } from "@/components/Footer";
import { Header } from "@/components/Header";
import { Portrait } from "@/components/Portrait";
import { Findable } from "@/components/brand/Findable";
import { absoluteUrl, brand, isDemoMode } from "@/config";
import { getPublicProfile, type PublicProfile } from "@/domain/profiles/public";
import { searchExperts } from "@/domain/search/service";
import type { SearchResult } from "@/domain/search/types";
import { q1 } from "@/lib/db";
import { formatPrice, modeLabel } from "@/lib/format";
import { ProfilePreview } from "./ProfilePreview";

export const dynamic = "force-dynamic";

const H1 = "Jeden link do Twojej oferty i wolnych terminów.";
const LEAD = "Pokaż, w czym pomagasz. Przyjmuj zapisy od swoich klientów i daj się znaleźć kolejnym.";
const EXAMPLE_QUERY = "Spór ze wspólnikiem spółki z o.o., potrzebuję reprezentacji w sądzie";

export const metadata: Metadata = {
  title: "Dla profesjonalistów — bezpłatny profil z rezerwacją terminów",
  description: LEAD,
  alternates: { canonical: "/dla-profesjonalistow" },
  openGraph: { title: H1, description: LEAD, url: "/dla-profesjonalistow" },
};

const UTM_KEYS = ["utm_source", "utm_medium", "utm_campaign", "utm_content"] as const;
const SERVICE_MODE = { online: "online", in_person: "na miejscu", both: "online lub na miejscu" } as const;

async function loadExample(): Promise<PublicProfile | null> {
  try {
    const anna = await getPublicProfile("anna-malinowska");
    if (anna) return anna;
    const first = await q1<{ slug: string }>(`SELECT slug FROM experts WHERE status = 'published' ORDER BY published_at NULLS LAST, slug LIMIT 1`);
    return first ? await getPublicProfile(first.slug) : null;
  } catch {
    return null; // bez bazy strona nadal działa — po prostu bez podglądu
  }
}

async function loadSearchExample(): Promise<SearchResult | null> {
  try {
    const out = await searchExperts({ query: EXAMPLE_QUERY, limit: 1, internal: true });
    return out.results[0] ?? null;
  } catch {
    return null;
  }
}

const FREE_FOREVER: { what: string; gain: string }[] = [
  { what: "Profil pod własnym adresem", gain: "Jeden link do stopki maila, wizytówki i mediów społecznościowych — z opisem, zdjęciem, zakresem pomocy i cennikiem." },
  { what: "Kalendarz i rezerwacje online bez limitu", gain: "Klienci sami wybierają wolny termin o każdej porze. Mniej telefonów i ustalania godzin w wiadomościach." },
  { what: "Potwierdzenia, zmiana i odwołanie terminu", gain: "Klient dostaje potwierdzenie z wpisem do kalendarza i sam przesuwa lub odwołuje wizytę — Ty widzisz to w panelu." },
  { what: "Udział w wyszukiwarce Profile-ON", gain: "Pojawiasz się tam, gdzie Twój profil odpowiada na sytuację opisaną przez klienta. Kolejności nie da się kupić." },
  { what: "Widoczność dla asystentów AI", gain: "Jednym przełącznikiem udostępniasz publiczny profil aplikacjom AI, które mają podłączony Profile-ON." },
  { what: "Opinie po odbytych wizytach", gain: "Oceny pochodzą wyłącznie od osób, które faktycznie były na spotkaniu — budują zaufanie kolejnych klientów." },
  { what: "Sprawdzenie uprawnień zawodowych", gain: "W zawodach regulowanych potwierdzamy wpis na listę i pokazujemy to w profilu." },
  { what: "Panel z rezerwacjami i ustawieniami widoczności", gain: "W jednym miejscu: terminy, usługi, godziny pracy oraz to, kto może zobaczyć Twój profil." },
  { what: "Wycofanie profilu w każdej chwili", gain: "Jedno kliknięcie i profil znika z wyszukiwania, z publicznego adresu i z danych dla aplikacji AI." },
];
const NEVER_PAID = [
  "Prowizja od rezerwacji ani od wizyty",
  "Opłata za kontakt z klientem („za lead”)",
  "Opłata za wyższe miejsce w wynikach — nie sprzedajemy pozycji",
  "Opłata za założenie, prowadzenie i usunięcie profilu",
];

const FAQ: { q: string; a: string }[] = [
  { q: "Ile to kosztuje?", a: "Plan Free jest bezpłatny na zawsze: profil, kalendarz, rezerwacje bez limitu, opinie, udział w wyszukiwaniu i widoczność dla asystentów AI. Nie pobieramy prowizji od rezerwacji ani opłat za klienta. Plan Pro jest w przygotowaniu — będzie dodatkiem; niczego z planu Free do niego nie przeniesiemy." },
  { q: "Czy muszę prowadzić kalendarz?", a: "Nie. Możesz opublikować profil bez rezerwacji — będzie widoczny i udostępnialny, ale klienci nie zobaczą wolnych terminów ani przycisku rezerwacji. Godziny dostępności dodasz w panelu, kiedy zechcesz." },
  { q: "Jak wygląda weryfikacja?", a: "W zawodach regulowanych (m.in. prawnicy, doradcy podatkowi, fizjoterapeuci) sprawdzamy uprawnienia przed publikacją profilu. Fakty, które sam wpisujesz, pokazujemy jako Twoją deklarację — nigdy jako coś, co potwierdziliśmy." },
  { q: "Czy mogę wycofać profil?", a: "Tak, w każdej chwili, w panelu. Wycofany profil od razu znika z wyszukiwania, z publicznego adresu i z danych udostępnianych aplikacjom AI." },
  { q: "Co widzą asystenci AI?", a: "Tylko to, co jest publiczne w Twoim profilu — i tylko wtedy, gdy włączysz udostępnianie przez MCP. Dane kontaktowe, szkice i niezatwierdzone fakty nie są udostępniane. Nie mamy wpływu na to, czy i jak dany asystent wykorzysta te informacje." },
  { q: "Czy dostanę klientów?", a: "Tego nie obiecujemy. Dajemy Ci link, który możesz wysyłać własnym klientom, oraz obecność w wyszukiwaniu tam, gdzie profil odpowiada na opisaną sytuację. Liczba zapytań zależy od tego, kto i czego szuka." },
];

export default async function ForProfessionalsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const utm = new URLSearchParams();
  for (const k of UTM_KEYS) {
    const v = Array.isArray(sp[k]) ? sp[k]?.[0] : sp[k];
    if (typeof v === "string" && v) utm.set(k, v.slice(0, 80));
  }
  const joinHref = utm.size ? `/dolacz?${utm.toString()}` : "/dolacz";

  const [example, hit] = await Promise.all([loadExample(), loadSearchExample()]);
  const exampleUrl = example ? absoluteUrl(`/${example.slug}`) : absoluteUrl("/imie-nazwisko");
  const exampleAddress = exampleUrl.replace(/^https?:\/\//, "");
  const sigName = example?.name ?? "Imię Nazwisko";
  const sigTitle = example?.title ?? "tytuł zawodowy";
  const demo = isDemoMode();

  return (
    <>
      <Header />
      <main id="tresc">
        {/* ── Hero */}
        <section className="container-page pb-6 pt-10 md:pt-16">
          <div className={`grid grid-cols-1 items-center gap-10 ${example ? "lg:grid-cols-[1.08fr_0.92fr] lg:gap-16" : ""}`}>
            <div className={example ? "min-w-0" : "mx-auto max-w-[760px]"}>
              <p className="eyebrow">Dla profesjonalistów</p>
              <h1 className="mt-3 text-[34px] font-extrabold md:text-[54px]">{H1}</h1>
              <p className="mt-5 max-w-[560px] text-[17px] text-muted md:text-[19px]">{LEAD}</p>
              <div className="mt-7 flex flex-wrap items-center gap-x-5 gap-y-3">
                <Link href={joinHref} className="btn btn-primary btn-lg">Stwórz bezpłatny profil</Link>
                <span className="text-[14.5px] text-muted">Bezpłatnie. Bez prowizji od rezerwacji.</span>
              </div>
              <ul className="mt-9 grid max-w-[560px] gap-x-8 gap-y-3 border-t border-line pt-6 text-[15px] sm:grid-cols-2">
                {["Własny adres profilu", "Usługi z cenami i czasem trwania", "Rezerwacja wolnych terminów", "Fakty, które zatwierdzasz samodzielnie"].map((t) => (
                  <li key={t} className="flex items-start gap-2.5">
                    <svg aria-hidden="true" viewBox="0 0 20 20" className="mt-[3px] h-[18px] w-[18px] flex-none text-accent"><path d="M4.5 10.5l3.5 3.5 7.5-8" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" /></svg>
                    {t}
                  </li>
                ))}
              </ul>
            </div>
            {example && (
              <div className="min-w-0 lg:justify-self-end">
                <ProfilePreview
                  portrait={<Portrait name={example.name} portrait={example.portrait} photoUrl={example.photoUrl} size={68} />}
                  name={example.name}
                  title={example.title}
                  place={modeLabel(example.offersOnline, example.offersInPerson, example.city)}
                  headline={example.headline}
                  slug={example.slug}
                  address={exampleAddress}
                  services={example.services.slice(0, 4).map((s) => ({
                    id: s.id, name: s.name, description: s.description, duration: `${s.durationMin} min`, price: formatPrice(s.priceMinor, s.currency), mode: SERVICE_MODE[s.mode],
                  }))}
                />
                {(example.isDemo || demo) && <p className="mt-1 text-center text-[13px] text-faint">Profil demonstracyjny — osoba fikcyjna.</p>}
              </div>
            )}
          </div>
        </section>

        {/* ── (a) Udostępnianie linku */}
        <section aria-labelledby="ai-h" className="container-page pt-16 md:pt-24">
          <h2 id="ai-h" className="sr-only">Widoczność w asystentach AI</h2>
          <Findable variant={brand.logoVariant} />
        </section>

        <section aria-labelledby="link-h" className="container-page pt-16 md:pt-28">
          <div className="grid grid-cols-1 gap-8 lg:grid-cols-[0.8fr_1.2fr] lg:gap-16">
            <div>
              <p className="text-sm font-bold text-accent">01</p>
              <h2 id="link-h" className="mt-1 text-[26px] font-bold md:text-[34px]">Wyślij link swoim klientom</h2>
              <p className="mt-4 text-muted">Profil ma jeden stały adres. Wklej go do stopki maila, wizytówki albo wiadomości — klient widzi, czym się zajmujesz, ile to kosztuje i kiedy masz wolny termin. Bez umawiania się przez pięć kolejnych maili.</p>
              <p className="mt-5 break-all rounded-[14px] bg-soft px-4 py-3 text-[15px] font-semibold text-accent-strong">{exampleAddress}</p>
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <figure className="card p-5">
                <figcaption className="text-[12px] font-bold uppercase tracking-[0.08em] text-faint">Stopka maila</figcaption>
                <div className="mt-4 border-t border-line pt-4 text-[14.5px] leading-relaxed">
                  <p className="text-muted">Z poważaniem</p>
                  <p className="mt-2 font-bold">{sigName}</p>
                  <p className="text-muted">{sigTitle}</p>
                  <p className="mt-2">Umów rozmowę:</p>
                  <p className="break-all font-semibold text-accent">{exampleAddress}</p>
                </div>
              </figure>
              <figure className="card p-5">
                <figcaption className="text-[12px] font-bold uppercase tracking-[0.08em] text-faint">Wiadomość do klienta</figcaption>
                <div className="mt-4 rounded-[18px] rounded-bl-[6px] bg-soft px-4 py-3.5 text-[14.5px] leading-relaxed">
                  <p>Dzień dobry, wolne terminy i zakres konsultacji znajdzie Pan/Pani tutaj:</p>
                  <p className="mt-1.5 break-all font-semibold text-accent-strong">{exampleAddress}</p>
                  <p className="mt-1.5">Proszę wybrać dogodną godzinę — potwierdzenie przyjdzie mailem.</p>
                </div>
              </figure>
            </div>
          </div>
        </section>

        {/* ── (b) Wyszukiwanie po opisie sytuacji */}
        <section aria-labelledby="find-h" className="container-page pt-16 md:pt-28">
          <div className="grid grid-cols-1 gap-8 lg:grid-cols-[0.8fr_1.2fr] lg:gap-16">
            <div>
              <p className="text-sm font-bold text-accent">02</p>
              <h2 id="find-h" className="mt-1 text-[26px] font-bold md:text-[34px]">Daj się znaleźć po tym, w czym pomagasz</h2>
              <p className="mt-4 text-muted">Klienci nie wpisują nazw zawodów — opisują swoją sytuację. Wyszukiwarka zamienia opis na warunki i pokazuje profile, które je potwierdzają, razem z powodem dopasowania. Dlatego w profilu liczą się konkretne fakty, a nie ogólne hasła.</p>
            </div>
            {hit ? (
              <div className="card overflow-hidden">
                <div className="border-b border-line bg-bg px-5 py-4">
                  <p className="text-[12px] font-bold uppercase tracking-[0.08em] text-faint">Klient pisze</p>
                  <p className="mt-1.5 text-[16px] font-medium">„{EXAMPLE_QUERY}”</p>
                </div>
                <div className="px-5 py-5">
                  <p className="text-[12px] font-bold uppercase tracking-[0.08em] text-faint">Pierwszy wynik — przykład z katalogu</p>
                  <div className="mt-3 flex items-center gap-3.5">
                    <Portrait name={hit.name} portrait={hit.portrait} photoUrl={hit.photoUrl} size={56} />
                    <div className="min-w-0">
                      <p className="font-bold">{hit.name}</p>
                      <p className="text-sm text-muted">{hit.title}</p>
                    </div>
                  </div>
                  {hit.service && (
                    <p className="mt-4 text-[15px]"><span className="font-semibold">{hit.service.name}</span> <span className="text-muted">· {hit.service.durationMin} min · {formatPrice(hit.service.priceMinor, hit.service.currency)}</span></p>
                  )}
                  {hit.reasons.length > 0 && (
                    <ul className="mt-4 space-y-2 border-t border-line pt-4 text-[14.5px]">
                      {hit.reasons.slice(0, 2).map((r) => (
                        <li key={r.text} className="flex items-start gap-2.5">
                          <svg aria-hidden="true" viewBox="0 0 20 20" className="mt-[3px] h-[17px] w-[17px] flex-none text-accent"><path d="M4.5 10.5l3.5 3.5 7.5-8" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" /></svg>
                          <span>{r.text}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                  <Link href={`/${hit.slug}`} className="link mt-4 inline-flex min-h-11 items-center text-[14.5px]">Zobacz ten profil</Link>
                </div>
              </div>
            ) : <div aria-hidden="true" />}
          </div>
        </section>

        {/* ── (c) Zasady widoczności */}
        <section aria-labelledby="rules-h" className="container-page pt-16 md:pt-28">
          <div className="grid grid-cols-1 gap-8 lg:grid-cols-[0.8fr_1.2fr] lg:gap-16">
            <div>
              <p className="text-sm font-bold text-accent">03</p>
              <h2 id="rules-h" className="mt-1 text-[26px] font-bold md:text-[34px]">Zasady widoczności</h2>
              <p className="mt-4 text-muted">Jedne reguły dla wszystkich profili, opisane wprost.</p>
              <Link href="/zasady-rankingu" className="link mt-3 inline-flex min-h-11 items-center">Przeczytaj zasady rankingu</Link>
            </div>
            <dl className="divide-y divide-line border-y border-line">
              {[
                { t: "Od czego zależy kolejność", d: "Od dopasowania do opisanej sprawy, doświadczenia, preferencji klienta, dostępności terminów i opinii." },
                { t: "Płatny plan nie zmienia kolejności", d: "Pozycji w wynikach nie można kupić — ani teraz, ani po uruchomieniu planu Pro." },
                { t: "Gdzie pojawia się profil", d: "Tam, gdzie potwierdza warunki klienta. Jeśli profil czegoś nie potwierdza, mówimy o tym klientowi wprost." },
                { t: "MCP i wyszukiwarki to osobne ustawienia", d: "Udostępnianie profilu aplikacjom AI przez MCP oraz indeksowanie przez wyszukiwarki internetowe włączasz dobrowolnie i niezależnie od siebie." },
              ].map((x) => (
                <div key={x.t} className="grid gap-1 py-5 sm:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] sm:gap-8">
                  <dt className="text-[16.5px] font-bold">{x.t}</dt>
                  <dd className="text-muted">{x.d}</dd>
                </div>
              ))}
            </dl>
          </div>
        </section>

        {/* ── Bezpłatne na zawsze */}
        <section aria-labelledby="free-h" className="container-page pt-16 md:pt-28">
          <div className="max-w-[720px]">
            <p className="eyebrow">0 zł, bez gwiazdek</p>
            <h2 id="free-h" className="mt-2 text-[26px] font-bold md:text-[34px]">Co w Profile-ON jest bezpłatne — na zawsze</h2>
            <p className="mt-3 text-[17px] text-muted">Dodajesz profil i od razu korzystasz ze wszystkiego poniżej. Bez okresu próbnego, bez karty, bez limitu rezerwacji.</p>
          </div>
          <div className="card mt-7 overflow-hidden" data-testid="free-forever">
            <table className="w-full border-collapse text-left">
              <caption className="sr-only">Funkcje bezpłatne na zawsze i co dzięki nim zyskujesz</caption>
              <thead className="hidden bg-soft text-[13px] font-bold uppercase tracking-[0.06em] text-accent-strong md:table-header-group">
                <tr><th scope="col" className="px-6 py-3.5">Co dostajesz</th><th scope="col" className="px-6 py-3.5">Co zyskujesz</th><th scope="col" className="px-6 py-3.5 text-right">Cena</th></tr>
              </thead>
              <tbody className="divide-y divide-line">
                {FREE_FOREVER.map((r) => (
                  <tr key={r.what} className="block px-5 py-4 md:table-row md:p-0">
                    <th scope="row" className="block text-[16.5px] font-bold md:table-cell md:w-[34%] md:px-6 md:py-4 md:align-top">{r.what}</th>
                    <td className="mt-1 block text-[15px] text-muted md:mt-0 md:table-cell md:px-6 md:py-4 md:align-top">{r.gain}</td>
                    <td className="mt-2 block md:mt-0 md:table-cell md:w-[150px] md:px-6 md:py-4 md:text-right md:align-top">
                      <span className="inline-flex min-h-8 items-center gap-1.5 whitespace-nowrap rounded-full bg-[#ECFDF5] px-3 text-[14px] font-bold text-[#047857]">
                        <svg aria-hidden="true" viewBox="0 0 20 20" className="h-4 w-4"><path d="M4.5 10.5l3.5 3.5 7.5-8" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" /></svg>
                        0 zł zawsze
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="mt-6 rounded-[18px] bg-[#14211C] p-6 text-white md:p-8">
            <h3 className="text-[20px] font-bold md:text-[22px]">Za to nie zapłacisz nigdy</h3>
            <ul className="mt-4 grid gap-x-8 gap-y-3 text-[15.5px] md:grid-cols-2">
              {NEVER_PAID.map((t) => (
                <li key={t} className="flex items-start gap-2.5">
                  <svg aria-hidden="true" viewBox="0 0 20 20" className="mt-[3px] h-[18px] w-[18px] flex-none text-[#34D399]"><path d="M5 5l10 10M15 5L5 15" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" /></svg>
                  <span className="text-white/90">{t}</span>
                </li>
              ))}
            </ul>
            <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-3">
              <Link href={joinHref} className="inline-flex h-12 items-center rounded-full bg-[#10B981] px-6 text-[16px] font-bold text-[#06281E] hover:bg-[#34D399]">Włącz bezpłatny profil</Link>
              <p className="text-[13.5px] text-white/60">Liczby klientów nie obiecujemy — obiecujemy, że za powyższe nie wystawimy rachunku.</p>
            </div>
          </div>
        </section>

        {/* ── (d) Free i Pro */}
        <section aria-labelledby="plans-h" className="container-page pt-16 md:pt-28">
          <h2 id="plans-h" className="text-[26px] font-bold md:text-[34px]">Free i Pro</h2>
          <div className="mt-7 grid gap-4 md:grid-cols-2">
            <div className="card p-6 md:p-8">
              <div className="flex items-baseline justify-between gap-3">
                <h3 className="text-[22px] font-bold">Free</h3>
                <span className="chip">0 zł</span>
              </div>
              <p className="mt-2 text-muted">Wszystko, czego potrzeba, żeby pokazać ofertę i przyjmować zapisy.</p>
              <ul className="mt-5 space-y-2.5 text-[15.5px]">
                {["Wszystko z tabeli powyżej — na zawsze", "Bez prowizji i opłat za klienta", "Bez karty i okresu próbnego"].map((t) => (
                  <li key={t} className="flex items-start gap-2.5">
                    <svg aria-hidden="true" viewBox="0 0 20 20" className="mt-[3px] h-[18px] w-[18px] flex-none text-accent"><path d="M4.5 10.5l3.5 3.5 7.5-8" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" /></svg>
                    {t}
                  </li>
                ))}
              </ul>
              <Link href={joinHref} className="btn btn-primary mt-7">Stwórz bezpłatny profil</Link>
            </div>
            <div className="rounded-[18px] border border-dashed border-line-strong p-6 md:p-8">
              <div className="flex items-baseline justify-between gap-3">
                <h3 className="text-[22px] font-bold">Pro</h3>
                <span className="inline-flex min-h-8 items-center rounded-full bg-warn-soft px-3 text-sm font-semibold text-warn">w przygotowaniu</span>
              </div>
              <p className="mt-2 text-muted">Dodatkowe narzędzia do pracy z klientami. Zakres dopracowujemy razem z osobami, które korzystają z Free — swoje potrzeby możesz zgłosić w panelu.</p>
              <p className="mt-5 border-t border-line pt-5 text-[15px] text-muted">Pro nie będzie wpływał na kolejność wyników ani na widoczność profilu.</p>
            </div>
          </div>
        </section>

        {/* ── (e) FAQ */}
        <section aria-labelledby="faq-h" className="container-page pt-16 md:pt-28">
          <div className="grid gap-6 md:grid-cols-[1fr_2fr] md:gap-16">
            <h2 id="faq-h" className="text-[26px] font-bold md:text-[34px]">Pytania i odpowiedzi</h2>
            <div className="divide-y divide-line border-y border-line">
              {FAQ.map((f) => (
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

        {/* ── CTA */}
        <section aria-labelledby="cta-h" className="container-page pt-16 md:pt-28">
          <div className="rounded-xl bg-soft px-6 py-10 md:px-14 md:py-14">
            <h2 id="cta-h" className="max-w-[680px] text-[26px] font-bold md:text-[34px]">Profil przygotujesz w kilkanaście minut. Szkic zapisuje się po każdym kroku.</h2>
            <div className="mt-6 flex flex-wrap gap-3">
              <Link href={joinHref} className="btn btn-primary btn-lg">Stwórz bezpłatny profil</Link>
              <Link href="/logowanie" className="btn btn-quiet btn-lg">Mam już konto</Link>
            </div>
          </div>
        </section>
      </main>
      <Footer />
    </>
  );
}
