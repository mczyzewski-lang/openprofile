"use client";

import Link from "next/link";
import { useState } from "react";
import { SignalOn } from "@/components/brand/BigSwitch";
import { Portrait } from "@/components/Portrait";
import { copyText, placeLabel, postJson, priceLabel } from "./api";
import type { StepProps } from "./Wizard";

export function StepSuccess({ expert, baseUrl }: StepProps) {
  const url = `${baseUrl}/${expert.slug}`;
  const name = `${expert.firstName} ${expert.lastName}`.trim();
  const footer = `${name}\n${expert.title}\nUmów rozmowę: ${url}`;
  const [message, setMessage] = useState(`Dzień dobry,\n\nzakres mojej pomocy, ceny i wolne terminy znajdzie Pan/Pani tutaj:\n${url}\n\nProszę wybrać dogodną godzinę — potwierdzenie przyjdzie e-mailem.\n\nPozdrawiam\n${name}`);
  const [copied, setCopied] = useState<string | null>(null);
  const svc = expert.services[0] ?? null;

  async function copy(key: string, text: string) {
    const ok = await copyText(text);
    setCopied(ok ? key : `${key}-error`);
    if (ok && key === "link") void postJson("/api/events", { name: "profile_link_copied", expert: expert.publicId }).catch(() => undefined);
    setTimeout(() => setCopied((c) => (c === key || c === `${key}-error` ? null : c)), 2500);
  }
  const label = (key: string, idle: string) => (copied === key ? "Skopiowano" : copied === `${key}-error` ? "Zaznacz i skopiuj ręcznie" : idle);

  return (
    <>
      <div className="mt-6 flex flex-col items-center gap-5 rounded-[22px] bg-[#ECFDF5] px-5 py-8 text-center" data-testid="wizard-on">
        <SignalOn height={76} />
        <p className="text-[26px] font-extrabold leading-tight tracking-tight md:text-[32px]">You&apos;re ON! <span className="block text-[#047857]">Twój profil jest aktywny.</span></p>
      </div>
      <p className="mt-6 text-[17px] text-muted">Masz własny link. Wyślij go klientom, z którymi już pracujesz — to najprostszy sposób, żeby zaczęli z niego korzystać.</p>
      <p aria-live="polite" className="sr-only">{copied && !copied.endsWith("-error") ? "Skopiowano do schowka." : ""}</p>

      <div className="mt-7 rounded-[22px] bg-soft p-5 md:p-7">
        <p className="text-[13px] font-bold uppercase tracking-[0.08em] text-accent">Twój link</p>
        <p data-testid="wizard-profile-link" className="mt-2 break-all text-[22px] font-extrabold leading-snug tracking-tight text-ink md:text-[28px]">{url}</p>
        <div className="mt-5 flex flex-wrap gap-2.5">
          <button type="button" data-testid="wizard-copy-link" className="btn btn-primary btn-lg" onClick={() => void copy("link", url)}>{label("link", "Kopiuj link")}</button>
          <Link href={`/${expert.slug}`} className="btn btn-secondary btn-lg">Zobacz profil</Link>
        </div>
      </div>

      <div className="mt-8 grid gap-5 md:grid-cols-2">
        <section aria-labelledby="sig-h" className="card flex flex-col p-5">
          <h2 id="sig-h" className="text-[17px] font-bold">Stopka maila</h2>
          <pre className="mt-3 flex-1 whitespace-pre-wrap break-words rounded-[14px] bg-bg px-4 py-3 font-sans text-[14.5px] leading-relaxed ring-1 ring-line">{footer}</pre>
          <button type="button" className="btn btn-secondary mt-4 self-start" onClick={() => void copy("footer", footer)}>{label("footer", "Skopiuj do stopki maila")}</button>
        </section>
        <section aria-labelledby="msg-h" className="card flex flex-col p-5">
          <h2 id="msg-h" className="text-[17px] font-bold"><label htmlFor="msg">Wiadomość do klienta</label></h2>
          <textarea id="msg" className="field mt-3 min-h-[212px] flex-1 resize-y text-[14.5px] leading-relaxed" value={message} onChange={(e) => setMessage(e.target.value)} />
          <button type="button" className="btn btn-secondary mt-4 self-start" onClick={() => void copy("message", message)}>{label("message", "Skopiuj wiadomość")}</button>
        </section>
      </div>

      <section aria-labelledby="res-h" className="mt-10 border-t border-line pt-8">
        <h2 id="res-h" className="text-[20px] font-bold">Tak wygląda Twój profil w wynikach</h2>
        <p className="mt-1.5 max-w-[600px] text-[14.5px] text-muted">Profil pojawia się tam, gdzie potwierdza warunki opisane przez klienta. Nie obiecujemy liczby zapytań — zależy ona od tego, kto i czego szuka.</p>
        <article className="card mt-5 p-5 md:p-6">
          <div className="flex items-start gap-4">
            <Portrait name={name} portrait={expert.portrait} photoUrl={expert.photoUrl} size={64} />
            <div className="min-w-0 flex-1">
              <p className="text-[18px] font-bold leading-tight">{name}</p>
              <p className="mt-0.5 text-[14.5px] text-muted">{expert.title} · {placeLabel(expert.offersOnline, expert.offersInPerson, expert.city)}</p>
            </div>
          </div>
          <p className="mt-4 text-[15.5px]">{expert.headline}</p>
          {svc && (
            <p className="mt-4 border-t border-line pt-4 text-[15px]"><span className="font-semibold">{svc.name}</span> <span className="text-muted">· {svc.durationMin} min · {priceLabel(svc.priceMinor)}</span></p>
          )}
          <Link href={`/${expert.slug}`} className="link mt-3 inline-flex min-h-11 items-center text-[15px]">Zobacz profil</Link>
        </article>
      </section>

      <div className="mt-10 flex flex-wrap items-center gap-3 border-t border-line pt-6">
        <Link href="/panel" className="btn btn-primary btn-lg">Przejdź do panelu</Link>
        <span className="text-[14.5px] text-muted">W panelu dodasz kolejne usługi, godziny i fakty.</span>
      </div>
    </>
  );
}
