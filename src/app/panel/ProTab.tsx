"use client";
import { useId, useState } from "react";
import { Check, FeedbackLine, useAction, usePanel } from "./shared";

const FEATURES = [
  { value: "wideo", label: "Rozmowy wideo" },
  { value: "transkrypcja", label: "Transkrypcja za zgodą uczestników" },
  { value: "podsumowania", label: "Podsumowania spotkań" },
  { value: "crm", label: "Prosty CRM" },
  { value: "przypomnienia", label: "Przypomnienia" },
  { value: "follow-up", label: "Follow-up po spotkaniu" },
  { value: "automatyzacje", label: "Automatyzacje" },
  { value: "analityka", label: "Analityka" },
];

export function ProTab() {
  const { call } = usePanel();
  const [picked, setPicked] = useState<string[]>([]);
  const [note, setNote] = useState("");
  const act = useAction();
  const id = useId();

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    await act.run(() => call("pro.interest", { features: picked, note }, { refresh: false }), "Zapisaliśmy Twoje zgłoszenie. Damy znać e-mailem, gdy plan Pro będzie dostępny.");
  }

  return (
    <section aria-labelledby={`${id}-t`} className="card p-5 sm:p-7">
      <span className="inline-flex min-h-7 items-center rounded-full bg-warn-soft px-3 text-[13px] font-bold text-warn">W przygotowaniu</span>
      <h2 id={`${id}-t`} className="mt-3 text-[22px] font-bold">Plan Pro</h2>
      <p className="mt-2 max-w-[64ch] text-[15.5px] text-muted">
        Planu Pro jeszcze nie ma i nic teraz nie kosztuje. Zbieramy sygnały, które funkcje są warte zbudowania. Hipoteza cenowa:{" "}
        <span className="font-semibold text-ink">ok. 30 EUR miesięcznie (do potwierdzenia)</span>.
      </p>

      <div className="mt-5 grid gap-3 sm:grid-cols-2">
        <div className="rounded-[18px] bg-bg p-4 sm:p-5">
          <p className="text-[15px] font-bold">Plan Free — to, co masz teraz</p>
          <p className="mt-1.5 text-[14.5px] text-muted">Profil, kalendarz, rezerwacje, opinie i udział w wyszukiwaniu. Bez opłat.</p>
        </div>
        <div className="rounded-[18px] bg-bg p-4 sm:p-5">
          <p className="text-[15px] font-bold">Pro nie kupuje pozycji</p>
          <p className="mt-1.5 text-[14.5px] text-muted">Plan Pro nie wpływa na kolejność wyników. O kolejności decyduje dopasowanie do sprawy klienta.</p>
        </div>
      </div>

      <form onSubmit={(e) => void submit(e)} className="mt-7 border-t border-line pt-6">
        <fieldset>
          <legend className="text-[16.5px] font-bold">Które z przyszłych funkcji byłyby dla Ciebie przydatne?</legend>
          <p className="hint mt-1">Żadna z nich jeszcze nie działa. Zaznaczenie do niczego nie zobowiązuje.</p>
          <div className="mt-3 grid gap-x-6 sm:grid-cols-2">
            {FEATURES.map((f) => (
              <Check key={f.value} checked={picked.includes(f.value)} label={f.label}
                onChange={(v) => { act.setFb(null); setPicked((p) => (v ? [...p, f.value] : p.filter((x) => x !== f.value))); }} />
            ))}
          </div>
        </fieldset>
        <div className="mt-4 max-w-[640px]">
          <label className="label" htmlFor={`${id}-note`}>Notatka <span className="font-normal text-muted">(opcjonalnie)</span></label>
          <textarea id={`${id}-note`} className="field" rows={3} maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Czego najbardziej brakuje Ci w codziennej pracy z klientami?" />
        </div>
        <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-2">
          <button type="submit" data-testid="panel-pro-submit" className="btn btn-primary" disabled={act.busy}>{act.busy ? "Zapisywanie…" : "Daj znać, gdy będzie dostępne"}</button>
          <FeedbackLine fb={act.fb} />
        </div>
      </form>
    </section>
  );
}
