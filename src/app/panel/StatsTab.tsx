"use client";
import { pluralPl } from "@/lib/format";
import { SOURCE_LABEL } from "./BookingsTab";
import { Section, usePanel } from "./shared";

const SOURCES = ["catalog", "direct_link", "mcp", "unknown"] as const;

export function StatsTab() {
  const { data } = usePanel();
  const s = data.stats;
  const tiles = [
    { label: "Wyświetlenia profilu", value: s.views30, note: "ostatnie 30 dni" },
    { label: "Wybrane terminy", value: s.slotSelected30, note: "ostatnie 30 dni" },
    { label: "Skopiowania linku", value: s.linkCopied30, note: "ostatnie 30 dni" },
    { label: "Nadchodzące wizyty", value: s.upcoming, note: "potwierdzone" },
  ];
  const counts = SOURCES.map((k) => ({ key: k, n: s.bookingsBySource[k] ?? 0 }));
  const total = counts.reduce((a, c) => a + c.n, 0);
  const max = Math.max(1, ...counts.map((c) => c.n));

  return (
    <>
      <Section id="statystyki-liczby" title="Statystyki" intro="Proste liczby, bez szacunków. Jeśli czegoś jeszcze nie było, pokazujemy zero.">
        <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {tiles.map((t) => (
            <div key={t.label} className="rounded-[18px] bg-bg p-4 sm:p-5">
              <dt className="text-[14px] font-semibold text-muted">{t.label}</dt>
              <dd className="mt-1.5">
                <span className="block text-[30px] font-extrabold leading-none tabular-nums">{t.value}</span>
                <span className="mt-1.5 block text-[13px] text-faint">{t.note}</span>
              </dd>
            </div>
          ))}
        </dl>
      </Section>

      <Section
        id="statystyki-zrodla" title="Skąd przychodzą rezerwacje"
        intro={total ? `Łącznie ${total} ${pluralPl(total, "rezerwacja", "rezerwacje", "rezerwacji")} (bez odwołanych), od początku istnienia profilu.` : "Nie masz jeszcze żadnej rezerwacji."}
      >
        <ul data-testid="panel-stats-sources" className="space-y-4">
          {counts.map((c) => (
            <li key={c.key} data-source={c.key} data-count={c.n}>
              <div className="flex items-baseline justify-between gap-4">
                <span className="text-[15.5px] font-semibold">{SOURCE_LABEL[c.key]}</span>
                <span className="text-[15.5px] font-bold tabular-nums">{c.n}</span>
              </div>
              <div aria-hidden className="mt-1.5 h-2.5 overflow-hidden rounded-full bg-bg ring-1 ring-inset ring-line">
                <div className="h-full rounded-full bg-accent" style={{ width: `${(c.n / max) * 100}%` }} />
              </div>
            </li>
          ))}
        </ul>
        <p className="mt-6 border-t border-line pt-4 text-[14.5px] text-muted">
          „Twój link” to wejścia bezpośrednio na adres profilu. Nie pokazujemy treści, które klienci wpisują w wyszukiwarce — nie są zapisywane.
        </p>
      </Section>
    </>
  );
}
