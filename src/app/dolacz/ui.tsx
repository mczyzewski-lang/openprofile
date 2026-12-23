import type { ReactNode } from "react";
import { ApiError } from "./api";

export function ErrorBox({ error }: { error: unknown }) {
  if (!error) return null;
  const msg = typeof error === "string" ? error : error instanceof ApiError ? error.message : "Coś poszło nie tak. Spróbuj ponownie.";
  const details = error instanceof ApiError ? error.details : [];
  return (
    <div role="alert" className="rounded-[14px] bg-danger-soft px-4 py-3 text-[14.5px] font-medium text-danger">
      <p>{msg}</p>
      {details.length > 0 && <ul className="mt-1.5 list-disc space-y-0.5 pl-5 font-normal">{details.map((d) => <li key={d}>{d}</li>)}</ul>}
    </div>
  );
}

export function FieldError({ id, children }: { id?: string; children?: ReactNode }) {
  if (!children) return null;
  return <p id={id} role="alert" className="mt-1.5 text-[13.5px] font-medium text-danger">{children}</p>;
}

/** Dolny pasek kroku: „Wstecz” po lewej, główna akcja po prawej (na telefonie główna akcja na górze). */
export function StepNav({ onBack, next, busy, nextLabel = "Zapisz i przejdź dalej", extra }: {
  onBack?: () => void; next?: () => void; busy?: boolean; nextLabel?: string; extra?: ReactNode;
}) {
  return (
    <div className="mt-10 flex flex-col-reverse gap-3 border-t border-line pt-6 sm:flex-row sm:items-center sm:justify-between">
      {onBack ? <button type="button" data-testid="wizard-back" className="btn btn-secondary" onClick={onBack} disabled={busy}>Wstecz</button> : <span />}
      <div className="flex flex-col-reverse gap-3 sm:flex-row sm:items-center">
        {extra}
        {next && (
          <button type="button" data-testid="wizard-next" className="btn btn-primary btn-lg" onClick={next} disabled={busy}>
            {busy ? "Zapisywanie…" : nextLabel}
          </button>
        )}
      </div>
    </div>
  );
}

export function Check({ className = "" }: { className?: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 20 20" className={`h-[18px] w-[18px] flex-none ${className}`}>
      <path d="M4.5 10.5l3.5 3.5 7.5-8" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/** Przełącznik segmentowy (dwie–trzy opcje) obsługiwany jak grupa przycisków z aria-pressed. */
export function Segmented<T extends string>({ label, value, onChange, options }: {
  label: string; value: T; onChange: (v: T) => void; options: { value: T; label: string; testid?: string }[];
}) {
  return (
    <div role="group" aria-label={label} className="inline-flex max-w-full rounded-full border border-line-strong bg-surface p-1">
      {options.map((o) => (
        <button
          key={o.value} type="button" data-testid={o.testid} aria-pressed={value === o.value} onClick={() => onChange(o.value)}
          className={`min-h-11 rounded-full px-4 text-[14.5px] font-semibold transition-colors ${value === o.value ? "bg-ink text-white" : "text-muted hover:text-ink"}`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}
