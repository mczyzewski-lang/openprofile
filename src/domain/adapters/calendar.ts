import { google } from "../../config";
import { type Db, pool, q1 } from "../../lib/db";

/**
 * Adapter Google Calendar. Pobieramy WYŁĄCZNIE zajętość (freeBusy) — bez tytułów, uczestników i treści wydarzeń.
 * Bez GOOGLE_CLIENT_ID/SECRET integracja jest wyłączona, a interfejs nie pokazuje stanu „Połączono”.
 *
 * Ograniczenie spójności: zajętość jest kopią z chwili synchronizacji. Wydarzenie dodane w Google między
 * synchronizacją a rezerwacją może się nałożyć; dlatego przed potwierdzeniem odświeżamy dane, a gdy to się
 * nie uda i kopia jest starsza niż CALENDAR_STALE_AFTER_MIN, blokujemy automatyczne potwierdzenie.
 */
export const GOOGLE_SCOPE = "https://www.googleapis.com/auth/calendar.freebusy";

export type CalendarStatus =
  | { state: "not_configured" }
  | { state: "not_connected" }
  | { state: "connected"; lastSyncedAt: Date | null; stale: boolean }
  | { state: "error"; message: string };

type Fetch = typeof fetch;

export function googleAuthUrl(redirectUri: string, state: string): string {
  const u = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  u.search = new URLSearchParams({
    client_id: google.clientId(), redirect_uri: redirectUri, response_type: "code", scope: GOOGLE_SCOPE,
    access_type: "offline", prompt: "consent", state,
  }).toString();
  return u.toString();
}

export async function exchangeGoogleCode(code: string, redirectUri: string, f: Fetch = fetch): Promise<{ refreshToken: string }> {
  const r = await f("https://oauth2.googleapis.com/token", {
    method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ code, client_id: google.clientId(), client_secret: google.clientSecret(), redirect_uri: redirectUri, grant_type: "authorization_code" }),
    signal: AbortSignal.timeout(8000),
  });
  const j = (await r.json()) as { refresh_token?: string };
  if (!r.ok || !j.refresh_token) throw new Error("Google nie zwrócił tokenu odświeżania");
  return { refreshToken: j.refresh_token };
}

async function accessToken(refreshToken: string, f: Fetch): Promise<string> {
  const r = await f("https://oauth2.googleapis.com/token", {
    method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ refresh_token: refreshToken, client_id: google.clientId(), client_secret: google.clientSecret(), grant_type: "refresh_token" }),
    signal: AbortSignal.timeout(8000),
  });
  const j = (await r.json()) as { access_token?: string };
  if (!r.ok || !j.access_token) throw new Error("Nie udało się odświeżyć dostępu do Google");
  return j.access_token;
}

export async function calendarStatus(expertId: string, now: Date, db: Db = pool()): Promise<CalendarStatus> {
  if (!google.configured()) return { state: "not_configured" };
  const c = await q1<{ status: string; last_synced_at: Date | null; last_error: string | null }>(`SELECT status, last_synced_at, last_error FROM calendar_connections WHERE expert_id = $1`, [expertId], db);
  if (!c || c.status === "revoked") return { state: "not_connected" };
  if (c.status === "error") return { state: "error", message: c.last_error ?? "Błąd synchronizacji" };
  return { state: "connected", lastSyncedAt: c.last_synced_at, stale: isStale(c.last_synced_at, now) };
}

export const isStale = (lastSyncedAt: Date | null, now: Date): boolean =>
  !lastSyncedAt || now.getTime() - lastSyncedAt.getTime() > google.staleAfterMin() * 60_000;

/** Synchronizuje zajętość na najbliższe 60 dni. Zwraca false, gdy nie udało się odświeżyć. */
export async function syncGoogleBusy(expertId: string, now: Date, db: Db = pool(), f: Fetch = fetch): Promise<boolean> {
  const c = await q1<{ refresh_token: string | null; calendar_id: string }>(`SELECT refresh_token, calendar_id FROM calendar_connections WHERE expert_id = $1 AND status <> 'revoked'`, [expertId], db);
  if (!c?.refresh_token || !google.configured()) return false;
  try {
    const token = await accessToken(c.refresh_token, f);
    const timeMin = now.toISOString();
    const timeMax = new Date(now.getTime() + 60 * 86_400_000).toISOString();
    const r = await f("https://www.googleapis.com/calendar/v3/freeBusy", {
      method: "POST", headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
      body: JSON.stringify({ timeMin, timeMax, items: [{ id: c.calendar_id }] }), signal: AbortSignal.timeout(8000),
    });
    const j = (await r.json()) as { calendars?: Record<string, { busy?: { start: string; end: string }[] }> };
    if (!r.ok) throw new Error(`freeBusy HTTP ${r.status}`);
    const busy = j.calendars?.[c.calendar_id]?.busy ?? [];
    await db.query(`DELETE FROM busy_intervals WHERE expert_id = $1 AND source = 'google'`, [expertId]);
    for (const b of busy) {
      await db.query(`INSERT INTO busy_intervals (expert_id, starts_at, ends_at, source, fetched_at) VALUES ($1, $2, $3, 'google', $4)`, [expertId, b.start, b.end, now]);
    }
    await db.query(`UPDATE calendar_connections SET status = 'connected', last_synced_at = $2, last_error = NULL WHERE expert_id = $1`, [expertId, now]);
    return true;
  } catch (e) {
    await db.query(`UPDATE calendar_connections SET last_error = $2 WHERE expert_id = $1`, [expertId, (e as Error).message.slice(0, 200)]);
    return false;
  }
}

/**
 * Wołane przed potwierdzeniem rezerwacji. Zwraca true, jeśli można potwierdzić automatycznie:
 * brak podłączonego kalendarza albo dane świeże / odświeżone przed chwilą.
 */
export async function ensureFreshCalendar(expertId: string, now: Date, db: Db = pool(), f: Fetch = fetch): Promise<boolean> {
  const c = await q1<{ status: string; last_synced_at: Date | null }>(`SELECT status, last_synced_at FROM calendar_connections WHERE expert_id = $1 AND status <> 'revoked'`, [expertId], db);
  if (!c) return true;
  if (!isStale(c.last_synced_at, now)) return true;
  return syncGoogleBusy(expertId, now, db, f);
}
