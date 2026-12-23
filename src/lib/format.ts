import { DateTime } from "luxon";
import { brand } from "@/config";

export function formatPrice(minor: number | null | undefined, currency = "PLN"): string {
  if (minor == null) return "Wycena indywidualna";
  const v = minor / 100;
  const s = new Intl.NumberFormat(brand.locale, { minimumFractionDigits: Number.isInteger(v) ? 0 : 2, maximumFractionDigits: 2 }).format(v);
  return `${s} ${currency === "PLN" ? "zł" : currency}`;
}

/** „czw. 24 gru, 10:30” w podanej strefie. */
export function formatSlot(iso: string, timezone: string): string {
  return DateTime.fromISO(iso, { zone: timezone }).setLocale("pl").toFormat("ccc d MMM, HH:mm");
}

export function formatSlotRelative(iso: string, timezone: string, nowIso: string): string {
  const d = DateTime.fromISO(iso, { zone: timezone }).setLocale("pl");
  const n = DateTime.fromISO(nowIso, { zone: timezone });
  const diff = Math.round(d.startOf("day").diff(n.startOf("day"), "days").days);
  const time = d.toFormat("HH:mm");
  if (diff === 0) return `dziś, ${time}`;
  if (diff === 1) return `jutro, ${time}`;
  return `${d.toFormat("ccc d MMM")}, ${time}`;
}

export function formatDay(iso: string, timezone: string): string {
  return DateTime.fromISO(iso, { zone: timezone }).setLocale("pl").toFormat("cccc, d MMMM");
}

export function formatLong(iso: string, timezone: string): string {
  return DateTime.fromISO(iso, { zone: timezone }).setLocale("pl").toFormat("cccc, d MMMM yyyy, HH:mm");
}

export function modeLabel(online: boolean, inPerson: boolean, city: string): string {
  if (online && inPerson) return `${city} i online`;
  if (inPerson) return city;
  return "Online";
}

export function pluralPl(n: number, one: string, few: string, many: string): string {
  if (n === 1) return one;
  const d = n % 10, h = n % 100;
  if (d >= 2 && d <= 4 && !(h >= 12 && h <= 14)) return few;
  return many;
}

export const reviewsLabel = (n: number) => `${n} ${pluralPl(n, "opinia", "opinie", "opinii")}`;
