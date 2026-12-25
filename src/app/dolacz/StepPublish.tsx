"use client";

import { BigSwitch } from "@/components/brand/BigSwitch";
import { useEffect, useState } from "react";
import { type Checklist, ownerAction } from "./api";
import { Check, ErrorBox, Segmented } from "./ui";
import type { StepProps } from "./Wizard";

function Toggle({ id, testid, checked, onChange, disabled, title, children }: {
  id: string; testid?: string; checked: boolean; onChange: (v: boolean) => void; disabled?: boolean; title: string; children: React.ReactNode;
}) {
  return (
    <div className="flex items-start gap-4 py-5">
      <div className="min-w-0 flex-1">
        <label htmlFor={id} className="block cursor-pointer text-[16px] font-bold">{title}</label>
        <p id={`${id}-d`} className="mt-1 text-[14.5px] text-muted">{children}</p>
      </div>
      <span className="relative mt-0.5 inline-flex h-11 w-[52px] flex-none items-center">
        <input id={id} data-testid={testid} type="checkbox" role="switch" checked={checked} disabled={disabled} onChange={(e) => onChange(e.target.checked)} aria-describedby={`${id}-d`} className="peer absolute inset-0 z-10 h-full w-full cursor-pointer opacity-0 disabled:cursor-not-allowed" />
        <span aria-hidden="true" className="h-[30px] w-[52px] rounded-full bg-line-strong transition-colors peer-checked:bg-accent peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-accent" />
        <span aria-hidden="true" className="pointer-events-none absolute left-[3px] h-6 w-6 rounded-full bg-white shadow transition-transform peer-checked:translate-x-[22px]" />
      </span>
    </div>
  );
}

