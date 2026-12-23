import { DateTime } from "luxon";
import type pg from "pg";
import { absoluteUrl, brand } from "../../config";
import { type Db, pool, q, q1, tx } from "../../lib/db";
import { bookingCode, hashToken, newToken } from "../../lib/ids";
import { ensureFreshCalendar } from "../adapters/calendar";
import { mailer } from "../adapters/mail";
import { computeSlots, loadAvailability, type Mode, type ModeSetting, type Slot } from "../availability/slots";
import { track } from "../events";

export type BookingSource = "catalog" | "direct_link" | "mcp" | "unknown";

export class BookingError extends Error {
  constructor(
    public code: "not_found" | "slot_taken" | "invalid" | "calendar_stale" | "expired" | "forbidden",
    message: string,
    public status: number,
    public alternatives: { start: string; end: string }[] = [],
  ) {
    super(message);
  }
}

export type BookingRow = {
  id: string; code: string; expert_id: string; service_id: string; starts_at: Date; ends_at: Date; mode: Mode;
  status: "confirmed" | "cancelled" | "completed" | "no_show"; client_name: string; client_email: string; client_note: string;
  client_timezone: string; service_name: string; price_minor: number | null; currency: string; source: BookingSource;
  created_at: Date; cancelled_at: Date | null; manage_token_expires_at: Date;
};

type ExpertLite = { id: string; slug: string; first_name: string; last_name: string; city: string; timezone: string; status: string; buffer_before_min: number; buffer_after_min: number; cancellation_policy: string };
type ServiceLite = { id: string; expert_id: string; name: string; duration_min: number; price_minor: number | null; currency: string; mode: ModeSetting; bookable: boolean; active: boolean };

export type CreateBookingInput = {
  expertId: string; serviceId: string; start: string; mode: Mode; name: string; email: string; note?: string;
  timezone?: string; source?: BookingSource; idempotencyKey: string; anonId?: string | null;
};

const EMAIL_RE = /^[^\s@]{1,64}@[^\s@]{1,190}\.[^\s@]{2,}$/;

export async function nextSlots(expertId: string, service: { durationMin: number; mode: ModeSetting }, now: Date, opts: { from?: Date; days?: number; mode?: Mode | null; limit?: number } = {}, db: Db = pool()): Promise<Slot[]> {
  const from = opts.from ?? now;
  const to = new Date(from.getTime() + (opts.days ?? 21) * 86_400_000);
  const data = (await loadAvailability([expertId], from, to, db)).get(expertId);
  if (!data) return [];
  return computeSlots(data, service, { from, to, now, mode: opts.mode, limit: opts.limit });
}

/**
 * Tworzy rezerwację. Transakcja + blokada doradcza na ekspercie + ponowne sprawdzenie dostępności,
 * a jako ostatnia linia obrony ograniczenie EXCLUDE w bazie. Klucz idempotencji chroni przed duplikatem.
 */
