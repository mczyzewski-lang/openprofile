"use client";

import { useState } from "react";
import { PROFESSION_BY_KEY } from "@/domain/search/lexicon";
import { ownerAction } from "./api";
import { hintsFor } from "./hints";
import { ErrorBox, FieldError, StepNav } from "./ui";
import type { StepProps } from "./Wizard";

type Mode = "online" | "in_person" | "both";
const DAYS = [{ n: 1, short: "Pn", long: "poniedziałek" }, { n: 2, short: "Wt", long: "wtorek" }, { n: 3, short: "Śr", long: "środa" }, { n: 4, short: "Cz", long: "czwartek" }, { n: 5, short: "Pt", long: "piątek" }, { n: 6, short: "So", long: "sobota" }, { n: 7, short: "Nd", long: "niedziela" }];
const DURATIONS = [15, 20, 30, 45, 50, 60, 75, 90, 120];
const hhmm = (min: number) => `${String(Math.floor(min / 60)).padStart(2, "0")}:${String(min % 60).padStart(2, "0")}`;
const toMin = (v: string) => { const m = /^(\d{1,2}):(\d{2})$/.exec(v); return m ? Number(m[1]) * 60 + Number(m[2]) : NaN; };

export function StepService({ expert, saveStep, refresh, goTo }: StepProps) {
  const hints = hintsFor(expert.professionKey ? PROFESSION_BY_KEY.get(expert.professionKey)?.category : null);
  const svc = expert.services[0] ?? null;
  const allowed: Mode[] = expert.offersOnline && expert.offersInPerson ? ["both", "online", "in_person"] : expert.offersInPerson ? ["in_person"] : ["online"];
  const [name, setName] = useState(svc?.name ?? "");
  const [description, setDescription] = useState(svc?.description ?? "");
  const [duration, setDuration] = useState(svc?.durationMin ?? 60);
  const [price, setPrice] = useState(svc?.priceMinor != null ? String(svc.priceMinor / 100) : "");
  const [individual, setIndividual] = useState(svc ? svc.priceMinor == null : false);
  const [mode, setMode] = useState<Mode>(svc && allowed.includes(svc.mode) ? svc.mode : allowed[0]);
  const [skip, setSkip] = useState(expert.onboarding?.skipBooking === true || (svc ? !svc.bookable : false));
  const [days, setDays] = useState<number[]>(() => (expert.rules.length ? [...new Set(expert.rules.map((r) => r.weekday))] : [1, 2, 3, 4, 5]));
  const [from, setFrom] = useState(hhmm(expert.rules[0]?.startMin ?? 9 * 60));
  const [to, setTo] = useState(hhmm(expert.rules[0]?.endMin ?? 17 * 60));
  const [errs, setErrs] = useState<Record<string, string>>({});
  const [error, setError] = useState<unknown>(null);
  const [busy, setBusy] = useState(false);
  const durations = DURATIONS.includes(duration) ? DURATIONS : [...DURATIONS, duration].sort((a, b) => a - b);

  async function next() {
    const v: Record<string, string> = {};
    const n = name.trim();
    const p = Number(price.replace(",", "."));
    const needService = !skip || n.length > 0;
    if (needService && n.length < 2) v.name = "Podaj nazwę usługi.";
    if (needService && !individual && (price.trim() === "" || !Number.isFinite(p) || p < 0 || p > 100000)) v.price = "Podaj cenę w złotych albo zaznacz wycenę indywidualną.";
    const a = toMin(from), b = toMin(to);
    if (!skip) {
      if (!days.length) v.days = "Wybierz co najmniej jeden dzień.";
      if (!Number.isFinite(a) || !Number.isFinite(b) || b <= a) v.hours = "Godzina zakończenia musi być późniejsza niż rozpoczęcia.";
      else if (b - a < duration) v.hours = "Przedział godzin jest krótszy niż czas trwania usługi.";
    }
    setErrs(v);
    setError(null);
    const k = Object.keys(v)[0];
    if (k) { document.getElementById(`s-${k}`)?.focus(); return; }
    setBusy(true);
    try {
      if (needService) {
        await ownerAction("service.save", expert.id, {
          serviceId: svc?.id ?? null,
          service: {
            name: n, description: description.trim(), includes: svc?.includes ?? "", priceNote: svc?.priceNote ?? "", durationMin: duration,
            pricePLN: individual ? null : Math.round(p * 100) / 100, mode, bookable: !skip, isConsultation: !skip,
          },
        });
      }
      if (!skip) await ownerAction("rules.set", expert.id, { rules: [...days].sort().map((weekday) => ({ weekday, startMin: a, endMin: b, mode })) });
      await saveStep({}, 4, { skipBooking: skip });
    } catch (e) {
      setError(e);
      setBusy(false);
      void refresh();
    }
  }

  const MODE_LABEL: Record<Mode, string> = { both: "Online lub na miejscu", online: "Online", in_person: "Na miejscu" };

  return (
    <>
      <p className="mt-3 text-[17px] text-muted">Zacznij od jednej usługi — najlepiej pierwszej rozmowy lub konsultacji. Kolejne dodasz w panelu.</p>

      <div className="mt-8 space-y-6">
        <div>
          <label className="label" htmlFor="s-name">Nazwa usługi</label>
          <input id="s-name" data-testid="wizard-service-name" className="field" maxLength={80} value={name} onChange={(e) => setName(e.target.value)} placeholder={`np. ${hints.service}`} aria-invalid={!!errs.name} />
          <FieldError>{errs.name}</FieldError>
        </div>
        <div>
          <label className="label" htmlFor="s-desc">Krótki opis <span className="font-normal text-muted">(opcjonalnie)</span></label>
          <textarea id="s-desc" className="field min-h-[84px] resize-y" rows={2} maxLength={400} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Co klient zyska po tym spotkaniu i jak się do niego przygotować." />
        </div>
        <div className="grid gap-5 sm:grid-cols-2">
          <div>
            <label className="label" htmlFor="s-duration">Czas trwania</label>
            <select id="s-duration" data-testid="wizard-service-duration" className="field" value={duration} onChange={(e) => setDuration(Number(e.target.value))}>
              {durations.map((d) => <option key={d} value={d}>{d} min</option>)}
            </select>
          </div>
          <div>
            <label className="label" htmlFor="s-price">Cena (zł)</label>
            <input id="s-price" data-testid="wizard-service-price" className="field disabled:bg-bg disabled:text-muted" inputMode="decimal" maxLength={9} value={individual ? "" : price} onChange={(e) => setPrice(e.target.value.replace(/[^\d.,]/g, ""))} disabled={individual} placeholder={individual ? "Wycena indywidualna" : "np. 300"} aria-invalid={!!errs.price} />
            <label className="mt-1 flex min-h-11 cursor-pointer items-center gap-2 text-[14.5px]">
              <input type="checkbox" className="h-[18px] w-[18px] accent-accent" checked={individual} onChange={(e) => setIndividual(e.target.checked)} />
              Wycena indywidualna
            </label>
            <FieldError>{errs.price}</FieldError>
          </div>
        </div>
        {allowed.length > 1 && (
          <fieldset>
            <legend className="label">Tryb</legend>
            <div className="flex flex-wrap gap-2.5">
              {allowed.map((m) => (
                <label key={m} className={`flex min-h-12 cursor-pointer items-center gap-2.5 rounded-[14px] border px-4 text-[15px] font-semibold ${mode === m ? "border-accent bg-soft text-accent-strong" : "border-line-strong bg-surface"}`}>
                  <input type="radio" name="s-mode" className="h-[18px] w-[18px] accent-accent" checked={mode === m} onChange={() => setMode(m)} />
                  {MODE_LABEL[m]}
                </label>
              ))}
            </div>
          </fieldset>
        )}

        <section aria-labelledby="hours-h" className="border-t border-line pt-7">
          <h2 id="hours-h" className="text-[20px] font-bold">Pierwsze godziny dostępności</h2>
          <label className="mt-4 flex min-h-12 cursor-pointer items-center gap-3 rounded-[14px] border border-line-strong bg-surface px-4 py-2 text-[15px] font-semibold">
            <input type="checkbox" data-testid="wizard-skip-booking" className="h-[18px] w-[18px] accent-accent" checked={skip} onChange={(e) => setSkip(e.target.checked)} aria-describedby="skip-note" />
            Na razie bez rezerwacji
          </label>
          {skip ? (
            <p id="skip-note" className="mt-3 rounded-[14px] bg-warn-soft px-4 py-3 text-[14.5px] text-warn">Profil będzie widoczny i udostępnialny, ale klienci nie zobaczą wolnych terminów ani przycisku rezerwacji. Możesz to dodać później w panelu.</p>
          ) : (
            <div className="mt-5 space-y-5">
              <span id="skip-note" className="sr-only">Zaznacz, jeśli nie chcesz jeszcze przyjmować rezerwacji.</span>
              <fieldset>
                <legend className="label">Dni tygodnia</legend>
                <div className="flex flex-wrap gap-2">
                  {DAYS.map((d, i) => {
                    const on = days.includes(d.n);
                    return (
                      <button
                        key={d.n} id={i === 0 ? "s-days" : undefined} type="button" aria-pressed={on} aria-label={d.long}
                        onClick={() => setDays((cur) => (on ? cur.filter((x) => x !== d.n) : [...cur, d.n]))}
                        className={`h-12 w-12 rounded-full border text-[15px] font-bold transition-colors ${on ? "border-accent bg-accent text-white" : "border-line-strong bg-surface text-muted hover:border-ink hover:text-ink"}`}
                      >
                        {d.short}
                      </button>
                    );
                  })}
                </div>
                <FieldError>{errs.days}</FieldError>
              </fieldset>
              <div>
                <div className="flex flex-wrap items-end gap-3">
                  <div>
                    <label className="label" htmlFor="s-hours">Od</label>
                    <input id="s-hours" type="time" step={900} className="field !w-[132px]" value={from} onChange={(e) => setFrom(e.target.value)} aria-invalid={!!errs.hours} />
                  </div>
                  <div>
                    <label className="label" htmlFor="s-to">Do</label>
                    <input id="s-to" type="time" step={900} className="field !w-[132px]" value={to} onChange={(e) => setTo(e.target.value)} aria-invalid={!!errs.hours} />
                  </div>
                </div>
                <FieldError>{errs.hours}</FieldError>
                <p className="hint mt-2">Te same godziny w każdym zaznaczonym dniu. Różne godziny, przerwy i urlopy ustawisz w panelu.</p>
              </div>
            </div>
          )}
        </section>

        <ErrorBox error={error} />
      </div>
      <StepNav onBack={() => goTo(2)} next={() => void next()} busy={busy} />
    </>
  );
}
