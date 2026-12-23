import { DateTime } from "luxon";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Slot } from "../../src/domain/availability/slots";
import {
  BookingError, type CreateBookingInput, cancelByToken, createBooking, getBookingByToken, nextSlots, rescheduleByToken, setBookingStatusByOwner,
} from "../../src/domain/booking/bookings";
import { closePool, pool } from "../../src/lib/db";
import { cleanupTestData, consultationOf, expertBySlug, testEmail, uniq } from "./helpers";

const NOW = new Date();
let expert: { id: string; userId: string | null };
let other: { id: string; userId: string | null };
let service: { id: string; durationMin: number; mode: "online" | "in_person" | "both" };
/** Niezależne bloki wolnych terminów — każdy test bierze własny, żeby nie zależeć od kolejności. */
let days: Slot[][];
let dayIx = 0;
const freshDay = (): Slot[] => {
  const d = days[dayIx++];
  if (!d) throw new Error("Za mało dni z wolnymi terminami w danych demonstracyjnych");
  return d;
};

const input = (slot: Slot, over: Partial<CreateBookingInput> = {}): CreateBookingInput => ({
  expertId: expert.id, serviceId: service.id, start: slot.start.toISOString(), mode: "online", name: "Klient Testowy", email: testEmail("booking"),
  note: "Notatka testowa", source: "catalog", idempotencyKey: `test-${uniq()}`, ...over,
});
const available = async (): Promise<number[]> => (await nextSlots(expert.id, service, NOW, { days: 21, mode: "online" })).map((s) => s.start.getTime());
const rowsFor = async (key: string) => (await pool().query(`SELECT id, status FROM bookings WHERE idempotency_key = $1`, [key])).rows;
const rejection = async (p: Promise<unknown>): Promise<BookingError> => {
  try {
    await p;
  } catch (e) {
    expect(e).toBeInstanceOf(BookingError);
    return e as BookingError;
  }
  throw new Error("Oczekiwano BookingError, a operacja się powiodła");
};

beforeAll(async () => {
  await cleanupTestData();
  expert = await expertBySlug("tomasz-wierzbicki");
  other = await expertBySlug("anna-malinowska");
  service = await consultationOf(expert.id);
  const all = await nextSlots(expert.id, service, NOW, { days: 21, mode: "online" });
  // Bloki: przedpołudnie i popołudnie każdego dnia (w strefie eksperta) — rezerwacje z różnych bloków nie kolidują nawet z buforem.
  const blocks = new Map<string, Slot[]>();
  for (const s of all) {
    if (s.start.getTime() < NOW.getTime() + 36 * 3_600_000) continue;
    const local = DateTime.fromJSDate(s.start, { zone: "Europe/Warsaw" });
    if (local.hour === 12) continue;
    const k = `${local.toISODate()}-${local.hour < 12 ? "am" : "pm"}`;
    blocks.set(k, [...(blocks.get(k) ?? []), s]);
  }
  days = [...blocks.values()].filter((d) => d.length >= 5);
  expect(days.length).toBeGreaterThanOrEqual(15);
});

afterAll(async () => {
  await cleanupTestData();
  await closePool();
});

