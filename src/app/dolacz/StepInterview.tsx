"use client";

import { useRef, useState } from "react";
import type { OwnFact } from "@/domain/profiles/owner";
import { PROFESSION_BY_KEY } from "@/domain/search/lexicon";
import { type AnswerKey, type Answers, errorText, ownerAction } from "./api";
import { QUESTIONS, headlineDraft, hintsFor } from "./hints";
import { Check, ErrorBox, FieldError, Segmented, StepNav } from "./ui";
import type { StepProps } from "./Wizard";

const EMPTY: Answers = { clients: "", endToEnd: "", notDoing: "", collaborators: "", proof: "" };
const SECTION: Record<string, string> = { experience: "Doświadczenie", credential: "Kwalifikacje", collaboration: "Współpraca", scope: "Zakres", exclusion: "Nie prowadzę" };

function initialAnswers(raw: unknown): Answers {
  const a = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const out = { ...EMPTY };
  for (const k of Object.keys(EMPTY) as AnswerKey[]) if (typeof a[k] === "string") out[k] = a[k] as string;
  return out;
}

export function StepInterview({ expert, saveStep, refresh, goTo }: StepProps) {
  const hints = hintsFor(expert.professionKey ? PROFESSION_BY_KEY.get(expert.professionKey)?.category : null);
  const hasDraft = expert.headline.length > 0 || expert.helps.length > 0 || expert.facts.length > 0;
  const [phase, setPhase] = useState<"answers" | "draft">(hasDraft ? "draft" : "answers");
  const [mode, setMode] = useState<"chat" | "form">(expert.onboarding?.mode === "form" ? "form" : "chat");
  const [answers, setAnswers] = useState<Answers>(() => initialAnswers(expert.onboarding?.answers));
  const firstEmpty = (a: Answers) => { const i = QUESTIONS.findIndex((q) => !a[q.key].trim()); return i === -1 ? QUESTIONS.length : i; };
  const [chatIndex, setChatIndex] = useState(() => firstEmpty(initialAnswers(expert.onboarding?.answers)));
  const [headline, setHeadline] = useState(expert.headline);
  const [about, setAbout] = useState(expert.about);
  const [helps, setHelps] = useState<string[]>(expert.helps);
  const [notDoing, setNotDoing] = useState<string[]>(expert.notDoing);
  const [factText, setFactText] = useState<Record<string, string>>({});
  const [factBusy, setFactBusy] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const [errs, setErrs] = useState<Record<string, string>>({});
  const [status, setStatus] = useState("");
  const chatInput = useRef<HTMLTextAreaElement>(null);

  const setAnswer = (k: AnswerKey, v: string) => setAnswers((a) => ({ ...a, [k]: v }));
  const anyAnswer = Object.values(answers).some((v) => v.trim().length >= 6);

  function switchMode(m: "chat" | "form") {
    if (m === "chat") setChatIndex(firstEmpty(answers));
    setMode(m);
  }

  function chatGo(i: number) {
    setChatIndex(i);
    requestAnimationFrame(() => chatInput.current?.focus());
  }

  async function propose() {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      await ownerAction("profile.update", expert.id, { patch: { onboarding: { ...expert.onboarding, step: Math.max(2, Number(expert.onboarding?.step) || 1), mode, answers } } });
      const r = await ownerAction<{ helps: string[]; notDoing: string[]; about: string; proposed: number }>("facts.propose", expert.id, { answers });
      await refresh();
      if (!headline.trim()) setHeadline(headlineDraft(answers.clients));
      if (r.helps.length) setHelps(r.helps.slice(0, 6));
      if (r.notDoing.length) setNotDoing(r.notDoing.slice(0, 6));
      if (r.about) setAbout(r.about);
      setFactText({});
      setPhase("draft");
      setStatus(`Szkic gotowy. Propozycji faktów do decyzji: ${r.proposed}.`);
      window.scrollTo({ top: 0 });
    } catch (e) {
      setError(e);
    } finally {
      setBusy(false);
    }
  }

  const textOf = (f: OwnFact) => factText[f.id] ?? f.text;

  async function factAction(f: OwnFact, kind: "approve" | "reject" | "unapprove") {
    setFactBusy(f.id);
    setError(null);
    try {
      if (kind === "reject") await ownerAction("facts.delete", expert.id, { factId: f.id });
      else await ownerAction("facts.update", expert.id, { factId: f.id, approved: kind === "approve", ...(kind === "approve" && textOf(f).trim() !== f.text ? { text: textOf(f).trim() } : {}) });
      await refresh();
      setStatus(kind === "approve" ? "Fakt zatwierdzony." : kind === "reject" ? "Propozycja odrzucona." : "Cofnięto zatwierdzenie.");
    } catch (e) {
      setError(e);
    } finally {
      setFactBusy(null);
    }
  }

  async function approveAll() {
    setFactBusy("all");
    setError(null);
    try {
      for (const f of expert.facts.filter((x) => !x.approved)) {
        const t = textOf(f).trim();
        await ownerAction("facts.update", expert.id, { factId: f.id, approved: true, ...(t !== f.text && t.length >= 4 ? { text: t } : {}) });
      }
      await refresh();
      setStatus("Wszystkie propozycje zostały zatwierdzone.");
    } catch (e) {
      setError(errorText(e));
      await refresh();
    } finally {
      setFactBusy(null);
    }
  }

  async function next() {
    const v: Record<string, string> = {};
    const h = headline.trim();
    const cleanHelps = helps.map((x) => x.trim()).filter(Boolean);
    const cleanNot = notDoing.map((x) => x.trim()).filter(Boolean);
    if (h.length < 10) v.headline = "Napisz jedno zdanie o tym, w czym pomagasz (co najmniej 10 znaków).";
    if (cleanHelps.some((x) => x.length < 2) || cleanNot.some((x) => x.length < 2)) v.lists = "Każda pozycja listy powinna mieć co najmniej 2 znaki.";
    setErrs(v);
    setError(null);
    if (v.headline) { document.getElementById("i-headline")?.focus(); return; }
    if (v.lists) return;
    setBusy(true);
    try {
      await saveStep({ headline: h, about: about.trim(), helps: cleanHelps.slice(0, 6), notDoing: cleanNot.slice(0, 6) }, 3, { mode, answers });
    } catch (e) {
      setError(e);
      setBusy(false);
    }
  }

  // ───────────── Faza 1: odpowiedzi
  if (phase === "answers") {
    const done = chatIndex >= QUESTIONS.length;
    const current = QUESTIONS[chatIndex];
    return (
      <>
        <p className="mt-3 text-[17px] text-muted">Pięć pytań. Z odpowiedzi przygotujemy szkic profilu, który potem poprawisz i zatwierdzisz.</p>
        <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
          <Segmented
            label="Sposób odpowiadania" value={mode} onChange={switchMode}
            options={[{ value: "chat", label: "Rozmowa z asystentem", testid: "wizard-mode-chat" }, { value: "form", label: "Zwykły formularz", testid: "wizard-mode-form" }]}
          />
        </div>
        <div className="mt-5 space-y-1.5 rounded-[14px] bg-warn-soft px-4 py-3 text-[14.5px] text-warn">
          <p className="font-bold">Nie podawaj nazwisk ani danych klientów.</p>
          <p>Szkic przygotowujemy regułami na podstawie Twoich odpowiedzi — bez zewnętrznego AI w tej wersji.</p>
        </div>

        {mode === "form" ? (
          <div className="mt-8 space-y-6">
            {QUESTIONS.map((q) => (
              <div key={q.key}>
                <label className="label !text-[16px]" htmlFor={`a-${q.key}`}>{q.q}</label>
                <textarea
                  id={`a-${q.key}`} data-testid={`wizard-answer-${q.key}`} className="field min-h-[104px] resize-y" maxLength={2000} rows={3}
                  value={answers[q.key]} onChange={(e) => setAnswer(q.key, e.target.value)} placeholder={hints[q.key]}
                />
              </div>
            ))}
          </div>
        ) : (
          <div className="mt-8">
            <ol className="space-y-4" aria-label="Rozmowa">
              {QUESTIONS.slice(0, Math.min(chatIndex, QUESTIONS.length)).map((q, i) => (
                <li key={q.key} className="space-y-2">
                  <p className="max-w-[88%] rounded-[18px] rounded-bl-[6px] bg-soft px-4 py-3 text-[15.5px] font-medium"><span className="sr-only">Asystent: </span>{q.q}</p>
                  <div className="ml-auto flex max-w-[88%] flex-col items-end">
                    <p className={`whitespace-pre-wrap break-words rounded-[18px] rounded-br-[6px] border border-line bg-surface px-4 py-3 text-[15.5px] ${answers[q.key].trim() ? "" : "italic text-muted"}`}>
                      <span className="sr-only">Ty: </span>{answers[q.key].trim() || "Pominięto"}
                    </p>
                    <button type="button" className="link min-h-11 px-1 text-[13.5px]" onClick={() => chatGo(i)}>Zmień odpowiedź<span className="sr-only"> na pytanie: {q.q}</span></button>
                  </div>
                </li>
              ))}
            </ol>
            <div aria-live="polite" className={chatIndex > 0 ? "mt-4" : ""}>
              {!done && current ? (
                <div>
                  <p className="max-w-[88%] rounded-[18px] rounded-bl-[6px] bg-soft px-4 py-3 text-[15.5px] font-medium">
                    <span className="mb-0.5 block text-[12.5px] font-bold text-accent">Pytanie {chatIndex + 1} z {QUESTIONS.length}</span>
                    <label htmlFor="chat-answer">{current.q}</label>
                  </p>
                  <textarea
                    key={current.key} id="chat-answer" ref={chatInput} className="field mt-3 min-h-[104px] resize-y" rows={3} maxLength={2000}
                    value={answers[current.key]} onChange={(e) => setAnswer(current.key, e.target.value)} placeholder={hints[current.key]}
                    onKeyDown={(e) => { if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) { e.preventDefault(); chatGo(chatIndex + 1); } }}
                  />
                  <div className="mt-3 flex flex-wrap justify-end gap-2.5">
                    <button type="button" className="btn btn-quiet" onClick={() => { setAnswer(current.key, ""); chatGo(chatIndex + 1); }}>Pomiń</button>
                    <button type="button" className="btn btn-secondary" onClick={() => chatGo(chatIndex + 1)} disabled={!answers[current.key].trim()}>Dalej</button>
                  </div>
                </div>
              ) : (
                <p className="max-w-[88%] rounded-[18px] rounded-bl-[6px] bg-soft px-4 py-3 text-[15.5px] font-medium">
                  To wszystkie pytania. {anyAnswer ? "Mogę teraz przygotować szkic — każdą propozycję zatwierdzisz samodzielnie." : "Bez odpowiedzi szkic będzie pusty, ale wszystko możesz wpisać ręcznie."}
                </p>
              )}
            </div>
          </div>
        )}

        <div className="mt-7"><ErrorBox error={error} /></div>
        <StepNav
          onBack={() => goTo(1)} busy={busy}
          extra={
            <>
              <button type="button" className="btn btn-quiet" onClick={() => setPhase("draft")} disabled={busy}>Wpiszę wszystko ręcznie</button>
              {(mode === "form" || done) && (
                <button type="button" data-testid="wizard-propose" className="btn btn-primary btn-lg" onClick={() => void propose()} disabled={busy || !anyAnswer}>
                  {busy ? "Przygotowuję szkic…" : "Przygotuj szkic"}
                </button>
              )}
            </>
          }
        />
      </>
    );
  }

  // ───────────── Faza 2: propozycja redakcji
  const pending = expert.facts.filter((f) => !f.approved && f.kind === "declaration");
  const approved = expert.facts.filter((f) => f.approved);
  const list = (items: string[], set: (v: string[]) => void, idp: string, label: string, placeholder: string) => (
    <fieldset>
      <legend className="label">{label}</legend>
      <ul className="space-y-2">
        {items.map((x, i) => (
          <li key={i} className="flex items-center gap-2">
            <input className="field" aria-label={`${label} — pozycja ${i + 1}`} id={`${idp}-${i}`} maxLength={200} value={x} onChange={(e) => set(items.map((y, j) => (j === i ? e.target.value : y)))} />
            <button type="button" className="flex h-11 w-11 flex-none items-center justify-center rounded-full text-xl text-muted hover:bg-soft hover:text-ink" aria-label={`Usuń pozycję ${i + 1}: ${x || "pusta"}`} onClick={() => set(items.filter((_, j) => j !== i))}>×</button>
          </li>
        ))}
      </ul>
      {items.length < 6 && <button type="button" className="btn btn-quiet mt-1.5 !px-2" onClick={() => { set([...items, ""]); requestAnimationFrame(() => document.getElementById(`${idp}-${items.length}`)?.focus()); }}>+ Dodaj pozycję</button>}
      {items.length === 0 && <p className="hint mt-1">{placeholder}</p>}
    </fieldset>
  );

  return (
    <>
      <p className="mt-3 text-[17px] text-muted">To propozycja redakcji przygotowana regułami z Twoich odpowiedzi. Popraw ją własnymi słowami — do profilu trafi tylko to, co tu zostawisz.</p>
      <p aria-live="polite" className="sr-only">{status}</p>

      <div className="mt-8 space-y-7">
        <div>
          <label className="label !text-[16px]" htmlFor="i-headline">Zdanie o tym, w czym pomagasz</label>
          <textarea id="i-headline" data-testid="wizard-headline" className="field min-h-[84px] resize-y text-[17px] font-medium" rows={2} maxLength={180} value={headline} onChange={(e) => setHeadline(e.target.value)} placeholder={hints.headline} aria-invalid={!!errs.headline} aria-describedby="i-headline-hint" />
          <FieldError>{errs.headline}</FieldError>
          <p id="i-headline-hint" className="hint mt-1.5 flex justify-between gap-4"><span>Najważniejsze zdanie profilu: komu i w jakiej sytuacji pomagasz. Szkic to tylko punkt wyjścia — dopracuj go.</span><span className="flex-none tabular-nums">{headline.length}/180</span></p>
        </div>

        {list(helps, setHelps, "i-helps", "W czym pomagam", "Dodaj 3–6 konkretnych sytuacji, z którymi przychodzą klienci.")}
        {list(notDoing, setNotDoing, "i-not", "Czego nie prowadzę", "Opcjonalnie: zlecenia, których nie przyjmujesz.")}
        <FieldError>{errs.lists}</FieldError>

        <div>
          <label className="label" htmlFor="i-about">O mnie</label>
          <textarea id="i-about" className="field min-h-[120px] resize-y" rows={4} maxLength={1500} value={about} onChange={(e) => setAbout(e.target.value)} placeholder="Kilka zdań o tym, jak pracujesz." />
        </div>

        <section aria-labelledby="facts-h" className="border-t border-line pt-7">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 id="facts-h" className="text-[20px] font-bold">Proponowane fakty</h2>
              <p className="mt-1 max-w-[520px] text-[14.5px] text-muted">Po faktach klienci znajdują profil, gdy opisują swoją sprawę.</p>
            </div>
            {pending.length > 1 && (
              <button type="button" data-testid="wizard-approve-all" className="btn btn-secondary" onClick={() => void approveAll()} disabled={factBusy !== null}>
                {factBusy === "all" ? "Zatwierdzanie…" : "Zatwierdź wszystkie"}
              </button>
            )}
          </div>
          <p className="mt-4 rounded-[14px] bg-soft px-4 py-3 text-[14.5px] font-semibold text-accent-strong">Każdy fakt zatwierdzasz samodzielnie. Niezatwierdzone nie pojawią się w profilu.</p>

          {pending.length === 0 && approved.length === 0 && (
            <p className="mt-4 text-[15px] text-muted">Nie mamy jeszcze propozycji. <button type="button" className="link min-h-11" onClick={() => setPhase("answers")}>Odpowiedz na pytania</button>, a przygotujemy je z Twoich odpowiedzi — fakty dodasz też później w panelu.</p>
          )}

          {pending.length > 0 && (
            <ul className="mt-4 space-y-3">
              {pending.map((f) => (
                <li key={f.id} data-testid="wizard-fact" data-tag={f.tag ?? ""} className="card p-4">
                  <p className="flex flex-wrap items-center gap-2 text-[13px] font-bold">
                    <span className="chip !min-h-7 text-[13px]">{f.tagLabel ?? SECTION[f.section] ?? "Fakt"}</span>
                    {f.status === "no" && <span className="text-muted">wykluczenie</span>}
                    <span className="font-medium text-faint">Twoja deklaracja</span>
                  </p>
                  <label className="sr-only" htmlFor={`f-${f.id}`}>Treść faktu: {f.tagLabel ?? SECTION[f.section]}</label>
                  <textarea id={`f-${f.id}`} className="field mt-3 min-h-[64px] resize-y text-[15px]" rows={2} maxLength={240} value={textOf(f)} onChange={(e) => setFactText((m) => ({ ...m, [f.id]: e.target.value }))} />
                  <div className="mt-3 flex flex-wrap justify-end gap-2.5">
                    <button type="button" className="btn btn-quiet" onClick={() => void factAction(f, "reject")} disabled={factBusy !== null}>Odrzuć</button>
                    <button type="button" data-testid="wizard-fact-approve" className="btn btn-secondary" onClick={() => void factAction(f, "approve")} disabled={factBusy !== null || textOf(f).trim().length < 4}>
                      {factBusy === f.id ? "…" : "Zatwierdź"}
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}

          {approved.length > 0 && (
            <>
              <h3 className="mt-6 text-[15px] font-bold">Zatwierdzone ({approved.length})</h3>
              <ul className="mt-2 divide-y divide-line border-y border-line">
                {approved.map((f) => (
                  <li key={f.id} className="flex items-start gap-3 py-3">
                    <Check className="mt-1 text-accent" />
                    <p className="min-w-0 flex-1 text-[15px]"><span className="font-semibold">{f.tagLabel ?? SECTION[f.section] ?? "Fakt"}</span><span className="block text-muted">{f.text}</span></p>
                    {f.kind === "declaration" && <button type="button" className="link min-h-11 flex-none px-1 text-[13.5px]" onClick={() => void factAction(f, "unapprove")} disabled={factBusy !== null}>Cofnij<span className="sr-only"> zatwierdzenie: {f.text}</span></button>}
                  </li>
                ))}
              </ul>
            </>
          )}
        </section>

        <ErrorBox error={error} />
      </div>
      <StepNav
        onBack={() => setPhase("answers")} next={() => void next()} busy={busy}
      />
    </>
  );
}
