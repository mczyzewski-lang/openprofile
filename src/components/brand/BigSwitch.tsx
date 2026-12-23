"use client";
import { ToggleMark } from "./ToggleMark";

/** Duży przełącznik widoczności — ten sam znak co w logo, jako prawdziwa kontrolka (role="switch"). */
export function BigSwitch({ on, onToggle, disabled = false, busy = false, labelOff, labelOn, hint, testid }: {
  on: boolean; onToggle: () => void; disabled?: boolean; busy?: boolean; labelOff: string; labelOn: string; hint?: string; testid?: string;
}) {
  return (
    <button type="button" role="switch" aria-checked={on} aria-busy={busy} disabled={disabled} onClick={onToggle} data-testid={testid}
      className={`group flex w-full items-center gap-5 rounded-[22px] border p-5 text-left transition-colors md:p-6 ${on ? "border-[#10B981]/50 bg-[#ECFDF5]" : "border-line-strong bg-surface hover:border-ink"} disabled:cursor-wait`}>
      <ToggleMark live on={on} height={56} className="shrink-0" />
      <span className="min-w-0">
        <span className="block text-[20px] font-extrabold leading-tight tracking-tight md:text-[24px]">{on ? labelOn : labelOff}</span>
        {hint && <span className="mt-1 block text-[14.5px] text-muted">{hint}</span>}
      </span>
    </button>
  );
}

/** Sygnał widoczności: przełącznik ON z dwoma zanikającymi kręgami. */
export function SignalOn({ height = 72 }: { height?: number }) {
  return <span className="pon-big-on inline-flex"><ToggleMark height={height} title="Profil włączony" /></span>;
}
