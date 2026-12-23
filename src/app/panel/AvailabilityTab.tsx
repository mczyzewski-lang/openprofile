"use client";
import { CalendarDays, Plus, Trash2 } from "lucide-react";
import { DateTime } from "luxon";
import { useId, useState } from "react";
import type { OwnExpert } from "@/domain/profiles/owner";
import { Check, FeedbackLine, MODE_LABEL, Section, capitalize, endToMin, minToTime, timeToMin, useAction, usePanel } from "./shared";

type Mode = "online" | "in_person" | "both";
type Range = { key: number; start: string; end: string; mode: Mode };
const DAYS = ["Poniedziałek", "Wtorek", "Środa", "Czwartek", "Piątek", "Sobota", "Niedziela"];
let seq = 0;

const fromRules = (rules: OwnExpert["rules"]): Range[][] =>
  DAYS.map((_, i) => rules.filter((r) => r.weekday === i + 1).map((r) => ({ key: ++seq, start: minToTime(r.startMin), end: minToTime(r.endMin), mode: r.mode })));

const timeCls = "field !min-h-11 !w-[118px] !px-3 tabular-nums";

function WeeklyHours() {
  const { expert, call } = usePanel();
  const [days, setDays] = useState<Range[][]>(() => fromRules(expert.rules));
  const [localErr, setLocalErr] = useState("");
  const act = useAction();

  const update = (di: number, fn: (list: Range[]) => Range[]) => {
    setDays((p) => p.map((list, i) => (i === di ? fn(list) : list)));
    act.setFb(null);
    setLocalErr("");
  };
  const add = (di: number) => update(di, (list) => {
    const last = list[list.length - 1];
    const lastEnd = last ? endToMin(last.end) ?? 540 : 540;
    const start = last ? Math.min(lastEnd + 60, 1380) : 540;
    return [...list, { key: ++seq, start: minToTime(start), end: minToTime(Math.min(start + (last ? 120 : 480), 1440)), mode: last?.mode ?? "both" }];
  });

  async function save() {
    setLocalErr("");
    const rules: { weekday: number; startMin: number; endMin: number; mode: Mode }[] = [];
    for (const [di, list] of days.entries()) {
      const parsed = list.map((r) => ({ s: timeToMin(r.start), e: endToMin(r.end), mode: r.mode })).sort((a, b) => (a.s ?? 0) - (b.s ?? 0));
      for (const [i, r] of parsed.entries()) {
        if (r.s == null || r.e == null) return setLocalErr(`${DAYS[di]}: uzupełnij godziny „od” i „do”.`);
        if (r.e <= r.s) return setLocalErr(`${DAYS[di]}: godzina „do” musi być późniejsza niż „od”.`);
        if (i > 0 && r.s < (parsed[i - 1].e ?? 0)) return setLocalErr(`${DAYS[di]}: przedziały nachodzą na siebie.`);
        rules.push({ weekday: di + 1, startMin: r.s, endMin: r.e, mode: r.mode });
      }
    }
    await act.run(() => call("rules.set", { rules }), rules.length ? "Zapisano godziny." : "Zapisano — nie masz teraz stałych godzin przyjęć.");
  }

  return (
    <Section id="dostepnosc-godziny" title="Godziny w tygodniu" intro={`Stałe godziny, w których przyjmujesz. Na ich podstawie pokazujemy klientom wolne terminy (strefa ${expert.timezone}).`}>
      <ul className="divide-y divide-line">
        {days.map((list, di) => (
          <li key={DAYS[di]} className="grid gap-x-6 gap-y-2 py-4 first:pt-0 md:grid-cols-[150px_1fr]">
            <p className="pt-2.5 text-[15.5px] font-bold">{DAYS[di]}</p>
            <div>
              {list.length === 0 && <p className="pb-1 pt-2.5 text-[15px] text-muted">Nie przyjmuję</p>}
              <ul className="space-y-3">
                {list.map((r, ri) => (
                  <li key={r.key}>
                    <fieldset className="flex flex-wrap items-end gap-x-2.5 gap-y-2">
                      <legend className="sr-only">{DAYS[di]}, przedział {ri + 1}</legend>
                      <label className="block">
                        <span className="hint mb-1 block">Od</span>
                        <input type="time" step={1800} className={timeCls} value={r.start} onChange={(e) => update(di, (l) => l.map((x) => (x.key === r.key ? { ...x, start: e.target.value } : x)))} />
                      </label>
                      <label className="block">
                        <span className="hint mb-1 block">Do</span>
                        <input type="time" step={1800} className={timeCls} value={r.end} onChange={(e) => update(di, (l) => l.map((x) => (x.key === r.key ? { ...x, end: e.target.value } : x)))} />
                      </label>
                      <label className="block min-w-0 flex-1 basis-[170px] sm:max-w-[220px]">
                        <span className="hint mb-1 block">Tryb</span>
                        <select className="field !min-h-11 !py-0" value={r.mode} onChange={(e) => update(di, (l) => l.map((x) => (x.key === r.key ? { ...x, mode: e.target.value as Mode } : x)))}>
                          <option value="both">{MODE_LABEL.both}</option>
                          <option value="online">{MODE_LABEL.online}</option>
                          <option value="in_person">{MODE_LABEL.in_person}</option>
                        </select>
                      </label>
                      <button type="button" aria-label={`Usuń przedział ${r.start}–${r.end}, ${DAYS[di]}`} className="flex h-11 w-11 flex-none items-center justify-center !rounded-full text-muted hover:bg-danger-soft hover:text-danger" onClick={() => update(di, (l) => l.filter((x) => x.key !== r.key))}>
                        <Trash2 size={18} aria-hidden />
                      </button>
                    </fieldset>
                  </li>
                ))}
              </ul>
              <button type="button" className="btn btn-quiet -ml-3 mt-1.5 text-[14.5px]" onClick={() => add(di)}>
                <Plus size={16} aria-hidden /> Dodaj przedział<span className="sr-only">: {DAYS[di]}</span>
              </button>
            </div>
          </li>
        ))}
      </ul>
      {localErr && <p role="alert" className="mt-2 rounded-[14px] bg-danger-soft px-4 py-3 text-[14.5px] font-semibold text-danger">{localErr}</p>}
      <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-line pt-5">
        <button type="button" data-testid="panel-save-rules" className="btn btn-primary" disabled={act.busy} onClick={() => void save()}>{act.busy ? "Zapisywanie…" : "Zapisz godziny"}</button>
        <FeedbackLine fb={act.fb} />
      </div>
    </Section>
  );
}

