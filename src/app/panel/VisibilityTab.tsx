"use client";
import { AlertTriangle, CircleAlert, CircleCheck, ExternalLink } from "lucide-react";
import Link from "next/link";
import { DateTime } from "luxon";
import { useState } from "react";
import { PROFILE_STATUS } from "./BookingsTab";
import { ConfirmDialog, FeedbackLine, Section, Toggle, useAction, usePanel } from "./shared";

const VERIF_LABEL: Record<string, string> = { verified: "Zweryfikowano", pending: "Oczekuje na sprawdzenie", rejected: "Odrzucono" };

export function VisibilityTab() {
  const { data, expert, call } = usePanel();
  const pub = useAction();
  const vis = useAction();
  const ver = useAction();
  const mail = useAction();
  const wd = useAction();
  const [askWithdraw, setAskWithdraw] = useState(false);

  const st = PROFILE_STATUS[expert.status] ?? PROFILE_STATUS.draft;
  const published = expert.status === "published";
  const { missing, warnings } = data.checklist;
  const hasVerified = expert.verifications.some((v) => v.status === "verified");
  const hasPending = expert.verifications.some((v) => v.status === "pending");
  const previewHref = published ? `/${expert.slug}` : `/${expert.slug}?podglad=1`;

  async function withdraw() {
    const r = await wd.run(() => call("withdraw"), "Profil został wycofany.");
    if (r.ok) {
      setAskWithdraw(false);
      pub.setFb({ kind: "ok", text: "Profil został wycofany. Możesz go opublikować ponownie w każdej chwili." });
    }
  }

  return (
    <>
      {!expert.emailVerified && (
        <section aria-label="Potwierdzenie adresu e-mail" className="rounded-[18px] bg-warn-soft p-5 text-warn sm:p-6">
          <p className="text-[16px] font-bold">Potwierdź adres e-mail</p>
          <p className="mt-1 max-w-[62ch] text-[15px]">Wysłaliśmy link na {data.user.email}. Bez potwierdzenia nie można opublikować profilu. W wersji demonstracyjnej wiadomości trafiają do lokalnej skrzynki.</p>
          <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2">
            <button type="button" className="btn btn-secondary" disabled={mail.busy} onClick={() => void mail.run(() => call("email.resend", {}, { refresh: false }), "Wysłaliśmy link ponownie.")}>Wyślij link ponownie</button>
            <Link href="/demo/skrzynka" className="inline-flex min-h-11 items-center font-semibold underline underline-offset-4">Otwórz lokalną skrzynkę</Link>
          </div>
          <FeedbackLine fb={mail.fb} className="mt-2" />
        </section>
      )}

      <Section
        id="widocznosc-publikacja" title="Publikacja"
        intro={<>Stan profilu: <span className={`ml-1 inline-flex min-h-7 items-center rounded-full px-3 align-middle text-[13px] font-bold ${st.cls}`}>{st.label}</span></>}
        action={
          <Link href={previewHref} target="_blank" className="btn btn-secondary">
            Podgląd profilu <ExternalLink size={16} aria-hidden /><span className="sr-only">(otwiera się w nowej karcie)</span>
          </Link>
        }
      >
        {missing.length === 0 && warnings.length === 0 && (
          <p className="flex items-start gap-2.5 text-[15.5px]"><CircleCheck size={20} aria-hidden className="mt-0.5 flex-none text-accent" /> Profil ma wszystko, czego potrzeba do publikacji.</p>
        )}
        {missing.length > 0 && (
          <div>
            <h3 className="text-[15.5px] font-bold">Do uzupełnienia przed publikacją</h3>
            <ul className="mt-2 space-y-2">
              {missing.map((m) => (
                <li key={m} className="flex items-start gap-2.5 text-[15px]"><CircleAlert size={19} aria-hidden className="mt-0.5 flex-none text-danger" /> {m}</li>
              ))}
            </ul>
          </div>
        )}
        {warnings.length > 0 && (
          <div className={missing.length ? "mt-5" : ""}>
            <h3 className="text-[15.5px] font-bold">Warto poprawić</h3>
            <ul className="mt-2 space-y-2">
              {warnings.map((w) => (
                <li key={w} className="flex items-start gap-2.5 text-[15px] text-muted"><AlertTriangle size={19} aria-hidden className="mt-0.5 flex-none text-warn" /> {w}</li>
              ))}
            </ul>
          </div>
        )}

        <div className="mt-6 flex flex-wrap items-center gap-2.5 border-t border-line pt-5">
          {!published && (
            <button type="button" data-testid="panel-publish" className="btn btn-primary" disabled={pub.busy} onClick={() => void pub.run(() => call("publish"), "Profil jest opublikowany.")}>
              {pub.busy ? "Publikowanie…" : expert.status === "withdrawn" ? "Opublikuj profil ponownie" : "Opublikuj profil"}
            </button>
          )}
          {published && (
            <button type="button" data-testid="panel-withdraw" className="btn btn-secondary !text-danger" onClick={() => { wd.setFb(null); setAskWithdraw(true); }}>Wycofaj profil</button>
          )}
        </div>
        <FeedbackLine fb={pub.fb} className="mt-3" />
      </Section>

      <Section id="widocznosc-przelaczniki" title="Gdzie widać Twój profil" intro={published ? undefined : "Te ustawienia zaczną działać po opublikowaniu profilu."}>
        <div className="space-y-6">
          <Toggle
            testId="panel-toggle-mcp" checked={expert.mcpEnabled} disabled={vis.busy} label="Udostępniaj publiczny profil aplikacjom AI przez MCP"
            onChange={(v) => void vis.run(() => call("visibility.set", { mcpEnabled: v }), v ? "Włączono udostępnianie przez MCP." : "Wyłączono udostępnianie przez MCP.")}
            description="Dotyczy tylko danych publicznych — tych samych, które widać na Twoim profilu. Działa wyłącznie wtedy, gdy ktoś podłączy Open Profile w swoim kliencie AI. Nie gwarantuje obecności w odpowiedziach asystentów."
          />
          <div className="border-t border-line pt-6">
            <Toggle
              testId="panel-toggle-indexing" checked={expert.indexingEnabled} disabled={vis.busy} label="Pozwól wyszukiwarkom indeksować profil"
              onChange={(v) => void vis.run(() => call("visibility.set", { indexingEnabled: v }), v ? "Zezwolono na indeksowanie." : "Wyłączono zgodę na indeksowanie.")}
              description="Zdejmujemy z profilu znacznik „noindex”. O tym, czy i kiedy profil pojawi się w wynikach, decydują same wyszukiwarki — niczego tu nie obiecujemy."
            />
          </div>
        </div>
        <FeedbackLine fb={vis.fb} className="mt-4" />
      </Section>

      <Section
        id="widocznosc-weryfikacja" title="Weryfikacja uprawnień"
        intro={expert.requiresVerification ? "Twój zawód wymaga potwierdzenia uprawnień przed publikacją profilu." : "W Twojej kategorii weryfikacja nie jest wymagana do publikacji."}
      >
        {expert.verifications.length === 0 ? (
          <p className="text-[15.5px] text-muted">Nie ma jeszcze żadnych wpisów weryfikacji.</p>
        ) : (
          <ul className="divide-y divide-line">
            {expert.verifications.map((v, i) => (
              <li key={`${v.scope}-${i}`} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5 py-3 first:pt-0 last:pb-0">
                <div className="min-w-0">
                  <p className="text-[15.5px] font-semibold">{v.scope}</p>
                  <p className="text-[14px] text-muted">
                    {v.checkedAt ? `Sprawdzono ${DateTime.fromISO(v.checkedAt, { zone: expert.timezone }).setLocale("pl").toFormat("d MMMM yyyy")}` : "Jeszcze nie sprawdzono"}
                    {v.simulated ? " · symulacja (dane testowe)" : ""}
                  </p>
                </div>
                <span className={`inline-flex min-h-7 items-center rounded-full px-3 text-[13px] font-bold ${v.status === "verified" ? "bg-soft text-accent-strong" : v.status === "rejected" ? "bg-danger-soft text-danger" : "bg-warn-soft text-warn"}`}>
                  {VERIF_LABEL[v.status] ?? v.status}
                </span>
              </li>
            ))}
          </ul>
        )}
        {expert.requiresVerification && !hasVerified && (
          <div className="mt-5 flex flex-wrap gap-2.5 border-t border-line pt-5">
            <button type="button" className="btn btn-primary" disabled={ver.busy || hasPending} onClick={() => void ver.run(() => call("verification.request", { note: "" }), "Zgłoszenie zostało zapisane. Sprawdzimy uprawnienia ręcznie.")}>
              {hasPending ? "Zgłoszono do weryfikacji" : "Zgłoś do weryfikacji"}
            </button>
            <button type="button" className="btn btn-secondary" disabled={ver.busy} onClick={() => void ver.run(() => call("verification.simulate"), "Zapisano symulowaną weryfikację (dane testowe).")}>
              Zasymuluj weryfikację (tylko demo)
            </button>
          </div>
        )}
        <FeedbackLine fb={ver.fb} className="mt-3" />
      </Section>

      <ConfirmDialog
        open={askWithdraw} title="Wycofać profil?" confirmLabel="Wycofaj profil" danger busy={wd.busy}
        error={wd.fb?.kind === "err" ? wd.fb.text : null} onConfirm={() => void withdraw()} onClose={() => setAskWithdraw(false)}
      >
        <p>Profil natychmiast zniknie z wyszukiwarki, z MCP i spod publicznego adresu. Nie będzie można rezerwować nowych terminów. Twoje dane i umówione wizyty zostają — profil możesz opublikować ponownie.</p>
      </ConfirmDialog>
    </>
  );
}