export function StepPublish({ expert, demo, mailOff = false, baseUrl, refresh, goTo, checklist }: StepProps & { checklist: Checklist }) {
  const [view, setView] = useState<"phone" | "desktop">("phone");
  const [frameKey, setFrameKey] = useState(0);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [status, setStatus] = useState("");
  // Przełączniki reagują od razu; przy błędzie zapisu wracają do stanu z serwera.
  const [vis, setVis] = useState({ mcp: expert.mcpEnabled, index: expert.indexingEnabled });
  const url = `${baseUrl}/${expert.slug}`;
  const verified = expert.verifications.some((v) => v.status === "verified");
  const pendingVerification = !verified && expert.verifications.some((v) => v.status === "pending");
  const needsVerification = expert.requiresVerification && !verified;

  // Po powrocie z innej karty (np. z lokalnej skrzynki) odświeżamy stan potwierdzenia adresu.
  useEffect(() => {
    if (expert.emailVerified) return;
    const onVisible = () => { if (document.visibilityState === "visible") void refresh(); };
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, [expert.emailVerified, refresh]);

  async function run(key: string, fn: () => Promise<unknown>, done?: string) {
    if (busy) return;
    setBusy(key);
    setError(null);
    try {
      await fn();
      await refresh();
      if (done) setStatus(done);
    } catch (e) {
      setError(e);
      await refresh();
    } finally {
      setBusy(null);
    }
  }

  const publish = () => run("publish", async () => {
    await ownerAction("publish", expert.id);
    goTo(5);
  });

  return (
    <>
      <p className="mt-3 max-w-[640px] text-[17px] text-muted">Sprawdź, jak profil wygląda u klienta. Po publikacji nadal możesz wszystko zmieniać w panelu.</p>
      <p aria-live="polite" className="sr-only">{status}</p>

      <div className="mt-8 grid gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,430px)] lg:gap-12">
        <section aria-labelledby="prev-h" className="min-w-0 lg:order-2">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 id="prev-h" className="text-[18px] font-bold">Podgląd</h2>
            <Segmented label="Szerokość podglądu" value={view} onChange={setView} options={[{ value: "phone", label: "Telefon" }, { value: "desktop", label: "Komputer" }]} />
          </div>
          <div className={`mt-4 overflow-hidden border border-line-strong bg-surface ${view === "phone" ? "mx-auto max-w-full rounded-[28px] p-2" : "rounded-[18px]"}`} style={{ width: view === "phone" ? 390 + 18 : "100%" }}>
            <iframe
              key={frameKey} title="Podgląd profilu" src={`/${expert.slug}?podglad=1`} loading="lazy"
              className={`block h-[640px] bg-bg ${view === "phone" ? "rounded-[20px]" : ""}`} style={{ width: view === "phone" ? 390 : "100%", maxWidth: "100%" }}
            />
          </div>
          <p className="mt-2 text-center"><button type="button" className="link min-h-11 text-[14px]" onClick={() => setFrameKey((k) => k + 1)}>Odśwież podgląd</button></p>
        </section>

        <div className="min-w-0 lg:order-1">
          <p className="rounded-[14px] bg-soft px-4 py-3.5 text-[15px] text-accent-strong">
            Po publikacji profil jest publiczny pod adresem <span className="break-all font-bold">{url}</span> — zobaczy go każdy, kto ma link, i może pojawić się w wyszukiwarce Profile-ON.
          </p>

          <section aria-labelledby="vis-h" className="mt-8">
            <h2 id="vis-h" className="text-[18px] font-bold">Dodatkowa widoczność</h2>
            <p className="mt-1 text-[14.5px] text-muted">Dwa osobne, dobrowolne ustawienia. Możesz je zmienić w każdej chwili.</p>
            <div className="mt-2 divide-y divide-line border-y border-line">
              <Toggle id="t-mcp" testid="wizard-toggle-mcp" title="Udostępniaj publiczny profil aplikacjom AI przez MCP" checked={vis.mcp} disabled={busy !== null}
                onChange={(v) => { setVis((s) => ({ ...s, mcp: v })); void run("mcp", () => ownerAction("visibility.set", expert.id, { mcpEnabled: v }).catch((e) => { setVis((s) => ({ ...s, mcp: !v })); throw e; }), v ? "Udostępnianie przez MCP włączone." : "Udostępnianie przez MCP wyłączone."); }}>
                Udostępniamy tylko dane publiczne z profilu. Działa wyłącznie wtedy, gdy klient sam podłączy Profile-ON w swojej aplikacji AI. Nie gwarantuje obecności w odpowiedziach asystentów.
              </Toggle>
              <Toggle id="t-index" title="Pozwól wyszukiwarkom indeksować profil" checked={vis.index} disabled={busy !== null}
                onChange={(v) => { setVis((s) => ({ ...s, index: v })); void run("index", () => ownerAction("visibility.set", expert.id, { indexingEnabled: v }).catch((e) => { setVis((s) => ({ ...s, index: !v })); throw e; }), v ? "Indeksowanie dozwolone." : "Indeksowanie wyłączone."); }}>
                Zezwalasz wyszukiwarkom internetowym na odczytanie strony profilu. O tym, czy i kiedy ją pokażą, decydują one same — niczego tu nie obiecujemy.
              </Toggle>
            </div>
          </section>

          {!expert.emailVerified && (
            <section aria-labelledby="mail-h" className="mt-8 rounded-[18px] border border-line-strong p-5">
              <h2 id="mail-h" className="text-[17px] font-bold">Potwierdź adres e-mail</h2>
              {mailOff ? (
                <p data-testid="wizard-mail-off" className="mt-1.5 rounded-[14px] bg-warn-soft px-4 py-3 text-[14.5px] text-warn">Ta wersja serwisu nie wysyła jeszcze wiadomości e-mail, więc nie da się tu potwierdzić adresu ani opublikować profilu. Szkic jest zapisany — możesz dokończyć wszystkie kroki i obejrzeć podgląd obok.</p>
              ) : (
                <p className="mt-1.5 text-[14.5px] text-muted">Wysłaliśmy link na <span className="break-all font-semibold text-ink">{expert.contactEmail ?? "Twój adres"}</span>. Kliknij go, aby móc opublikować profil. Link jest ważny 48 godzin.</p>
              )}
              <div className="mt-4 flex flex-wrap gap-2.5">
                {demo && <a data-testid="wizard-open-mailbox" className="btn btn-secondary" href="/demo/skrzynka" target="_blank" rel="noopener">Otwórz lokalną skrzynkę<span className="sr-only"> (nowa karta)</span></a>}
                <button type="button" data-testid="wizard-recheck" className="btn btn-secondary" disabled={busy !== null} onClick={() => void run("recheck", async () => undefined, "Sprawdzono stan potwierdzenia.")}>{busy === "recheck" ? "Sprawdzam…" : "Sprawdź ponownie"}</button>
                <button type="button" className="btn btn-quiet" disabled={busy !== null} onClick={() => void run("resend", () => ownerAction("email.resend", expert.id), "Wysłaliśmy nowy link.")}>{busy === "resend" ? "Wysyłanie…" : "Wyślij link ponownie"}</button>
              </div>
              {demo && <p className="hint mt-3">Tryb demo: wiadomości nie są nigdzie wysyłane — znajdziesz je w lokalnej skrzynce.</p>}
              {status === "Wysłaliśmy nowy link." && <p className="mt-3 text-[14.5px] font-semibold text-accent">Nowy link został wysłany.</p>}
            </section>
          )}

          {needsVerification && (
            <section aria-labelledby="ver-h" className="mt-5 rounded-[18px] border border-line-strong p-5">
              <h2 id="ver-h" className="text-[17px] font-bold">Weryfikacja uprawnień</h2>
              <p className="mt-1.5 text-[14.5px] text-muted">W Twoim zawodzie sprawdzamy uprawnienia przed publikacją profilu.</p>
              {demo ? (
                <>
                  <button type="button" data-testid="wizard-simulate-verification" className="btn btn-secondary mt-4 !h-auto min-h-11 !whitespace-normal py-2.5 text-left leading-snug" disabled={busy !== null}
                    onClick={() => void run("simulate", () => ownerAction("verification.simulate", expert.id), "Weryfikacja zasymulowana.")}>
                    {busy === "simulate" ? "Symuluję…" : "Zasymuluj weryfikację (dane testowe)"}
                  </button>
                  <p className="hint mt-3">Dostępne tylko w lokalnym trybie demo. W profilu oznaczymy ją jako symulację.</p>
                </>
              ) : pendingVerification ? (
                <p className="mt-3 rounded-[14px] bg-warn-soft px-4 py-3 text-[14.5px] font-medium text-warn">Zgłoszenie przyjęte. Publikacja nastąpi po sprawdzeniu uprawnień — damy znać e-mailem.</p>
              ) : (
                <>
                  <button type="button" className="btn btn-secondary mt-4" disabled={busy !== null} onClick={() => void run("request", () => ownerAction("verification.request", expert.id, { note: `Uprawnienia zawodowe: ${expert.title}` }), "Zgłoszono do weryfikacji.")}>
                    {busy === "request" ? "Zgłaszanie…" : "Zgłoś do weryfikacji"}
                  </button>
                  <p className="hint mt-3">Publikacja nastąpi po sprawdzeniu. Szkic pozostaje zapisany.</p>
                </>
              )}
            </section>
          )}

          <section aria-labelledby="chk-h" className="mt-8">
            <h2 id="chk-h" className="text-[18px] font-bold">Przed publikacją</h2>
            {checklist.missing.length === 0 ? (
              <p className="mt-3 flex items-start gap-2.5 text-[15px] font-semibold text-accent"><Check className="mt-[3px]" />Profil jest gotowy do publikacji.</p>
            ) : (
              <>
                <p className="mt-2 text-[14.5px] text-muted">Do uzupełnienia:</p>
                <ul className="mt-2 space-y-2">
                  {checklist.missing.map((m) => <li key={m} className="flex items-start gap-2.5 text-[15px] font-medium"><span aria-hidden="true" className="mt-[9px] h-2 w-2 flex-none rounded-full bg-danger" />{m}</li>)}
                </ul>
              </>
            )}
            {checklist.warnings.length > 0 && (
              <ul className="mt-4 space-y-2 rounded-[14px] bg-warn-soft px-4 py-3 text-[14.5px] text-warn">
                {checklist.warnings.map((w) => <li key={w}>{w}</li>)}
              </ul>
            )}
          </section>

          <div className="mt-6"><ErrorBox error={error} /></div>

          <section aria-labelledby="on-h" className="mt-8">
            <h2 id="on-h" className="sr-only">Publikacja</h2>
            <BigSwitch testid="wizard-publish" on={busy === "publish"} busy={busy === "publish"} disabled={busy !== null} onToggle={() => void publish()}
              labelOff="Włącz swoją widoczność" labelOn="Włączam…" hint="Jednym ruchem publikujesz profil. Klienci znajdą Cię w wyszukiwarce, a przy włączonym MCP także przez asystentów AI." />
          </section>

          <div className="mt-8 flex flex-col-reverse gap-3 border-t border-line pt-6 sm:flex-row sm:items-center sm:justify-between">
            <button type="button" data-testid="wizard-back" className="btn btn-secondary" onClick={() => goTo(3)} disabled={busy !== null}>Wstecz</button>
          </div>
        </div>
      </div>
    </>
  );
}
