import { DateTime } from "luxon";
import { type Db, pool, q } from "../../lib/db";

export type Mode = "online" | "in_person";
export type ModeSetting = Mode | "both";

export type AvailabilityData = {
  timezone: string;
  bufferBeforeMin: number;
  bufferAfterMin: number;
  minNoticeHours: number;
  horizonDays: number;
  offersOnline: boolean;
  offersInPerson: boolean;
  rules: { weekday: number; startMin: number; endMin: number; mode: ModeSetting }[];
  exceptions: { day: string; closed: boolean; startMin: number | null; endMin: number | null; mode: ModeSetting }[];
  /** Zajęte przedziały: bloki rezerwacji (z buforami) i zajętość z zewnętrznego kalendarza. */
  busy: { start: number; end: number; padded: boolean }[];
};

export type Slot = { start: Date; end: Date; modes: Mode[] };

export const SLOT_STEP_MIN = 30;

const modesOf = (m: ModeSetting): Mode[] => (m === "both" ? ["online", "in_person"] : [m]);

/**
 * Wylicza wolne terminy. Reguły tygodniowe i wyjątki są w lokalnej strefie eksperta (IANA), wynik w UTC.
 * Uwzględnia: czas trwania usługi, bufory, minimalne wyprzedzenie, horyzont, zajęte przedziały i zmianę czasu.
 */
export function computeSlots(
  data: AvailabilityData,
  service: { durationMin: number; mode: ModeSetting },
  opts: { from: Date; to: Date; now: Date; mode?: Mode | null; limit?: number },
): Slot[] {
  const zone = data.timezone;
  const earliest = Math.max(opts.from.getTime(), opts.now.getTime() + data.minNoticeHours * 3_600_000);
  const latest = Math.min(opts.to.getTime(), opts.now.getTime() + data.horizonDays * 86_400_000);
  if (latest <= earliest) return [];
  const expertModes: Mode[] = [...(data.offersOnline ? (["online"] as const) : []), ...(data.offersInPerson ? (["in_person"] as const) : [])];
  const serviceModes = modesOf(service.mode).filter((m) => expertModes.includes(m));
  if (!serviceModes.length) return [];

  const out = new Map<number, Slot>();
  let day = DateTime.fromMillis(earliest, { zone }).startOf("day");
  const lastDay = DateTime.fromMillis(latest, { zone }).startOf("day");
  const exByDay = new Map<string, AvailabilityData["exceptions"]>();
  for (const e of data.exceptions) exByDay.set(e.day, [...(exByDay.get(e.day) ?? []), e]);

  while (day <= lastDay) {
    const iso = day.toISODate()!;
    const ex = exByDay.get(iso);
    let windows: { startMin: number; endMin: number; mode: ModeSetting }[];
    if (ex) windows = ex.filter((e) => !e.closed && e.startMin != null && e.endMin != null).map((e) => ({ startMin: e.startMin!, endMin: e.endMin!, mode: e.mode }));
    else windows = data.rules.filter((r) => r.weekday === day.weekday);

    // Zwykły dzień: jedna konwersja strefy na dzień, a godziny to proste dodawanie minut.
    // Dzień zmiany czasu (inne przesunięcie na początku i końcu doby) liczymy dokładnie, godzina po godzinie.
    const dayStart = day.toMillis();
    const plainDay = day.offset === day.plus({ days: 1 }).offset;
    for (const w of windows) {
      const modes = modesOf(w.mode).filter((m) => serviceModes.includes(m) && (!opts.mode || m === opts.mode));
      if (!modes.length) continue;
      for (let m = w.startMin; m + service.durationMin <= w.endMin; m += SLOT_STEP_MIN) {
        let s: number;
        if (plainDay) s = dayStart + m * 60_000;
        else {
          const start = day.set({ hour: Math.floor(m / 60), minute: m % 60 });
          // Godzina nieistniejąca w dniu zmiany czasu (luxon przesuwa ją do przodu) — pomijamy.
          if (start.hour !== Math.floor(m / 60) || start.minute !== m % 60) continue;
          s = start.toMillis();
        }
        const e = s + service.durationMin * 60_000;
        if (s < earliest || s > latest) continue;
        const bs = s - data.bufferBeforeMin * 60_000;
        const be = e + data.bufferAfterMin * 60_000;
        if (data.busy.some((b) => b.start < be && b.end > bs)) continue;
        const prev = out.get(s);
        if (prev) prev.modes = [...new Set([...prev.modes, ...modes])];
        else out.set(s, { start: new Date(s), end: new Date(e), modes });
      }
    }
    day = day.plus({ days: 1 });
  }
  const slots = [...out.values()].sort((a, b) => a.start.getTime() - b.start.getTime());
  return opts.limit ? slots.slice(0, opts.limit) : slots;
}

