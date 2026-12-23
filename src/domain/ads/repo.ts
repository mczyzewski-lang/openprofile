/**
 * Warsztat reklam: dostęp do tabeli ad_creatives, filtrowanie i eksport CSV.
 * Moduł bez zależności od Next.js i bez importów wykonywalnych — korzysta z niego
 * także komponent kliencki (filterAds), dlatego połączenie z bazą jest przekazywane parametrem.
 */
import type { Db } from "../../lib/db";

export const AD_STATUSES = ["idea", "to_test", "testing", "winner", "rejected"] as const;
export type AdStatus = (typeof AD_STATUSES)[number];

export const AD_STATUS_LABELS: Record<AdStatus, string> = {
  idea: "Pomysł",
  to_test: "Do testu",
  testing: "W teście",
  winner: "Wygrana",
  rejected: "Odrzucona",
};

export const AD_AUDIENCES = ["Uniwersalne", "Prawo", "Psychologia", "Podatki", "Pozostałe"] as const;
export const ALL = "Wszystkie";
export const AD_ID_RE = /^A\d{2}$/;
export const AD_NOTES_MAX = 2000;

export type AdVideoStep = { t: string; text: string };

export type AdRow = {
  id: string;
  audience: string;
  benefit: string;
  format: string;
  hook: string;
  altHook: string;
  body: string;
  headline: string;
  description: string;
  cta: string;
  visual: string;
  video: AdVideoStep[] | null;
  status: AdStatus;
  notes: string;
};

export type AdFilters = { audience?: string | null; benefit?: string | null; format?: string | null; q?: string | null };

type DbAd = {
  id: string; audience: string; benefit: string; format: string; hook: string; alt_hook: string; body: string; headline: string;
  description: string; cta: string; visual: string; video_script: unknown; status: string; notes: string;
};

const COLUMNS = "id, audience, benefit, format, hook, alt_hook, body, headline, description, cta, visual, video_script, status, notes";

function parseVideo(v: unknown): AdVideoStep[] | null {
  let raw = v;
  if (typeof raw === "string") {
    try { raw = JSON.parse(raw); } catch { return null; }
  }
  if (!Array.isArray(raw)) return null;
  const steps = raw
    .filter((s): s is { t: unknown; text: unknown } => typeof s === "object" && s !== null)
    .map((s) => ({ t: String(s.t ?? ""), text: String(s.text ?? "") }))
    .filter((s) => s.text !== "");
  return steps.length ? steps : null;
}

const toRow = (r: DbAd): AdRow => ({
  id: r.id, audience: r.audience, benefit: r.benefit, format: r.format, hook: r.hook, altHook: r.alt_hook, body: r.body, headline: r.headline,
  description: r.description, cta: r.cta, visual: r.visual, video: parseVideo(r.video_script),
  status: (AD_STATUSES as readonly string[]).includes(r.status) ? (r.status as AdStatus) : "idea", notes: r.notes ?? "",
});

export async function listAds(db: Db): Promise<AdRow[]> {
  const r = await db.query<DbAd>(`SELECT ${COLUMNS} FROM ad_creatives ORDER BY position, id`);
  return r.rows.map(toRow);
}

/** Zmienia status i/lub notatki. Zwraca zaktualizowany wiersz albo null, gdy kreacja nie istnieje. */
export async function updateAd(db: Db, id: string, patch: { status?: AdStatus; notes?: string }): Promise<AdRow | null> {
  const r = await db.query<DbAd>(
    `UPDATE ad_creatives SET status = COALESCE($2, status), notes = COALESCE($3, notes), updated_at = now() WHERE id = $1 RETURNING ${COLUMNS}`,
    [id, patch.status ?? null, patch.notes ?? null],
  );
  return r.rows[0] ? toRow(r.rows[0]) : null;
}

/** Małe litery, bez polskich znaków i innych diakrytyków, pojedyncze odstępy. */
export function normalizeText(s: string): string {
  return s.toLowerCase().replace(/ł/g, "l").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/\s+/g, " ").trim();
}

const isAll = (v: string | null | undefined): boolean => v == null || v.trim() === "" || v === ALL;

/** Filtr odbiorcy, rodzaju korzyści, formatu i tekstu (wszystkie słowa zapytania muszą wystąpić). */
export function filterAds<T extends Pick<AdRow, "id" | "audience" | "benefit" | "format" | "hook" | "altHook" | "body" | "headline" | "visual">>(
  rows: readonly T[], f: AdFilters,
): T[] {
  const words = isAll(f.q) ? [] : normalizeText(f.q as string).split(" ").filter(Boolean);
  return rows.filter((r) => {
    if (!isAll(f.audience) && r.audience !== f.audience) return false;
    if (!isAll(f.benefit) && r.benefit !== f.benefit) return false;
    if (!isAll(f.format) && r.format !== f.format) return false;
    if (!words.length) return true;
    const hay = normalizeText([r.id, r.hook, r.altHook, r.body, r.headline, r.visual].join(" \n "));
    return words.every((w) => hay.includes(w));
  });
}

/** Unikalne wartości pola w kolejności pierwszego wystąpienia. */
export function distinctValues<T, K extends keyof T>(rows: readonly T[], key: K): T[K][] {
  return [...new Set(rows.map((r) => r[key]))];
}

export const CSV_HEADER = ["ID", "Odbiorca", "Rodzaj korzyści", "Format", "Hook", "Alternatywny hook", "Tekst główny", "Nagłówek", "Opis", "CTA",
  "Pomysł wizualny", "Scenopis wideo", "Link", "Status", "Notatki"] as const;

export const videoScriptText = (video: AdVideoStep[] | null | undefined): string => (video ?? []).map((s) => `${s.t}: ${s.text}`).join(" | ");

/**
 * Pole CSV w cudzysłowach z podwojonym znakiem ". Wartości zaczynające się od = + - @ dostają apostrof,
 * żeby arkusz kalkulacyjny nie potraktował notatki jak formuły.
 */
export function csvField(value: string): string {
  const v = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return `"${v.replace(/"/g, '""')}"`;
}

/** CSV zgodny z Excelem: BOM UTF-8, przecinek, wszystkie pola w cudzysłowach, wiersze zakończone CRLF. */
export function adsToCsv(rows: readonly AdRow[], linkFor: (id: string) => string): string {
  const lines = [CSV_HEADER.map(csvField).join(",")];
  for (const r of rows) {
    lines.push([r.id, r.audience, r.benefit, r.format, r.hook, r.altHook, r.body, r.headline, r.description, r.cta, r.visual,
      videoScriptText(r.video), linkFor(r.id), AD_STATUS_LABELS[r.status] ?? r.status, r.notes].map((x) => csvField(String(x ?? ""))).join(","));
  }
  return "\uFEFF" + lines.join("\r\n") + "\r\n";
}

/** Komplet tekstów reklamy do wklejenia w menedżerze reklam. */
export function adCopyText(r: Pick<AdRow, "hook" | "body" | "headline" | "description" | "cta">, link: string): string {
  return [`Hook: ${r.hook}`, `Tekst główny: ${r.body}`, `Nagłówek: ${r.headline}`, `Opis: ${r.description}`, `CTA: ${r.cta}`, `Link: ${link}`].join("\n");
}
