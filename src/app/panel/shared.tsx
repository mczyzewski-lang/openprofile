"use client";
import { X } from "lucide-react";
import { createContext, useCallback, useContext, useEffect, useId, useRef, useState } from "react";
import type { OwnExpert } from "@/domain/profiles/owner";

/** Dane panelu w kształcie zwracanym przez GET /api/owner/me (daty jako ISO). */
export type PanelBooking = {
  id: string; code: string; startsAt: string; endsAt: string; mode: "online" | "in_person"; status: "confirmed" | "cancelled" | "completed" | "no_show" | string;
  clientName: string; clientEmail: string; clientNote: string | null; serviceName: string; priceMinor: number | null; currency: string;
  source: "catalog" | "direct_link" | "mcp" | "unknown" | string;
};
export type PanelCalendar =
  | { state: "not_configured" }
  | { state: "not_connected" }
  | { state: "connected"; lastSyncedAt: string | null; stale: boolean }
  | { state: "error"; message: string };
export type PanelStats = { views30: number; slotSelected30: number; linkCopied30: number; bookingsBySource: Record<string, number>; upcoming: number };
export type PanelData = {
  user: { id: string; email: string; name: string; role: "owner" | "admin" };
  expert: OwnExpert;
  checklist: { ok: boolean; missing: string[]; warnings: string[] };
  stats: PanelStats;
  calendar: PanelCalendar;
  now: string;
  bookings: PanelBooking[];
};

export type ApiError = { code: string; message: string; details?: string[]; status: number };
export type ApiResult<T = unknown> = { ok: true; data: T } | { ok: false; error: ApiError };

const NETWORK: ApiError = { code: "network", message: "Brak połączenia z serwerem. Spróbuj ponownie.", status: 0 };

export async function readResult<T>(res: Response): Promise<ApiResult<T>> {
  const json = (await res.json().catch(() => null)) as { error?: { code?: string; message?: string; details?: string[] } } | null;
  if (res.ok) return { ok: true, data: (json ?? {}) as T };
  return {
    ok: false,
    error: {
      code: json?.error?.code ?? "error", status: res.status,
      message: json?.error?.message ?? "Nie udało się zapisać zmian. Spróbuj ponownie.",
      details: Array.isArray(json?.error?.details) ? json.error.details : undefined,
    },
  };
}