/** Pobiera dane dostępności dla wielu ekspertów jednym zestawem zapytań. */
export async function loadAvailability(expertIds: string[], from: Date, to: Date, db: Db = pool()): Promise<Map<string, AvailabilityData>> {
  const out = new Map<string, AvailabilityData>();
  if (!expertIds.length) return out;
  // Zapytania po kolei: `db` bywa klientem transakcji, a jedno połączenie nie obsługuje zapytań równoległych.
  const experts = await q<{ id: string; timezone: string; buffer_before_min: number; buffer_after_min: number; min_notice_hours: number; horizon_days: number; offers_online: boolean; offers_in_person: boolean }>(
      `SELECT id, timezone, buffer_before_min, buffer_after_min, min_notice_hours, horizon_days, offers_online, offers_in_person FROM experts WHERE id = ANY($1)`, [expertIds], db);
  const rules = await q<{ expert_id: string; weekday: number; start_min: number; end_min: number; mode: ModeSetting }>(
      `SELECT expert_id, weekday, start_min, end_min, mode FROM availability_rules WHERE expert_id = ANY($1) ORDER BY weekday, start_min`, [expertIds], db);
  const exceptions = await q<{ expert_id: string; day: string; closed: boolean; start_min: number | null; end_min: number | null; mode: ModeSetting }>(
      `SELECT expert_id, day, closed, start_min, end_min, mode FROM availability_exceptions WHERE expert_id = ANY($1) AND day BETWEEN ($2::timestamptz - interval '2 days')::date AND ($3::timestamptz + interval '2 days')::date`, [expertIds, from, to], db);
  const bookings = await q<{ expert_id: string; block_start: Date; block_end: Date }>(
      `SELECT expert_id, block_start, block_end FROM bookings WHERE expert_id = ANY($1) AND status IN ('confirmed','completed') AND block_end > $2 AND block_start < $3`, [expertIds, from, to], db);
  const busy = await q<{ expert_id: string; starts_at: Date; ends_at: Date }>(
      `SELECT expert_id, starts_at, ends_at FROM busy_intervals WHERE expert_id = ANY($1) AND ends_at > $2 AND starts_at < $3`, [expertIds, from, to], db);
  for (const e of experts) {
    out.set(e.id, {
      timezone: e.timezone, bufferBeforeMin: e.buffer_before_min, bufferAfterMin: e.buffer_after_min,
      minNoticeHours: e.min_notice_hours, horizonDays: e.horizon_days, offersOnline: e.offers_online, offersInPerson: e.offers_in_person,
      rules: [], exceptions: [], busy: [],
    });
  }
  for (const r of rules) out.get(r.expert_id)?.rules.push({ weekday: r.weekday, startMin: r.start_min, endMin: r.end_min, mode: r.mode });
  for (const x of exceptions) out.get(x.expert_id)?.exceptions.push({ day: x.day, closed: x.closed, startMin: x.start_min, endMin: x.end_min, mode: x.mode });
  for (const b of bookings) out.get(b.expert_id)?.busy.push({ start: b.block_start.getTime(), end: b.block_end.getTime(), padded: true });
  for (const b of busy) out.get(b.expert_id)?.busy.push({ start: b.starts_at.getTime(), end: b.ends_at.getTime(), padded: false });
  return out;
}

export const slotId = (start: Date): string => `t${Math.floor(start.getTime() / 1000)}`;
export function parseSlotId(id: string): Date | null {
  const m = /^t(\d{9,11})$/.exec(id);
  return m ? new Date(Number(m[1]) * 1000) : null;
}
