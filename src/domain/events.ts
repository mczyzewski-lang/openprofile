import { type Db, pool } from "../lib/db";

export const EVENT_NAMES = [
  "search_submitted", "results_shown", "no_match", "profile_viewed", "slot_selected", "booking_confirmed",
  "onboarding_started", "profile_published", "first_slot_added", "profile_link_copied", "pro_interest",
  "shared_profile_to_search",
] as const;
export type EventName = (typeof EVENT_NAMES)[number];

/**
 * Zapis zdarzenia produktowego. Tylko anonimowy identyfikator i neutralne parametry (liczby, flagi, kanał).
 * Nigdy nie przekazujemy tu treści zapytania, danych klienta ani szczegółów wizyty.
 */
export async function track(name: EventName, opts: { anonId?: string | null; expertId?: string | null; props?: Record<string, string | number | boolean | null> } = {}, db: Db = pool()): Promise<void> {
  try {
    await db.query(`INSERT INTO events (name, anon_id, expert_id, props) VALUES ($1, $2, $3, $4)`, [name, opts.anonId ?? null, opts.expertId ?? null, JSON.stringify(opts.props ?? {})]);
  } catch (e) {
    console.error("[events] nie zapisano zdarzenia", name, (e as Error).message);
  }
}