describe("createBooking", () => {
  it("ścieżka podstawowa: potwierdzona rezerwacja, token zarządzania, termin znika z dostępnych", async () => {
    const [slot] = freshDay();
    const inp = input(slot);
    const r = await createBooking(inp, NOW);
    expect(r.replay).toBe(false);
    expect(r.manageToken).toMatch(/^[A-Za-z0-9_-]{20,100}$/);
    expect(r.booking).toMatchObject({ status: "confirmed", expert_id: expert.id, service_id: service.id, mode: "online", client_name: "Klient Testowy", client_email: inp.email, source: "catalog" });
    expect(r.booking.starts_at.getTime()).toBe(slot.start.getTime());
    expect(r.booking.ends_at.getTime()).toBe(slot.start.getTime() + service.durationMin * 60_000);
    expect(r.booking.code).toMatch(/\S{4,}/);
    expect(await available()).not.toContain(slot.start.getTime());

    const found = await getBookingByToken(r.manageToken!, NOW);
    expect(found?.booking.id).toBe(r.booking.id);
    expect(found?.expired).toBe(false);
    // Token jest przechowywany wyłącznie jako skrót.
    const raw = await pool().query<{ t: string }>(`SELECT b::text AS t FROM bookings b WHERE id = $1`, [r.booking.id]);
    expect(raw.rows[0].t).not.toContain(r.manageToken!);
    // Potwierdzenie trafia do lokalnej skrzynki z linkiem do zarządzania.
    const mail = await pool().query<{ body_text: string }>(`SELECT body_text FROM email_outbox WHERE to_email = $1 AND kind = 'booking_confirmed'`, [inp.email]);
    expect(mail.rows).toHaveLength(1);
    expect(mail.rows[0].body_text).toContain(`/rezerwacja/${r.manageToken}`);
  });

  it("odrzuca niepoprawne dane wejściowe", async () => {
    const [slot] = freshDay();
    for (const bad of [{ name: " " }, { email: "to-nie-email" }, { start: "kiedyś" }, { idempotencyKey: "x" }] as Partial<CreateBookingInput>[]) {
      const e = await rejection(createBooking(input(slot, bad), NOW));
      expect(e.code, JSON.stringify(bad)).toBe("invalid");
      expect(e.status).toBe(400);
    }
    expect(await available()).toContain(slot.start.getTime());
  });

  it("termin spoza siatki dostępności → slot_taken z alternatywami", async () => {
    const [slot] = freshDay();
    const e = await rejection(createBooking(input(slot, { start: new Date(slot.start.getTime() + 7 * 60_000).toISOString() }), NOW));
    expect(e.code).toBe("slot_taken");
    expect(e.alternatives.length).toBeGreaterThan(0);
  });

  it("nie przyjmuje rezerwacji dla szkicu ani dla usługi innego eksperta", async () => {
    const [slot] = freshDay();
    const draft = await expertBySlug("natalia-wrona");
    expect((await rejection(createBooking(input(slot, { expertId: draft.id }), NOW))).code).toBe("not_found");
    const foreign = await consultationOf(other.id);
    expect((await rejection(createBooking(input(slot, { serviceId: foreign.id }), NOW))).code).toBe("not_found");
  });

  it("dwie równoczesne rezerwacje tego samego terminu → dokładnie jedna się udaje, druga dostaje slot_taken z alternatywami", async () => {
    const [slot] = freshDay();
    const a = input(slot), b = input(slot);
    const settled = await Promise.allSettled([createBooking(a, NOW), createBooking(b, NOW)]);
    const ok = settled.filter((s) => s.status === "fulfilled");
    const failed = settled.filter((s) => s.status === "rejected") as PromiseRejectedResult[];
    expect(ok).toHaveLength(1);
    expect(failed).toHaveLength(1);
    const err = failed[0].reason as BookingError;
    expect(err).toBeInstanceOf(BookingError);
    expect(err.code).toBe("slot_taken");
    expect(err.status).toBe(409);
    expect(err.alternatives.length).toBeGreaterThan(0);
    const free = await available();
    for (const alt of err.alternatives) {
      expect(new Date(alt.start).getTime()).not.toBe(slot.start.getTime());
      expect(free).toContain(new Date(alt.start).getTime());
    }
    const rows = await pool().query(`SELECT id FROM bookings WHERE expert_id = $1 AND starts_at = $2 AND status = 'confirmed'`, [expert.id, slot.start]);
    expect(rows.rows).toHaveLength(1);
  });

  it("pięć równoczesnych prób na ten sam termin → nadal jedna rezerwacja", async () => {
    const [slot] = freshDay();
    const settled = await Promise.allSettled(Array.from({ length: 5 }, () => createBooking(input(slot), NOW)));
    expect(settled.filter((s) => s.status === "fulfilled")).toHaveLength(1);
    for (const s of settled) if (s.status === "rejected") expect((s.reason as BookingError).code).toBe("slot_taken");
  });

  it("nakładający się termin (z buforem) także jest odrzucany", async () => {
    const day = freshDay();
    await createBooking(input(day[0]), NOW);
    const overlapping = day.find((s) => s.start.getTime() > day[0].start.getTime() && s.start.getTime() < day[0].end.getTime());
    expect(overlapping).toBeDefined();
    expect((await rejection(createBooking(input(overlapping!), NOW))).code).toBe("slot_taken");
  });

  it("ten sam klucz idempotencji → odtworzenie tej samej rezerwacji, jeden wiersz, bez nowego tokenu", async () => {
    const [slot] = freshDay();
    const inp = input(slot);
    const first = await createBooking(inp, NOW);
    const again = await createBooking(inp, NOW);
    expect(again.replay).toBe(true);
    expect(again.manageToken).toBeNull();
    expect(again.booking.id).toBe(first.booking.id);
    expect(await rowsFor(inp.idempotencyKey)).toHaveLength(1);
    const mails = await pool().query(`SELECT 1 FROM email_outbox WHERE to_email = $1 AND kind = 'booking_confirmed'`, [inp.email]);
    expect(mails.rows).toHaveLength(1);
  });

  it("równoczesne wysłanie tego samego żądania (podwójne kliknięcie) → jeden wiersz, żadnego błędu", async () => {
    const [slot] = freshDay();
    const inp = input(slot);
    const [a, b] = await Promise.all([createBooking(inp, NOW), createBooking(inp, NOW)]);
    expect(a.booking.id).toBe(b.booking.id);
    expect([a.replay, b.replay].sort()).toEqual([false, true]);
    expect(await rowsFor(inp.idempotencyKey)).toHaveLength(1);
  });
});

