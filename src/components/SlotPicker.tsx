"use client";
import { DateTime } from "luxon";
import { useEffect, useMemo, useState } from "react";

export type SlotDto = { id: string; start: string; end: string; modes: ("online" | "in_person")[] };
type State = { status: "loading" | "ready" | "error"; slots: SlotDto[] };

/** Wybór dnia i godziny. Terminy pobierane z serwera, pokazywane w strefie czasowej przeglądarki. */
export function SlotPicker({ expert, service, mode, value, onChange, reloadKey = 0 }: {
  expert: string; service: string; mode: "online" | "in_person" | null; value: string | null; onChange: (slot: SlotDto | null) => void; reloadKey?: number;
}) {
  const [st, setSt] = useState<State>({ status: "loading", slots: [] });
  const [day, setDay] = useState<string | null>(null);
  const zone = useMemo(() => Intl.DateTimeFormat().resolvedOptions().timeZone || "Europe/Warsaw", []);

  useEffect(() => {
    const ac = new AbortController();
    setSt({ status: "loading", slots: [] });
    fetch(`/api/experts/${encodeURIComponent(expert)}/slots?${new URLSearchParams({ service, ...(mode ? { mode } : {}) })}`, { signal: ac.signal })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((d: { slots: SlotDto[] }) => setSt({ status: "ready", slots: d.slots }))
      .catch(() => { if (!ac.signal.aborted) setSt({ status: "error", slots: [] }); });
    return () => ac.abort();
  }, [expert, service, mode, reloadKey]);

  const days = useMemo(() => {
    const map = new Map<string, SlotDto[]>();
    for (const s of st.slots) {
      const k = DateTime.fromISO(s.start, { zone }).toISODate()!;
      (map.get(k) ?? map.set(k, []).get(k)!).push(s);
    }
    return [...map.entries()];
  }, [st.slots, zone]);

  // Dzień wybranego terminu albo pierwszy dostępny.
  useEffect(() => {
    if (st.status !== "ready") return;
    const selected = value ? st.slots.find((s) => s.id === value) : null;
    if (value && !selected) onChange(null);
    const want = selected ? DateTime.fromISO(selected.start, { zone }).toISODate() : null;
    setDay((d) => want ?? (d && days.some(([k]) => k === d) ? d : days[0]?.[0] ?? null));
    if (selected) onChange(selected);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [st.status, st.slots]);

  if (st.status === "loading") return <div aria-busy="true" className="space-y-3"><div className="skeleton h-16 w-full" /><div className="skeleton h-24 w-full" /><span className="sr-only">Wczytuję wolne terminy…</span></div>;
  if (st.status === "error") return <p role="alert" className="rounded-md bg-warn-soft p-4 font-semibold text-warn">Nie udało się wczytać terminów. Odśwież stronę i spróbuj ponownie.</p>;
  if (!days.length) return <p className="rounded-md bg-warn-soft p-4 font-semibold text-warn" data-testid="no-slots">Brak wolnych terminów w najbliższych 3 tygodniach. Wybierz inną usługę lub formę spotkania.</p>;

  const today = DateTime.now().setZone(zone).toISODate();
  const list = days.find(([k]) => k === day)?.[1] ?? [];
  return (
    <div data-testid="slot-picker">
      <div role="tablist" aria-label="Dzień" className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-2">
        {days.map(([k, v]) => {
          const d = DateTime.fromISO(k, { zone }).setLocale("pl");
          const on = k === day;
          return (
            <button key={k} type="button" role="tab" aria-selected={on} onClick={() => setDay(k)} data-testid="day"
              className={`flex min-h-[64px] min-w-[76px] shrink-0 flex-col items-center justify-center rounded-lg border px-3 text-center ${on ? "border-accent bg-soft text-accent-strong" : "border-line-strong bg-surface hover:border-ink"}`}>
              <span className="text-[12.5px] font-semibold uppercase tracking-wide">{k === today ? "dziś" : d.toFormat("ccc")}</span>
              <span className="text-[16px] font-bold leading-tight">{d.toFormat("d MMM")}</span>
              <span className="text-[11.5px] text-muted">{v.length} {v.length === 1 ? "termin" : "term."}</span>
            </button>
          );
        })}
      </div>
      <div role="radiogroup" aria-label="Godzina" className="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-4 md:grid-cols-5">
        {list.map((s) => {
          const on = s.id === value;
          return (
            <button key={s.id} type="button" role="radio" aria-checked={on} onClick={() => onChange(s)} data-testid="time" data-slot={s.id}
              className={`min-h-11 rounded-full border text-[15px] font-semibold ${on ? "border-accent bg-accent text-white" : "border-line-strong bg-surface hover:border-accent"}`}>
              {DateTime.fromISO(s.start, { zone }).toFormat("HH:mm")}
            </button>
          );
        })}
      </div>
      <p className="mt-3 text-[13px] text-faint">Godziny w Twojej strefie czasowej ({zone}).</p>
    </div>
  );
}