export async function ownerPost<T = unknown>(action: string, body: Record<string, unknown>): Promise<ApiResult<T>> {
  try {
    return await readResult<T>(await fetch(`/api/owner/${action}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) }));
  } catch {
    return { ok: false, error: NETWORK };
  }
}

export type PanelContext = {
  data: PanelData;
  expert: OwnExpert;
  /** POST /api/owner/{akcja} z dołączonym expertId; po sukcesie odświeża dane panelu. */
  call: <T = unknown>(action: string, body?: Record<string, unknown>, opts?: { refresh?: boolean }) => Promise<ApiResult<T>>;
  reload: () => Promise<void>;
};
export const PanelCtx = createContext<PanelContext | null>(null);
export function usePanel(): PanelContext {
  const c = useContext(PanelCtx);
  if (!c) throw new Error("PanelCtx");
  return c;
}

export type Feedback = { kind: "ok" | "err"; text: string; details?: string[] } | null;

/** Stan pojedynczej akcji: blokada przycisku i komunikat dla czytników ekranu. */
export function useAction() {
  const [busy, setBusy] = useState(false);
  const [fb, setFb] = useState<Feedback>(null);
  const run = useCallback(async <T,>(fn: () => Promise<ApiResult<T>>, okText: string): Promise<ApiResult<T>> => {
    setBusy(true);
    setFb(null);
    const r = await fn();
    setBusy(false);
    setFb(r.ok ? { kind: "ok", text: okText } : { kind: "err", text: r.error.message, details: r.error.details });
    return r;
  }, []);
  return { busy, fb, setFb, run };
}

export function FeedbackLine({ fb, className = "" }: { fb: Feedback; className?: string }) {
  return (
    <div className={className}>
      <p aria-live="polite" className={fb?.kind === "ok" ? "text-[14.5px] font-semibold text-accent" : "sr-only"}>{fb?.kind === "ok" ? fb.text : ""}</p>
      {fb?.kind === "err" && (
        <div role="alert" className="rounded-[14px] bg-danger-soft px-4 py-3 text-[14.5px] text-danger">
          <p className="font-semibold">{fb.text}</p>
          {!!fb.details?.length && (
            <ul className="mt-1.5 list-disc space-y-0.5 pl-5">
              {fb.details.map((d) => <li key={d}>{d}</li>)}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}

export function Section({ title, intro, children, action, id }: { title: string; intro?: React.ReactNode; children: React.ReactNode; action?: React.ReactNode; id?: string }) {
  return (
    <section aria-labelledby={id} className="card p-5 sm:p-7">
      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-3">
        <div className="min-w-0 max-w-[62ch]">
          <h2 id={id} className="text-[19px] font-bold">{title}</h2>
          {intro && <p className="mt-1.5 text-[15px] text-muted">{intro}</p>}
        </div>
        {action}
      </div>
      <div className="mt-5">{children}</div>
    </section>
  );
}

export function Toggle({ checked, onChange, label, description, disabled, testId }: {
  checked: boolean; onChange: (next: boolean) => void; label: string; description?: React.ReactNode; disabled?: boolean; testId?: string;
}) {
  const id = useId();
  return (
    <div className="flex items-start justify-between gap-4">
      <div className="min-w-0">
        <p id={`${id}-l`} className="text-[15.5px] font-semibold">{label}</p>
        {description && <div id={`${id}-d`} className="mt-1 max-w-[60ch] text-[14.5px] text-muted">{description}</div>}
      </div>
      <button
        type="button" role="switch" aria-checked={checked} aria-labelledby={`${id}-l`} aria-describedby={description ? `${id}-d` : undefined}
        disabled={disabled} data-testid={testId} onClick={() => onChange(!checked)}
        className="flex h-11 w-[54px] flex-none items-center justify-center !rounded-full disabled:opacity-60"
      >
        <span className={`relative block h-[30px] w-[52px] rounded-full transition-colors ${checked ? "bg-accent" : "bg-line-strong"}`}>
          <span className={`absolute top-[3px] h-6 w-6 rounded-full bg-white shadow-sm transition-[left] ${checked ? "left-[25px]" : "left-[3px]"}`} />
        </span>
      </button>
    </div>
  );
}

export function Check({ checked, onChange, label, hint }: { checked: boolean; onChange: (v: boolean) => void; label: string; hint?: string }) {
  return (
    <label className="flex min-h-11 cursor-pointer items-start gap-3 py-2">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="mt-0.5 h-5 w-5 flex-none accent-[var(--color-accent)]" />
      <span className="min-w-0">
        <span className="block text-[15.5px] font-semibold leading-snug">{label}</span>
        {hint && <span className="hint mt-0.5 block">{hint}</span>}
      </span>
    </label>
  );
}

/** Dostępne okno potwierdzenia na natywnym <dialog> (focus trap i Esc zapewnia przeglądarka). */
export function ConfirmDialog({ open, title, children, confirmLabel, danger, busy, error, onConfirm, onClose }: {
  open: boolean; title: string; children?: React.ReactNode; confirmLabel: string; danger?: boolean; busy?: boolean; error?: string | null;
  onConfirm: () => void; onClose: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);
  return (
    <dialog
      ref={ref} aria-labelledby={`${id}-t`} onClose={onClose}
      onClick={(e) => { if (e.target === ref.current) onClose(); }}
      className="m-auto w-[min(440px,calc(100vw-32px))] rounded-[22px] border border-line bg-surface p-0 text-ink shadow-[var(--shadow-search)] backdrop:bg-ink/40"
    >
      <div className="p-6">
        <div className="flex items-start justify-between gap-3">
          <h2 id={`${id}-t`} className="pt-1.5 text-[19px] font-bold">{title}</h2>
          <button type="button" onClick={onClose} aria-label="Zamknij" className="-mr-2 -mt-1 flex h-11 w-11 flex-none items-center justify-center !rounded-full text-muted hover:bg-soft hover:text-ink">
            <X size={20} aria-hidden />
          </button>
        </div>
        {children && <div className="mt-2 text-[15px] text-muted">{children}</div>}
        {error && <p role="alert" className="mt-3 rounded-[14px] bg-danger-soft px-4 py-3 text-[14.5px] font-semibold text-danger">{error}</p>}
        <div className="mt-6 flex flex-wrap justify-end gap-2.5">
          <button type="button" className="btn btn-secondary" onClick={onClose}>Anuluj</button>
          <button type="button" disabled={busy} onClick={onConfirm} className={danger ? "btn bg-danger text-white hover:opacity-90 disabled:opacity-60" : "btn btn-primary"}>
            {busy ? "Chwileczkę…" : confirmLabel}
          </button>
        </div>
      </div>
    </dialog>
  );
}

export const MODE_LABEL: Record<string, string> = { online: "Online", in_person: "Na miejscu", both: "Online i na miejscu" };

export const minToTime = (m: number): string => `${String(Math.floor(m / 60) % 24).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
export const timeToMin = (t: string): number | null => {
  const m = /^(\d{2}):(\d{2})$/.exec(t);
  return m ? Number(m[1]) * 60 + Number(m[2]) : null;
};
/** Koniec przedziału: „00:00” oznacza północ kończącą dzień. */
export const endToMin = (t: string): number | null => {
  const v = timeToMin(t);
  return v === 0 ? 1440 : v;
};

export const capitalize = (s: string): string => (s ? s[0].toUpperCase() + s.slice(1) : s);
