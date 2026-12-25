"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import type { OwnExpert } from "@/domain/profiles/owner";
import { type Me, errorText, loadMe, ownerAction } from "./api";
import { StepAccount } from "./StepAccount";
import { StepBasics } from "./StepBasics";
import { StepInterview } from "./StepInterview";
import { StepPublish } from "./StepPublish";
import { StepService } from "./StepService";
import { StepSuccess } from "./StepSuccess";

export type Utm = { source?: string; medium?: string; campaign?: string; content?: string };
export type StepProps = {
  expert: OwnExpert;
  demo: boolean;
  /** Poczta nie jest podłączona i nie ma lokalnej skrzynki — potwierdzenie adresu jest niemożliwe. */
  mailOff?: boolean;
  baseUrl: string;
  /** Zapis danych kroku razem ze stanem kreatora; po sukcesie przejście do `nextStep`. */
  saveStep: (patch: Record<string, unknown>, nextStep: number, onboarding?: Record<string, unknown>) => Promise<void>;
  refresh: () => Promise<Me | null>;
  goTo: (step: number) => void;
};

const STEPS = ["Podstawy", "Krótki wywiad", "Usługa i terminy", "Podgląd i publikacja", "Gotowe"];

function resumeStep(e: OwnExpert): number {
  if (e.status === "published") return 5;
  const s = Number(e.onboarding?.step);
  return Number.isInteger(s) && s >= 1 && s <= 4 ? s : 1;
}