export async function createBooking(input: CreateBookingInput, now: Date): Promise<{ booking: BookingRow; manageToken: string | null; replay: boolean }> {
  const name = input.name.trim().slice(0, 120);
  const email = input.email.trim().toLowerCase().slice(0, 254);
  const note = (input.note ?? "").trim().slice(0, 500);
  const start = new Date(input.start);
  if (!name || name.length < 2) throw new BookingError("invalid", "Podaj imię.", 400);
  if (!EMAIL_RE.test(email)) throw new BookingError("invalid", "Podaj poprawny adres e-mail.", 400);
  if (Number.isNaN(start.getTime())) throw new BookingError("invalid", "Nieprawidłowy termin.", 400);
  if (!/^[A-Za-z0-9_-]{8,80}$/.test(input.idempotencyKey)) throw new BookingError("invalid", "Brak klucza idempotencji.", 400);
  const timezone = DateTime.local().setZone(input.timezone ?? brand.timezone).isValid ? input.timezone ?? brand.timezone : brand.timezone;
  const source: BookingSource = ["catalog", "direct_link", "mcp", "unknown"].includes(input.source ?? "") ? input.source! : "unknown";

  const { token, hash } = newToken();
  let result: { booking: BookingRow; replay: boolean; expert: ExpertLite };
  try {
    result = await tx(async (c) => {
      const expert = await q1<ExpertLite>(`SELECT id, slug, first_name, last_name, city, timezone, status, buffer_before_min, buffer_after_min, cancellation_policy FROM experts WHERE id = $1`, [input.expertId], c);
      if (!expert || expert.status !== "published") throw new BookingError("not_found", "Ten profil nie przyjmuje teraz rezerwacji.", 404);
      await c.query(`SELECT pg_advisory_xact_lock(hashtext($1))`, [expert.id]);

      const existing = await q1<BookingRow>(`SELECT * FROM bookings WHERE idempotency_key = $1`, [input.idempotencyKey], c);
      if (existing) return { booking: existing, replay: true, expert };

      const service = await q1<ServiceLite>(`SELECT id, expert_id, name, duration_min, price_minor, currency, mode, bookable, active FROM services WHERE id = $1`, [input.serviceId], c);
      if (!service || service.expert_id !== expert.id || !service.active || !service.bookable) throw new BookingError("not_found", "Ta usługa nie jest dostępna do rezerwacji.", 404);

      if (!(await ensureFreshCalendar(expert.id, now, c))) {
        throw new BookingError("calendar_stale", "Nie możemy teraz potwierdzić terminu — kalendarz specjalisty wymaga odświeżenia. Spróbuj ponownie za chwilę.", 503);
      }

      const svc = { durationMin: service.duration_min, mode: service.mode };
      const slots = await nextSlots(expert.id, svc, now, { from: new Date(start.getTime() - 60_000), days: 1, mode: input.mode }, c);
      const slot = slots.find((s) => s.start.getTime() === start.getTime());
      if (!slot) {
        const alt = await nextSlots(expert.id, svc, now, { mode: input.mode, limit: 3, from: new Date(Math.max(now.getTime(), start.getTime() - 86_400_000)) }, c);
        throw new BookingError("slot_taken", "Ten termin właśnie przestał być dostępny.", 409, alt.map((s) => ({ start: s.start.toISOString(), end: s.end.toISOString() })));
      }
      const end = slot.end;
      const row = await q1<BookingRow>(
        `INSERT INTO bookings (code, expert_id, service_id, starts_at, ends_at, block_start, block_end, mode, client_name, client_email, client_note, client_timezone,
           service_name, price_minor, currency, source, idempotency_key, manage_token_hash, manage_token_expires_at, created_at)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20) RETURNING *`,
        [bookingCode(), expert.id, service.id, start, end,
          new Date(start.getTime() - expert.buffer_before_min * 60_000), new Date(end.getTime() + expert.buffer_after_min * 60_000),
          input.mode, name, email, note, timezone, service.name, service.price_minor, service.currency, source, input.idempotencyKey, hash,
          // Link do zmiany/odwołania wygasa wraz z rozpoczęciem spotkania.
          start, now], c);
      return { booking: row!, replay: false, expert };
    });
  } catch (e) {
    const pgErr = e as pg.DatabaseError;
    if (pgErr.code === "23P01") {
      throw new BookingError("slot_taken", "Ten termin właśnie przestał być dostępny.", 409);
    }
    if (pgErr.code === "23505" && /idempotency/.test(pgErr.constraint ?? "")) {
      const existing = await q1<BookingRow>(`SELECT * FROM bookings WHERE idempotency_key = $1`, [input.idempotencyKey]);
      if (existing) return { booking: existing, manageToken: null, replay: true };
    }
    throw e;
  }
  if (result.replay) return { booking: result.booking, manageToken: null, replay: true };

  await sendBookingMails(result.booking, result.expert, token, "confirmed");
  await track("booking_confirmed", { anonId: input.anonId, expertId: result.expert.id, props: { source, mode: input.mode } });
  return { booking: result.booking, manageToken: token, replay: false };
}

export function placeLabel(mode: Mode, city: string): string {
  return mode === "online" ? "Online — link do rozmowy prześle specjalista" : `Na miejscu — ${city}`;
}

export function formatWhen(d: Date, timezone: string): string {
  return DateTime.fromJSDate(d, { zone: timezone }).setLocale("pl").toFormat("cccc, d LLLL yyyy 'o' HH:mm");
}