const BUFFERS = [0, 5, 10, 15, 20, 30, 45, 60];

function Buffers() {
  const { expert, call } = usePanel();
  const [before, setBefore] = useState(expert.bufferBeforeMin);
  const [after, setAfter] = useState(expert.bufferAfterMin);
  const [notice, setNotice] = useState(String(expert.minNoticeHours));
  const act = useAction();
  const id = useId();
  const opts = (current: number) => [...new Set([...BUFFERS, current])].sort((a, b) => a - b);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    const n = Number(notice);
    if (notice.trim() === "" || !Number.isInteger(n) || n < 0 || n > 720) return act.setFb({ kind: "err", text: "Minimalne wyprzedzenie podaj w pełnych godzinach, od 0 do 720." });
    await act.run(() => call("profile.update", { patch: { bufferBeforeMin: before, bufferAfterMin: after, minNoticeHours: n } }), "Zapisano ustawienia.");
  }

  return (
    <Section id="dostepnosc-bufory" title="Przerwy i wyprzedzenie" intro="Bufor to czas wolny, który zostawiamy przed spotkaniem i po nim. Wyprzedzenie chroni przed rezerwacją „na ostatnią chwilę”.">
      <form onSubmit={(e) => void save(e)} noValidate>
        <div className="grid gap-4 sm:grid-cols-3">
          <div>
            <label className="label" htmlFor={`${id}-b`}>Bufor przed spotkaniem</label>
            <select id={`${id}-b`} className="field" value={before} onChange={(e) => setBefore(Number(e.target.value))}>
              {opts(expert.bufferBeforeMin).map((m) => <option key={m} value={m}>{m === 0 ? "Bez bufora" : `${m} min`}</option>)}
            </select>
          </div>
          <div>
            <label className="label" htmlFor={`${id}-a`}>Bufor po spotkaniu</label>
            <select id={`${id}-a`} className="field" value={after} onChange={(e) => setAfter(Number(e.target.value))}>
              {opts(expert.bufferAfterMin).map((m) => <option key={m} value={m}>{m === 0 ? "Bez bufora" : `${m} min`}</option>)}
            </select>
          </div>
          <div>
            <label className="label" htmlFor={`${id}-n`}>Minimalne wyprzedzenie (godz.)</label>
            <input id={`${id}-n`} className="field" type="number" inputMode="numeric" min={0} max={720} step={1} value={notice} onChange={(e) => setNotice(e.target.value)} />
          </div>
        </div>
        <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-2">
          <button type="submit" className="btn btn-secondary" disabled={act.busy}>{act.busy ? "Zapisywanie…" : "Zapisz ustawienia"}</button>
          <FeedbackLine fb={act.fb} />
        </div>
      </form>
    </Section>
  );
}

