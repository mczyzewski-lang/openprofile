import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Fragment } from "react";
import { Header } from "@/components/Header";
import { brand, isDemoMode, publicBaseUrl } from "@/config";
import { q } from "@/lib/db";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Lokalna skrzynka podglądowa", robots: { index: false, follow: false } };

type Mail = { id: string; to_email: string; subject: string; body_text: string; kind: string; created_at: Date };

const KIND_LABEL: Record<string, string> = {
  verify_email: "Potwierdzenie adresu",
  booking_client: "Rezerwacja — klient",
  booking_expert: "Rezerwacja — ekspert",
};

/** Klikalne są wyłącznie adresy prowadzące do tej aplikacji; pozostałe zostają zwykłym tekstem. */
function Body({ text }: { text: string }) {
  const base = publicBaseUrl();
  const parts = text.split(/(https?:\/\/[^\s<>"']+)/g);
  return (
    <>
      {parts.map((p, i) => {
        if (i % 2 === 0) return <Fragment key={i}>{p}</Fragment>;
        const m = /^(.*?)([.,;:!?)\]]*)$/.exec(p)!;
        const url = m[1];
        const own = url === base || url.startsWith(`${base}/`);
        return (
          <Fragment key={i}>
            {own ? <a className="link break-all" href={url}>{url}</a> : url}
            {m[2]}
          </Fragment>
        );
      })}
    </>
  );
}

export default async function LocalMailboxPage() {
  if (!isDemoMode()) notFound();
  const mails = await q<Mail>(`SELECT id, to_email, subject, body_text, kind, created_at FROM email_outbox ORDER BY created_at DESC LIMIT 50`);
  const fmt = new Intl.DateTimeFormat(brand.locale, { dateStyle: "medium", timeStyle: "short", timeZone: brand.timezone });
  return (
    <>
      <Header minimal />
      <main id="tresc" className="container-page pb-20 pt-10 md:pt-14">
        <div className="mx-auto max-w-[760px]">
          <p className="eyebrow">Tryb demonstracyjny</p>
          <h1 className="mt-3 text-[30px] font-extrabold md:text-[38px]">Lokalna skrzynka podglądowa</h1>
          <p role="note" className="mt-5 rounded-[14px] bg-warn-soft px-4 py-3.5 text-[15px] font-semibold text-warn">
            Lokalna skrzynka podglądowa. Te wiadomości NIE zostały nigdzie wysłane.
          </p>
          <p className="hint mt-3">Pokazujemy 50 ostatnich wiadomości zapisanych przez aplikację — od najnowszej.</p>

          {mails.length === 0 ? (
            <p className="card mt-8 p-6 text-muted">Skrzynka jest pusta. Wiadomości pojawią się tu po rejestracji konta lub rezerwacji terminu.</p>
          ) : (
            <ul className="mt-8 space-y-4">
              {mails.map((mail) => (
                <li key={mail.id}>
                  <article data-testid="mail-item" data-kind={mail.kind} data-to={mail.to_email} className="card overflow-hidden">
                    <header className="border-b border-line px-5 py-4">
                      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
                        <span className="chip !min-h-7 text-[13px]">{KIND_LABEL[mail.kind] ?? mail.kind}</span>
                        <time dateTime={mail.created_at.toISOString()} className="text-[13px] text-faint">{fmt.format(mail.created_at)}</time>
                      </div>
                      <h2 className="mt-2.5 text-[17px] font-bold leading-snug">{mail.subject}</h2>
                      <p className="mt-0.5 break-all text-sm text-muted">Do: {mail.to_email}</p>
                    </header>
                    <pre className="whitespace-pre-wrap break-words px-5 py-4 font-sans text-[15px] leading-relaxed text-ink">
                      <Body text={mail.body_text} />
                    </pre>
                  </article>
                </li>
              ))}
            </ul>
          )}
        </div>
      </main>
    </>
  );
}