describe("zarządzanie rezerwacją przez token", () => {
  it("cancelByToken zwalnia termin i pozwala zarezerwować go ponownie", async () => {
    const [slot] = freshDay();
    const r = await createBooking(input(slot), NOW);
    expect(await available()).not.toContain(slot.start.getTime());
    const cancelled = await cancelByToken(r.manageToken!, NOW);
    expect(cancelled.status).toBe("cancelled");
    expect(cancelled.cancelled_at).not.toBeNull();
    expect(await available()).toContain(slot.start.getTime());
    // Ponowne odwołanie jest bezpieczne (idempotentne).
    expect((await cancelByToken(r.manageToken!, NOW)).status).toBe("cancelled");
    const again = await createBooking(input(slot), NOW);
    expect(again.booking.status).toBe("confirmed");
  });

  it("rescheduleByToken przenosi rezerwację: stary termin wolny, nowy zajęty, ten sam wiersz", async () => {
    const day = freshDay();
    const from = day[0], to = day[day.length - 1];
    const r = await createBooking(input(from), NOW);
    const moved = await rescheduleByToken(r.manageToken!, to.start.toISOString(), NOW);
    expect(moved.id).toBe(r.booking.id);
    expect(moved.status).toBe("confirmed");
    expect(moved.starts_at.getTime()).toBe(to.start.getTime());
    expect(moved.manage_token_expires_at.getTime()).toBe(to.start.getTime());
    const free = await available();
    expect(free).toContain(from.start.getTime());
    expect(free).not.toContain(to.start.getTime());
    // Token działa nadal po zmianie terminu.
    expect((await getBookingByToken(r.manageToken!, NOW))?.booking.starts_at.getTime()).toBe(to.start.getTime());
  });

  it("zmiana na zajęty termin → slot_taken, a rezerwacja zostaje bez zmian", async () => {
    const day = freshDay();
    const mine = await createBooking(input(day[0]), NOW);
    const taken = day[day.length - 1];
    await createBooking(input(taken), NOW);
    const e = await rejection(rescheduleByToken(mine.manageToken!, taken.start.toISOString(), NOW));
    expect(e.code).toBe("slot_taken");
    expect(e.alternatives.length).toBeGreaterThan(0);
    const after = await getBookingByToken(mine.manageToken!, NOW);
    expect(after?.booking.status).toBe("confirmed");
    expect(after?.booking.starts_at.getTime()).toBe(day[0].start.getTime());
  });

  it("odwołanej rezerwacji nie da się przenieść", async () => {
    const day = freshDay();
    const r = await createBooking(input(day[0]), NOW);
    await cancelByToken(r.manageToken!, NOW);
    expect((await rejection(rescheduleByToken(r.manageToken!, day[2].start.toISOString(), NOW))).code).toBe("invalid");
  });

  it("token wygasa z rozpoczęciem spotkania; nieznany token → not_found", async () => {
    const [slot] = freshDay();
    const r = await createBooking(input(slot), NOW);
    const after = new Date(slot.start.getTime() + 1000);
    expect((await getBookingByToken(r.manageToken!, after))?.expired).toBe(true);
    const c = await rejection(cancelByToken(r.manageToken!, after));
    expect(c.code).toBe("expired");
    expect(c.status).toBe(410);
    expect((await rejection(rescheduleByToken(r.manageToken!, slot.start.toISOString(), after))).code).toBe("expired");
    expect((await getBookingByToken(r.manageToken!, NOW))?.booking.status).toBe("confirmed");

    expect((await rejection(cancelByToken("nieistniejacy-token-0123456789abcdef", NOW))).code).toBe("not_found");
    expect(await getBookingByToken("krótki", NOW)).toBeNull();
    expect(await getBookingByToken("'; DROP TABLE bookings; --", NOW)).toBeNull();
  });
});

describe("setBookingStatusByOwner", () => {
  it("inny użytkownik nie zmieni statusu cudzej rezerwacji; właściciel może", async () => {
    const [slot] = freshDay();
    const r = await createBooking(input(slot), NOW);
    expect(expert.userId).toBeTruthy();
    expect(other.userId).toBeTruthy();

    const e = await rejection(setBookingStatusByOwner({ userId: other.userId! }, r.booking.id, "cancelled", NOW));
    expect(e.code).toBe("forbidden");
    expect(e.status).toBe(403);
    expect((await getBookingByToken(r.manageToken!, NOW))?.booking.status).toBe("confirmed");

    // Spotkanie, które się jeszcze nie odbyło, nie może być „zrealizowane”.
    expect((await rejection(setBookingStatusByOwner({ userId: expert.userId! }, r.booking.id, "completed", NOW))).code).toBe("invalid");
    const done = await setBookingStatusByOwner({ userId: expert.userId! }, r.booking.id, "cancelled", NOW);
    expect(done.status).toBe("cancelled");
    expect(await available()).toContain(slot.start.getTime());
  });

  it("nieznana rezerwacja → not_found", async () => {
    const e = await rejection(setBookingStatusByOwner({ userId: expert.userId! }, "00000000-0000-4000-8000-000000000000", "cancelled", NOW));
    expect(e.code).toBe("not_found");
  });
});