function Exceptions() {
  const { expert, call, data } = usePanel();
  const [day, setDay] = useState("");
  const [closed, setClosed] = useState(true);
  const [start, setStart] = useState("09:00");
  const [end, setEnd] = useState("13:00");
  const [note, setNote] = useState("");
  const act = useAction();
  const id = useId();
  const today = DateTime.fromISO(data.now, { zone: expert.timezone }).toISODate() ?? undefined;

  async function add(e: React.FormEvent) {
    e.preventDefault();
    if (!day) return act.setFb({ kind: "err", text: "Wybierz dzień." });
    const s = timeToMin(start), en = endToMin(end);
    if (!closed && (s == null || en == null || en <= s)) return act.setFb({ kind: "err", text: "Godzina „do” musi być późniejsza niż „od”." });
    const r = await act.run(() => call("exception.add", { exception: { day, closed, startMin: closed ? null : s, endMin: closed ? null : en, note } }), "Dodano wyjątek.");
    if (r.ok) {
      setDay("");
      setNote("");
    }
  }

  return (
    <Section id="dostepnosc-wyjatki" title="Wyjątki" intro="Pojedyncze dni, w których nie przyjmujesz albo przyjmujesz w innych godzinach niż zwykle — np. urlop lub dodatkowy dyżur.">
      {expert.exceptions.length === 0 ? (
        <p className="text-[15.5px] text-muted">Nie masz żadnych wyjątków. Obowiązują godziny z tygodnia.</p>
      ) : (
        <ul className="divide-y divide-line">
          {expert.exceptions.map((x) => {
            const label = capitalize(DateTime.fromISO(String(x.day).slice(0, 10)).setLocale("pl").toFormat("cccc, d LLLL yyyy"));
            return (
              <li key={x.id} className="flex items-center justify-between gap-3 py-3 first:pt-0">
                <div className="min-w-0">
                  <p className="text-[15.5px] font-semibold">{label}</p>
                  <p className="text-[14.5px] text-muted">
                    {x.closed || x.startMin == null || x.endMin == null ? "Zamknięte" : `${minToTime(x.startMin)}–${minToTime(x.endMin)}`}
                    {x.note ? ` · ${x.note}` : ""}
                  </p>
                </div>
                <button type="button" disabled={act.busy} className="btn px-3 text-danger hover:bg-danger-soft" onClick={() => void act.run(() => call("exception.delete", { exceptionId: x.id }), "Usunięto wyjątek.")}>
                  Usuń<span className="sr-only">: {label}</span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
      <form onSubmit={(e) => void add(e)} noValidate className="mt-5 rounded-[18px] bg-bg p-5">
        <h3 className="text-[16px] font-bold">Dodaj wyjątek</h3>
        <div className="mt-3 grid gap-4 sm:grid-cols-2">
          <div>
            <label className="label" htmlFor={`${id}-day`}>Dzień</label>
            <input id={`${id}-day`} type="date" className="field" min={today} value={day} onChange={(e) => setDay(e.target.value)} />
          </div>
          <div className="sm:pt-[26px]">
            <Check checked={closed} onChange={setClosed} label="Zamknięte przez cały dzień" />
          </div>
          {!closed && (
            <div className="flex flex-wrap gap-3 sm:col-span-2">
              <label className="block"><span className="label">Od</span><input type="time" step={1800} className={timeCls} value={start} onChange={(e) => setStart(e.target.value)} /></label>
              <label className="block"><span className="label">Do</span><input type="time" step={1800} className={timeCls} value={end} onChange={(e) => setEnd(e.target.value)} /></label>
            </div>
          )}
          <div className="sm:col-span-2">
            <label className="label" htmlFor={`${id}-note`}>Notatka <span className="font-normal text-muted">(opcjonalnie, tylko dla Ciebie)</span></label>
            <input id={`${id}-note`} className="field" maxLength={120} value={note} onChange={(e) => setNote(e.target.value)} placeholder="np. urlop" />
          </div>
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2">
          <button type="submit" className="btn btn-secondary" disabled={act.busy}>Dodaj wyjątek</button>
          <FeedbackLine fb={act.fb} />
        </div>
      </form>
    </Section>
  );
}

function GoogleCalendar() {
  const { data, expert } = usePanel();
  const c = data.calendar;
  let body: React.ReactNode;
  if (c.state === "connected") {
    body = (
      <>
        <p className="text-[15.5px]"><span className="font-bold text-accent">Połączono.</span>{" "}
          {c.lastSyncedAt
            ? `Ostatnia synchronizacja: ${DateTime.fromISO(c.lastSyncedAt, { zone: expert.timezone }).setLocale("pl").toFormat("d LLLL yyyy, HH:mm")}.`
            : "Zajętość nie została jeszcze pobrana."}
        </p>
        <p className="mt-1.5 text-[14.5px] text-muted">Pobieramy wyłącznie informację, kiedy jesteś zajęty — bez tytułów, uczestników i treści wydarzeń.</p>
        {c.stale && (
          <p role="status" className="mt-3 rounded-[14px] bg-warn-soft px-4 py-3 text-[14.5px] font-semibold text-warn">
            Dane z kalendarza mogą być nieaktualne. Do czasu odświeżenia nie potwierdzamy rezerwacji automatycznie, jeśli nie uda się sprawdzić zajętości.
          </p>
        )}
      </>
    );
  } else if (c.state === "error") {
    body = <p role="status" className="rounded-[14px] bg-warn-soft px-4 py-3 text-[14.5px] font-semibold text-warn">Synchronizacja z Google Calendar nie działa: {c.message}. Terminy wyliczamy z Twoich godzin i rezerwacji w Open Profile.</p>;
  } else if (c.state === "not_connected") {
    body = <p className="text-[15.5px] text-muted">Kalendarz Google nie jest podłączony. Terminy wyliczamy z Twoich godzin i rezerwacji w Open Profile.</p>;
  } else {
    body = <p className="text-[15.5px] text-muted">Integracja z Google Calendar nie jest skonfigurowana w tym środowisku. Terminy wyliczamy z Twoich godzin i rezerwacji w Open Profile.</p>;
  }
  return (
    <Section id="dostepnosc-kalendarz" title="Kalendarz Google">
      <div className="flex items-start gap-3.5">
        <span className="flex h-11 w-11 flex-none items-center justify-center rounded-full bg-soft text-accent"><CalendarDays size={20} aria-hidden /></span>
        <div className="min-w-0 pt-0.5">{body}</div>
      </div>
    </Section>
  );
}

export function AvailabilityTab() {
  const { expert } = usePanel();
  return (
    <>
      {/* Klucz resetuje roboczą kopię siatki po zapisie lub zmianie danych z serwera. */}
      <WeeklyHours key={JSON.stringify(expert.rules)} />
      <Buffers key={`${expert.bufferBeforeMin}-${expert.bufferAfterMin}-${expert.minNoticeHours}`} />
      <Exceptions />
      <GoogleCalendar />
    </>
  );
}