export function Wizard({ loggedIn, isAdmin, demo, mailOff = false, baseUrl, utm, emailStatus }: {
  loggedIn: boolean; isAdmin: boolean; demo: boolean; mailOff?: boolean; baseUrl: string; utm: Utm; emailStatus: "ok" | "error" | null;
}) {
  const [authed, setAuthed] = useState(loggedIn);
  const [me, setMe] = useState<Me | null>(null);
  const [step, setStep] = useState(loggedIn ? -1 : 0); // -1 = wczytywanie
  const [reached, setReached] = useState(1);
  const [loadError, setLoadError] = useState<string | null>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const first = useRef(true);

  const refresh = useCallback(async (): Promise<Me | null> => {
    try {
      const data = await loadMe();
      setMe(data);
      setLoadError(null);
      return data;
    } catch (e) {
      setLoadError(errorText(e));
      return null;
    }
  }, []);

  const start = useCallback(async () => {
    const data = await refresh();
    if (data?.expert) {
      const s = resumeStep(data.expert);
      setReached(s);
      setStep(s);
    } else if (data) setStep(-2); // konto bez profilu
  }, [refresh]);

  useEffect(() => {
    if (authed) void start();
  }, [authed, start]);

  // Po zmianie kroku przenosimy fokus na nagłówek — czytnik ekranu ogłasza nowy krok.
  useEffect(() => {
    if (step < 0) return;
    if (first.current) { first.current = false; return; }
    window.scrollTo({ top: 0 });
    headingRef.current?.focus();
  }, [step]);

  const goTo = useCallback((s: number) => {
    setStep(s);
    setReached((r) => Math.max(r, s));
  }, []);

  const expert = me?.expert ?? null;

  const saveStep = useCallback(async (patch: Record<string, unknown>, nextStep: number, onboarding: Record<string, unknown> = {}) => {
    if (!expert) return;
    const prev = Number(expert.onboarding?.step) || 1;
    await ownerAction("profile.update", expert.id, {
      patch: { ...patch, onboarding: { ...expert.onboarding, ...onboarding, step: Math.min(5, Math.max(prev, nextStep)) } },
    });
    await refresh();
    goTo(nextStep);
  }, [expert, refresh, goTo]);

  const wide = step === 4;
  const title = step === 0 ? "Załóż konto" : step >= 1 ? STEPS[step - 1] : "";

  return (
    <div className={`mx-auto ${wide ? "max-w-[1040px]" : "max-w-[720px]"}`}>
      {emailStatus === "ok" && (
        <p role="status" className="mb-6 flex items-start gap-2.5 rounded-[14px] bg-soft px-4 py-3 text-[15px] font-semibold text-accent-strong">
          Adres e-mail został potwierdzony.{!authed && <> <Link className="link underline" href="/logowanie?next=/dolacz">Zaloguj się, aby dokończyć profil</Link></>}
        </p>
      )}
      {emailStatus === "error" && (
        <p role="alert" className="mb-6 rounded-[14px] bg-danger-soft px-4 py-3 text-[15px] font-medium text-danger">
          Ten link jest nieważny albo został już użyty. Nowy link wyślesz w kroku „Podgląd i publikacja”.
        </p>
      )}

      {step >= 1 && (
        <nav aria-label="Postęp kreatora" className="mb-8">
          <p className="text-sm font-bold text-accent" aria-live="polite">Krok {step} z 5 <span className="font-semibold text-muted sm:hidden">· {STEPS[step - 1]}</span></p>
          <ol className="mt-3 grid grid-cols-5 gap-1.5 sm:gap-2.5">
            {STEPS.map((name, i) => {
              const n = i + 1;
              const done = n < step;
              const current = n === step;
              const can = n !== step && n <= reached && n < 5 && step !== 5 || (n === 5 && expert?.status === "published" && step !== 5);
              return (
                <li key={name}>
                  <button
                    type="button" disabled={!can} aria-current={current ? "step" : undefined} onClick={() => goTo(n)}
                    aria-label={`Krok ${n}: ${name}${done ? " (ukończony)" : ""}`}
                    className="group block w-full pb-1 pt-3 text-left disabled:cursor-default sm:min-h-11"
                  >
                    <span className={`block h-1 rounded-full ${done || current ? "bg-accent" : "bg-line-strong"} ${current ? "" : done ? "opacity-55" : ""}`} />
                    <span className={`mt-2 hidden text-[13px] leading-tight sm:block ${current ? "font-bold text-ink" : "font-medium text-muted"} ${can ? "group-hover:text-ink group-hover:underline" : ""}`}>{name}</span>
                  </button>
                </li>
              );
            })}
          </ol>
        </nav>
      )}

      <section data-testid="wizard-step" data-step={Math.max(step, 0)} aria-labelledby="wizard-h">
        {step >= 0 && (
          <h1 id="wizard-h" ref={headingRef} tabIndex={-1} className="text-[28px] font-extrabold outline-none md:text-[36px]">
            {step === 5 ? "Profil jest opublikowany" : title}
          </h1>
        )}

        {step === -1 && (
          <div aria-busy="true" aria-live="polite">
            <span className="sr-only">Wczytywanie szkicu profilu…</span>
            {loadError ? (
              <div className="space-y-4">
                <p role="alert" className="rounded-[14px] bg-danger-soft px-4 py-3 font-medium text-danger">{loadError}</p>
                <button type="button" className="btn btn-secondary" onClick={() => void start()}>Spróbuj ponownie</button>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="skeleton h-9 w-2/3" /><div className="skeleton h-12 w-full" /><div className="skeleton h-12 w-full" /><div className="skeleton h-12 w-1/2" />
              </div>
            )}
          </div>
        )}

        {step === -2 && (
          <div className="card p-6">
            <h1 id="wizard-h" className="text-[24px] font-bold">To konto nie ma profilu eksperta</h1>
            <p className="mt-2 text-muted">{isAdmin ? "Jesteś zalogowany jako administrator. Aby przejść kreator, zaloguj się na konto profesjonalisty lub załóż nowe." : "Zaloguj się na inne konto lub załóż nowe."}</p>
            <div className="mt-5 flex flex-wrap gap-3">
              <Link href="/logowanie?next=/dolacz" className="btn btn-secondary">Zmień konto</Link>
              {isAdmin && <Link href="/ads" className="btn btn-quiet">Przejdź do warsztatu reklam</Link>}
            </div>
          </div>
        )}

        {step === 0 && <StepAccount utm={utm} onDone={() => { setStep(-1); setAuthed(true); }} />}

        {expert && step >= 1 && (() => {
          const p: StepProps = { expert, demo, mailOff, baseUrl, saveStep, refresh, goTo };
          switch (step) {
            case 1: return <StepBasics key="1" {...p} />;
            case 2: return <StepInterview key="2" {...p} />;
            case 3: return <StepService key="3" {...p} />;
            case 4: return <StepPublish key="4" {...p} checklist={me?.checklist ?? { ok: false, missing: [], warnings: [] }} />;
            default: return <StepSuccess key="5" {...p} />;
          }
        })()}
      </section>
    </div>
  );
}