async function sendBookingMails(b: BookingRow, expert: ExpertLite, token: string | null, kind: "confirmed" | "cancelled" | "rescheduled"): Promise<void> {
  const expertName = `${expert.first_name} ${expert.last_name}`;
  const when = `${formatWhen(b.starts_at, b.client_timezone)} (${b.client_timezone})`;
  const subject = { confirmed: "Potwierdzenie rezerwacji", cancelled: "Rezerwacja odwołana", rescheduled: "Nowy termin rezerwacji" }[kind];
  const manage = token ? `\n\nZmiana terminu lub odwołanie (link ważny do rozpoczęcia spotkania):\n${absoluteUrl(`/rezerwacja/${token}`)}` : "";
  const price = b.price_minor == null ? "wycena indywidualna" : `${(b.price_minor / 100).toFixed(0)} ${b.currency}`;
  await mailer().send({
    to: b.client_email, kind: `booking_${kind}`, subject: `${subject}: ${expertName}, ${formatWhen(b.starts_at, b.client_timezone)}`,
    text: `Dzień dobry ${b.client_name},\n\n${kind === "cancelled" ? "Rezerwacja została odwołana." : "Twoja rezerwacja jest potwierdzona."}\n\nSpecjalista: ${expertName}\nUsługa: ${b.service_name}\nTermin: ${when}\nMiejsce: ${placeLabel(b.mode, expert.city)}\nCena: ${price}\nNumer: ${b.code}${manage}\n\n${expert.cancellation_policy}\n\n${brand.name}`,
  });
  const priv = await q1<{ contact_email: string | null }>(`SELECT contact_email FROM expert_private WHERE expert_id = $1`, [expert.id]);
  if (priv?.contact_email) {
    await mailer().send({
      to: priv.contact_email, kind: `expert_${kind}`, subject: `${subject}: ${b.client_name}, ${formatWhen(b.starts_at, expert.timezone)}`,
      text: `${subject}.\n\nKlient: ${b.client_name} (${b.client_email})\nUsługa: ${b.service_name}\nTermin: ${formatWhen(b.starts_at, expert.timezone)} (${expert.timezone})\nNumer: ${b.code}\n\nSzczegóły w panelu: ${absoluteUrl("/panel")}`,
    });
  }
}

export async function getBookingByToken(token: string, now: Date, db: Db = pool()): Promise<{ booking: BookingRow; expired: boolean } | null> {
  if (!/^[A-Za-z0-9_-]{20,100}$/.test(token)) return null;
  const b = await q1<BookingRow>(`SELECT * FROM bookings WHERE manage_token_hash = $1`, [hashToken(token)], db);
  if (!b) return null;
  return { booking: b, expired: b.manage_token_expires_at.getTime() <= now.getTime() };
}

async function expertLite(id: string, db: Db = pool()): Promise<ExpertLite> {
  return (await q1<ExpertLite>(`SELECT id, slug, first_name, last_name, city, timezone, status, buffer_before_min, buffer_after_min, cancellation_policy FROM experts WHERE id = $1`, [id], db))!;
}

/** Odwołanie przez klienta (token z e-maila). Zwalnia termin — ograniczenie EXCLUDE obejmuje tylko aktywne rezerwacje. */
export async function cancelByToken(token: string, now: Date): Promise<BookingRow> {
  const found = await getBookingByToken(token, now);
  if (!found) throw new BookingError("not_found", "Nie znaleźliśmy tej rezerwacji.", 404);
  if (found.expired) throw new BookingError("expired", "Link do zarządzania rezerwacją wygasł.", 410);
  if (found.booking.status !== "confirmed") return found.booking;
  const b = (await q1<BookingRow>(`UPDATE bookings SET status = 'cancelled', cancelled_at = $2 WHERE id = $1 AND status = 'confirmed' RETURNING *`, [found.booking.id, now]))!;
  await sendBookingMails(b, await expertLite(b.expert_id), null, "cancelled");
  return b;
}

export async function rescheduleByToken(token: string, newStart: string, now: Date): Promise<BookingRow> {
  const found = await getBookingByToken(token, now);
  if (!found) throw new BookingError("not_found", "Nie znaleźliśmy tej rezerwacji.", 404);
  if (found.expired) throw new BookingError("expired", "Link do zarządzania rezerwacją wygasł.", 410);
  if (found.booking.status !== "confirmed") throw new BookingError("invalid", "Tej rezerwacji nie można już zmienić.", 409);
  const start = new Date(newStart);
  if (Number.isNaN(start.getTime())) throw new BookingError("invalid", "Nieprawidłowy termin.", 400);
  try {
    const b = await tx(async (c) => {
      const cur = found.booking;
      await c.query(`SELECT pg_advisory_xact_lock(hashtext($1))`, [cur.expert_id]);
      const expert = await expertLite(cur.expert_id, c);
      const service = await q1<ServiceLite>(`SELECT id, expert_id, name, duration_min, price_minor, currency, mode, bookable, active FROM services WHERE id = $1`, [cur.service_id], c);
      if (!service) throw new BookingError("not_found", "Usługa nie jest już dostępna.", 404);
      // Zwalniamy własny blok w ramach transakcji, by nie kolidował z nowym terminem.
      await c.query(`UPDATE bookings SET status = 'cancelled' WHERE id = $1`, [cur.id]);
      const svc = { durationMin: service.duration_min, mode: service.mode };
      const slots = await nextSlots(expert.id, svc, now, { from: new Date(start.getTime() - 60_000), days: 1, mode: cur.mode }, c);
      const slot = slots.find((s) => s.start.getTime() === start.getTime());
      if (!slot) {
        const alt = await nextSlots(expert.id, svc, now, { mode: cur.mode, limit: 3 }, c);
        throw new BookingError("slot_taken", "Ten termin nie jest już dostępny.", 409, alt.map((s) => ({ start: s.start.toISOString(), end: s.end.toISOString() })));
      }
      return (await q1<BookingRow>(
        `UPDATE bookings SET status = 'confirmed', starts_at = $2, ends_at = $3, block_start = $4, block_end = $5, manage_token_expires_at = $2 WHERE id = $1 RETURNING *`,
        [cur.id, start, slot.end, new Date(start.getTime() - expert.buffer_before_min * 60_000), new Date(slot.end.getTime() + expert.buffer_after_min * 60_000)], c))!;
    });
    await sendBookingMails(b, await expertLite(b.expert_id), null, "rescheduled");
    return b;
  } catch (e) {
    if ((e as pg.DatabaseError).code === "23P01") throw new BookingError("slot_taken", "Ten termin nie jest już dostępny.", 409);
    throw e;
  }
}

/** Zmiana statusu przez właściciela profilu. Uprawnienie sprawdzane tutaj, po stronie serwera. */
export async function setBookingStatusByOwner(actor: { userId: string }, bookingId: string, status: "cancelled" | "completed" | "no_show" | "confirmed", now: Date): Promise<BookingRow> {
  const b = await q1<BookingRow & { owner: string | null }>(`SELECT b.*, e.user_id AS owner FROM bookings b JOIN experts e ON e.id = b.expert_id WHERE b.id = $1`, [bookingId]);
  if (!b) throw new BookingError("not_found", "Nie znaleziono rezerwacji.", 404);
  if (b.owner !== actor.userId) throw new BookingError("forbidden", "Brak uprawnień do tej rezerwacji.", 403);
  if ((status === "completed" || status === "no_show") && b.starts_at.getTime() > now.getTime()) throw new BookingError("invalid", "Spotkanie jeszcze się nie odbyło.", 409);
  try {
    const row = (await q1<BookingRow>(`UPDATE bookings SET status = $2, cancelled_at = CASE WHEN $2 = 'cancelled' THEN $3::timestamptz ELSE NULL END WHERE id = $1 RETURNING *`, [bookingId, status, now]))!;
    if (status === "cancelled" && b.status === "confirmed") await sendBookingMails(row, await expertLite(row.expert_id), null, "cancelled");
    return row;
  } catch (e) {
    if ((e as pg.DatabaseError).code === "23P01") throw new BookingError("slot_taken", "W tym czasie jest już inna rezerwacja.", 409);
    throw e;
  }
}

export async function listBookingsForExpert(expertId: string, db: Db = pool()): Promise<BookingRow[]> {
  return q<BookingRow>(`SELECT * FROM bookings WHERE expert_id = $1 ORDER BY starts_at DESC LIMIT 200`, [expertId], db);
}
