import { DateTime } from "luxon";
import {
  CATEGORY_BY_KEY, CITIES, CITY_BY_NORM, LANGUAGES, LANGUAGE_BY_CODE, PROFESSIONS, PROFESSION_BY_KEY,
  PROFESSION_GROUPS, TAGS, TAG_BY_KEY, cityNorm,
} from "./lexicon";
import { PROFESSION_HINTS, PROFESSION_STEMS } from "./colloquial";
import { normalize } from "./text";
import type { CriteriaContract, Criterion, CriterionView, Interpretation, LocationOption, Question, Strength, WhenWindow } from "./types";

/** Cechy o ogólnych wzorcach — brane pod uwagę tylko, gdy zapytanie wskazuje zawód z tej samej branży. */
const SCOPED = new Set([
  "mediacje_gospodarcze", "mediacje_rodzinne", "projekt_mieszkania", "projekt_domu", "konsultacja_wnetrz",
  "powrot_po_kontuzji", "trening_silowy", "trening_biegowy", "sprzedaz_b2b", "strategia_firmy", "finanse_firmy",
  "coaching_liderow", "ksiegowosc_spolek", "praca_z_przedsiebiorcami", "fizjoterapia_sportowa", "marketing_b2b",
  "dieta_sportowa", "dzieci_i_mlodziez", "behawior_psow", "lek_i_stres",
]);

const PREFER_RE = /\b(najlepiej|mile widzian\w*|chetnie|dobrze by(loby)? bylo|dobrze,? (gdyby|jesli)|fajnie,? (gdyby|jesli|by bylo)|w miare mozliwosci|prefer\w*|optymalnie|idealnie|jesli (to )?mozliwe|plusem bedzie|dodatkowym atutem|atutem)\b/g;
const MUST_RE = /\b(musz\w*|musi|koniecznie|konieczn\w*|tylko|wylacznie|obowiazkowo|wymaga\w*|zalezy mi|niezbedn\w*|potrzebuj\w*|potrzebn\w*)\b/g;
const ABBR = new Set(["o", "sp", "np", "ds", "ul", "tzw", "in", "nr", "zl", "tys", "mln", "godz", "ok", "m", "z"]);

/** Czy słowa różnią się najwyżej jedną pomyłką (zamiana, brak, nadmiar litery albo przestawienie sąsiednich). */
function nearlyEqual(a: string, b: string): boolean {
  if (a === b) return true;
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  while (i < a.length && i < b.length && a[i] === b[i]) i++;
  const ra = a.slice(i), rb = b.slice(i);
  if (ra.length === rb.length) return ra.slice(1) === rb.slice(1) || (ra.length > 1 && ra[0] === rb[1] && ra[1] === rb[0] && ra.slice(2) === rb.slice(2));
  return ra.length > rb.length ? ra.slice(1) === rb : rb.slice(1) === ra;
}

/** Poprawia pojedynczą literówkę w nazwie zawodu („psyholog”, „adwkoat”, „fizjoterapeta”). Inne słowa zostają bez zmian. */
export function fixProfessionTypos(text: string): string {
  return text.replace(/[a-z]{6,}/g, (word) => {
    if (PROFESSION_STEMS.some((stem) => word.startsWith(stem))) return word;
    for (const stem of PROFESSION_STEMS) {
      for (const len of [stem.length, stem.length - 1, stem.length + 1]) {
        if (len < 6 || len > word.length) continue;
        if (nearlyEqual(word.slice(0, len), stem)) return stem + word.slice(len);
      }
    }
    return word;
  });
}

type Span = { start: number; end: number };
type Marker = Span & { strength: Strength };

function sentenceBounds(text: string): number[] {
  const out: number[] = [0];
  const re = /[.!?\n;]/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text))) {
    if (m[0] === ".") {
      const before = text.slice(Math.max(0, m.index - 6), m.index).match(/([a-z0-9]+)$/)?.[1] ?? "";
      const after = text[m.index + 1];
      if (ABBR.has(before) || (after && after !== " ")) continue;
      if (/^\d+$/.test(before) && after === " " && /\d/.test(text[m.index + 2] ?? "")) continue;
    }
    out.push(m.index + 1);
  }
  return out;
}

class Ctx {
  text: string;
  masked: string;
  private bounds: number[];
  private markers: Marker[] = [];

  constructor(raw: string) {
    this.text = fixProfessionTypos(normalize(raw.slice(0, 2000).replace(/\r/g, "").replace(/\n+/g, ". ")).replace(/\bon[- ]line\b/g, "online"));
    this.masked = this.text;
    this.bounds = sentenceBounds(this.text);
    for (const [re, strength] of [[PREFER_RE, "prefer"], [MUST_RE, "must"]] as const) {
      re.lastIndex = 0;
      let m: RegExpExecArray | null;
      while ((m = re.exec(this.text))) this.markers.push({ start: m.index, end: m.index + m[0].length, strength });
    }
    this.markers.sort((a, b) => a.start - b.start);
  }

  sentenceStart(pos: number): number {
    let s = 0;
    for (const b of this.bounds) if (b <= pos) s = b;
    return s;
  }

  segmentStart(pos: number): number {
    const s = this.sentenceStart(pos);
    const comma = this.text.lastIndexOf(",", pos - 1);
    return Math.max(s, comma + 1);
  }

  /** Siła wyrażona w tym samym zdaniu przed pozycją (ostatni znacznik wygrywa). */
  strengthAt(pos: number, sameSegmentOnly = false): Strength | null {
    const from = sameSegmentOnly ? this.segmentStart(pos) : this.sentenceStart(pos);
    let out: Strength | null = null;
    for (const m of this.markers) if (m.start >= from && m.end <= pos) out = m.strength;
    return out;
  }

  /** „tylko / wyłącznie” w tym samym fragmencie (przed lub tuż po dopasowaniu). */
  exclusiveAt(span: Span): boolean {
    const from = this.segmentStart(span.start);
    const before = this.text.slice(from, span.start);
    return /\b(tylko|wylacznie|jedynie)\b/.test(before);
  }

  negatedAt(pos: number): boolean {
    const before = this.text.slice(this.sentenceStart(pos), pos);
    return /\b(nie|bez|zadn\w+|oprocz|poza|wyklucz\w*)\s+(?:(?!nie\b|bez\b)[a-z0-9]+\s+){0,2}$/.test(before) &&
      !/\b(nie tylko|nie wiem)\s+(?:[a-z0-9]+\s+){0,2}$/.test(before);
  }

  find(patterns: string[], inMasked = true): Span[] {
    const src = inMasked ? this.masked : this.text;
    const out: Span[] = [];
    for (const p of patterns) {
      const re = new RegExp(p.startsWith("\\b") || p.startsWith("(") ? p : `\\b${p}`, "g");
      let m: RegExpExecArray | null;
      while ((m = re.exec(src))) {
        if (m[0].length === 0) { re.lastIndex++; continue; }
        out.push({ start: m.index, end: m.index + m[0].length });
      }
    }
    return out.sort((a, b) => a.start - b.start);
  }

  consume(span: Span): void {
    this.masked = this.masked.slice(0, span.start) + " ".repeat(span.end - span.start) + this.masked.slice(span.end);
  }
}

const hhmm = (h: number, m = 0) => h * 60 + m;

function parseHours(ctx: Ctx): { fromMin: number; toMin: number; span: Span } | null {
  const tm = "(\\d{1,2})(?:[:.](\\d{2}))?";
  const notMoney = "(?!\\s*(?:zl|pln|tys|mln|\\d))";
  const tries: [RegExp, (m: RegExpExecArray) => [number, number] | null][] = [
    [new RegExp(`\\b(?:miedzy|pomiedzy)\\s+(?:godz\\w*\\.?\\s+)?${tm}\\s+a\\s+${tm}${notMoney}`), (m) => [hhmm(+m[1], +(m[2] ?? 0)), hhmm(+m[3], +(m[4] ?? 0))]],
    [new RegExp(`\\bod\\s+(?:godz\\w*\\.?\\s+)?${tm}\\s+do\\s+${tm}${notMoney}`), (m) => [hhmm(+m[1], +(m[2] ?? 0)), hhmm(+m[3], +(m[4] ?? 0))]],
    [new RegExp(`\\b${tm}\\s?-\\s?${tm}${notMoney}(?=\\s|$|,|\\.)`), (m) => (m[2] || m[4] ? [hhmm(+m[1], +(m[2] ?? 0)), hhmm(+m[3], +(m[4] ?? 0))] : null)],
    [new RegExp(`\\bpo\\s+(?:godz\\w*\\.?\\s+)?${tm}${notMoney}(?!\\s*(?:dni|tygodni|miesiac|lat|operacj|raz))`), (m) => [hhmm(+m[1], +(m[2] ?? 0)), 24 * 60]],
    [new RegExp(`\\b(?:przed|do godz\\w*\\.?)\\s+${tm}${notMoney}`), (m) => [6 * 60, hhmm(+m[1], +(m[2] ?? 0))]],
  ];
  for (const [re, fn] of tries) {
    const m = re.exec(ctx.masked);
    if (!m) continue;
    const r = fn(m);
    if (!r) continue;
    const [a, b] = r;
    if (a >= 0 && b <= 24 * 60 && a < b && a >= 5 * 60) return { fromMin: a, toMin: b, span: { start: m.index, end: m.index + m[0].length } };
  }
  const parts: [RegExp, number, number][] = [
    [/\b(rano|z rana|rankiem|(?<!(?:lek|leki|strach|stres|obawy|obawa|niechec|panika) )przed praca|porann\w*)\b/, 6 * 60, 12 * 60],
    [/\b(po poludniu|popoludni\w*)\b/, 12 * 60, 17 * 60],
    [/\b(wieczor\w*|po pracy)\b/, 17 * 60, 22 * 60],
  ];
  for (const [re, a, b] of parts) {
    const m = re.exec(ctx.masked);
    if (m) return { fromMin: a, toMin: b, span: { start: m.index, end: m.index + m[0].length } };
  }
  return null;
}

function parsePrice(ctx: Ctx): { maxPLN: number; span: Span } | null {
  const amount = "(\\d{2,3}(?:[ .]?\\d{3})?|\\d{2,5})\\s*(tys\\.?|k)?\\s*(?:zl\\w*|pln)";
  const res = [
    new RegExp(`\\b(?:do|max\\.?|maks\\.?|maksymalnie|maksymaln\\w+|najwyzej|nie wiecej niz|nie drozej niz|ponizej|budzet\\w*(?: to| do| okolo)?|w cenie do|cena do)\\s+${amount}`),
    new RegExp(`\\b(?:od\\s+)?\\d{2,4}\\s*(?:-|do)\\s*${amount}`),
  ];
  // „max 200”, „budżet 300” — bez waluty, ale tylko po słowie jednoznacznie mówiącym o limicie.
  const bare = /\b(?:max\.?|maks\.?|maksymalnie|najwyzej|budzet\w*(?: to| do| okolo)?|nie wiecej niz)\s+(\d{2,4})(?!\s*(?:%|lat|dni|min|godz|m2|km|kg|tys|k\b|zl|pln|:|\d))/.exec(ctx.masked);
  if (bare && +bare[1] >= 50) return { maxPLN: +bare[1], span: { start: bare.index, end: bare.index + bare[0].length } };
  for (const re of res) {
    const m = re.exec(ctx.masked);
    if (!m) continue;
    let v = Number(m[1].replace(/[ .]/g, ""));
    if (m[2]) v *= 1000;
    const before = ctx.masked.slice(Math.max(0, m.index - 40), m.index);
    // Kwota sporu / roszczenia / kredytu nie jest budżetem klienta.
    if (/(spor\w*|roszczen\w*|wartosc\w*|kredyt\w*|dlug\w*|naleznosc\w*|faktur\w*|odszkodowan\w*)\s*(\w+\s+){0,3}$/.test(before)) continue;
    if (v > 0 && v <= 20000) return { maxPLN: v, span: { start: m.index, end: m.index + m[0].length } };
  }
  return null;
}

function parseWhen(ctx: Ctx): { window: WhenWindow; span: Span; urgency?: boolean } | null {
  const tries: [RegExp, (m: RegExpExecArray) => WhenWindow, boolean?][] = [
    [/\b(dzis|dzisiaj|jeszcze dzis)\b/, () => ({ kind: "today" })],
    [/\b(jutro|na jutro)\b/, () => ({ kind: "tomorrow" })],
    [/\b(w|na) (tym|biezacym) tyg(odniu|\.)?(?![a-z])/, () => ({ kind: "this_week" })],
    [/\b(w|na) (ten |najblizszy )?weekend\w*/, () => ({ kind: "days", days: 7 })],
    [/\bpojutrze\b/, () => ({ kind: "days", days: 3 })],
    [/\bdo konca tygodnia\b/, () => ({ kind: "this_week" })],
    [/\bw (przyszlym|nastepnym) tygodniu\b/, () => ({ kind: "next_week" })],
    [/\bw ciagu (\d{1,2}) dni\b/, (m) => ({ kind: "days", days: Math.min(60, Math.max(1, +m[1])) })],
    [/\bw ciagu tygodnia\b/, () => ({ kind: "days", days: 7 })],
    [/\bw ciagu (dwoch|2) tygodni\b/, () => ({ kind: "days", days: 14 })],
    [/\b(pilnie|pilne|pilna|jak najszybciej|na juz|asap|natychmiast)\b/, () => ({ kind: "days", days: 3 }), true],
  ];
  for (const [re, fn, urgency] of tries) {
    const m = re.exec(ctx.masked);
    if (m) return { window: fn(m), span: { start: m.index, end: m.index + m[0].length }, urgency };
  }
  return null;
}

export type ExplicitFilters = {
  mode?: "any" | "online" | "in_person";
  city?: string | null;
  when?: "any" | "today" | "this_week" | "days_7" | "days_14";
  professions?: string[];
  category?: string;
};

export function interpretQuery(raw: string, explicit: ExplicitFilters = {}): Interpretation {
  const ctx = new Ctx(raw ?? "");
  const criteria: Criterion[] = [];
  const questions: Question[] = [];

  // 1. Cechy „zużywające” tekst (np. współpraca z doradcą ≠ szukany zawód; kwota sporu ≠ budżet).
  type TagHit = { key: string; span: Span };
  const tagHits: TagHit[] = [];
  for (const tag of TAGS.filter((x) => x.consume)) {
    const spans = ctx.find(tag.patterns);
    if (spans.length) {
      tagHits.push({ key: tag.key, span: spans[0] });
      spans.forEach((s) => ctx.consume(s));
    }
  }

  // 2. Język
  for (const lang of LANGUAGES) {
    const spans = lang.patterns.length ? ctx.find(lang.patterns) : [];
    if (spans.length) {
      criteria.push({ id: `lang:${lang.code}`, type: "language", lang: lang.code, strength: ctx.strengthAt(spans[0].start) ?? "must" });
      spans.forEach((s) => ctx.consume(s));
    }
  }

  // 3. Godziny, cena, termin
  const hours = parseHours(ctx);
  if (hours) {
    criteria.push({ id: "hours", type: "hours", fromMin: hours.fromMin, toMin: hours.toMin, strength: ctx.strengthAt(hours.span.start, true) ?? "must" });
    ctx.consume(hours.span);
  }
  const price = parsePrice(ctx);
  if (price) {
    criteria.push({ id: "price", type: "price", maxPLN: price.maxPLN, strength: ctx.strengthAt(price.span.start, true) ?? "must" });
    ctx.consume(price.span);
  }
  const when = parseWhen(ctx);
  if (when) {
    const s = ctx.strengthAt(when.span.start) ?? (when.urgency ? "prefer" : "must");
    criteria.push({ id: "when", type: "when", window: when.window, strength: s });
    ctx.consume(when.span);
  }

  // 4. Lokalizacja: alternatywa „miasto albo online”
  const onlineSpans = ctx.find(["online", "zdaln\\w*", "przez internet", "wideo\\w*", "video\\w*", "telefoniczn\\w*", "na odleglosc"]);
  const inPersonSpans = ctx.find(["stacjonarn\\w*", "na miejscu", "osobisci\\w*", "w gabinecie", "w kancelarii", "w biurze", "twarza w twarz", "na zywo"]);
  const cityHits = CITIES.map((c) => ({ c, spans: ctx.find([c.pattern]) })).filter((x) => x.spans.length);
  const loc: LocationOption[] = [];
  let locStrength: Strength | null = null;
  let locExclusive: "online" | "in_person" | null = null;
  const onlinePos = onlineSpans.find((s) => !ctx.negatedAt(s.start));
  const onlineNeg = onlineSpans.length > 0 && !onlinePos;
  const inPersonPos = inPersonSpans.find((s) => !ctx.negatedAt(s.start));
  const inPersonNeg = inPersonSpans.length > 0 && !inPersonPos;
  if (onlinePos && ctx.exclusiveAt(onlinePos)) locExclusive = "online";
  if (inPersonPos && ctx.exclusiveAt(inPersonPos)) locExclusive = "in_person";
  for (const { c, spans } of cityHits) {
    if (ctx.negatedAt(spans[0].start)) continue;
    // „z Polski do Hiszpanii” itp. nie są tu miastami; miasta z listy traktujemy jako miejsce spotkania.
    loc.push({ mode: "in_person", city: c.name });
    locStrength = locStrength ?? ctx.strengthAt(spans[0].start);
    if (ctx.exclusiveAt(spans[0]) && !onlinePos) locExclusive = "in_person";
  }
  if (inPersonPos && !loc.some((l) => l.mode === "in_person")) {
    loc.push({ mode: "in_person", city: null });
    locStrength = locStrength ?? ctx.strengthAt(inPersonPos.start);
  }
  if (onlinePos && locExclusive !== "in_person" && !inPersonNeg) {
    loc.push({ mode: "online" });
    locStrength = locStrength ?? ctx.strengthAt(onlinePos.start);
  } else if (onlinePos && inPersonNeg) {
    loc.length = 0;
    loc.push({ mode: "online" });
  }
  if (locExclusive === "online" || (onlinePos && inPersonNeg)) {
    for (let i = loc.length - 1; i >= 0; i--) if (loc[i].mode !== "online") loc.splice(i, 1);
  }
  if (onlineNeg && !loc.length) loc.push({ mode: "in_person", city: null });
  if (onlineNeg) for (let i = loc.length - 1; i >= 0; i--) if (loc[i].mode === "online") loc.splice(i, 1);
  if (loc.length) criteria.push({ id: "location", type: "location", anyOf: loc, strength: locStrength ?? "must" });
  [...onlineSpans, ...inPersonSpans, ...cityHits.flatMap((x) => x.spans)].forEach((s) => ctx.consume(s));

  // 5. Zawody (na tekście po „zużyciu” fragmentów o współpracy itp.)
  const profs = new Set<string>();
  const profsExcluded = new Set<string>();
  for (const g of PROFESSION_GROUPS) {
    const spans = ctx.find(g.patterns);
    if (spans.length) g.professions.forEach((p) => (ctx.negatedAt(spans[0].start) ? profsExcluded : profs).add(p));
  }
  for (const p of PROFESSIONS) {
    const spans = ctx.find(p.patterns);
    if (!spans.length) continue;
    // „trener” bez „personalny” i „terapeuta” to zbyt ogólne słowa, gdy wskazano już inny zawód.
    if (spans.every((s) => ctx.negatedAt(s.start))) profsExcluded.add(p.key);
    else profs.add(p.key);
  }
  // „prawnika, nie adwokata”: zawód wykluczony wprost odpada z grupy ogólnej, o ile coś zostaje.
  for (const p of profsExcluded) if (profs.size > 1) profs.delete(p);
  if (profs.has("fizjoterapeuta")) profs.delete("psychoterapeuta");
  if (profs.has("mediator") && profs.size > 1 && profsExcluded.size === 0) {
    // „mediacja” wspomniana obok innego zawodu nie zmienia szukanego zawodu.
    if (!ctx.find(["mediator\\w*"]).length) profs.delete("mediator");
  }
  if (profs.has("psycholog") && profs.has("behawiorysta")) profs.delete("psycholog");
  for (const p of explicit.professions ?? []) if (PROFESSION_BY_KEY.has(p)) profs.add(p);
  let profInferred = false;
  // Zawód nie padł wprost: wnioskujemy branżę z opisu problemu (pierwsza pasująca podpowiedź).
  if (!profs.size && !explicit.category) {
    // Przeczenie w opisie problemu („nie płaci alimentów”) nie odwraca znaczenia, więc go tu nie badamy.
    const hint = PROFESSION_HINTS.find((h) => ctx.find(h.patterns).length > 0);
    if (hint) hint.professions.filter((p) => !profsExcluded.has(p)).forEach((p) => profs.add(p));
    profInferred = profs.size > 0;
  }
  if (profs.size) criteria.unshift({ id: "profession", type: "profession", anyOf: [...profs], strength: "must" });

  // 6. Pozostałe cechy — ograniczone do branży wskazanej przez zawód lub dominującej w opisie.
  const areas = new Set<string>([...profs].map((p) => PROFESSION_BY_KEY.get(p)!.category));
  if (explicit.category && CATEGORY_BY_KEY.has(explicit.category)) areas.add(explicit.category);
  for (const tag of TAGS.filter((x) => !x.consume)) {
    if (areas.size ? !areas.has(tag.area) : SCOPED.has(tag.key)) continue;
    const spans = ctx.find(tag.patterns);
    if (spans.length) tagHits.push({ key: tag.key, span: spans[0] });
  }
  let hits = tagHits.filter((h) => !areas.size || areas.has(TAG_BY_KEY.get(h.key)!.area));
  if (!areas.size && hits.length) {
    const count = new Map<string, number>();
    for (const h of hits) {
      const a = TAG_BY_KEY.get(h.key)!.area;
      count.set(a, (count.get(a) ?? 0) + 1);
    }
    const best = [...count.entries()].sort((a, b) => b[1] - a[1])[0][0];
    hits = hits.filter((h) => TAG_BY_KEY.get(h.key)!.area === best);
  }
  hits.sort((a, b) => a.span.start - b.span.start);
  const softTags = profInferred && new Set(hits.filter((h) => !ctx.negatedAt(h.span.start)).map((h) => h.key)).size >= 2;
  const used = new Set<string>();
  for (let i = 0; i < hits.length; i++) {
    const h = hits[i];
    if (used.has(h.key)) continue;
    used.add(h.key);
    const negated = ctx.negatedAt(h.span.start);
    const anyOf = [h.key];
    // Alternatywa: „X albo Y” w obrębie jednej branży.
    const next = hits[i + 1];
    if (next && !used.has(next.key) && next.span.start >= h.span.end) {
      const gap = ctx.text.slice(h.span.end, next.span.start);
      if (gap.length <= 12 && /^\s*(albo|lub|badz|czy)\s+$/.test(gap)) {
        anyOf.push(next.key);
        used.add(next.key);
      }
    }
    criteria.push({
      id: `tag:${anyOf.join("|")}`, type: "tag", anyOf,
      // Opis objawów bez nazwy zawodu („wypaliłem się, nie mogę spać”): kilka rozpoznanych cech to wskazówki, nie twarde warunki —
      // inaczej wymagalibyśmy osoby deklarującej wszystkie naraz. Jedna cecha albo wyraźne „muszę/koniecznie” zostają konieczne.
      strength: negated ? "must" : ctx.strengthAt(h.span.start) ?? (softTags ? "prefer" : "must"),
      ...(negated ? { negated: true } : {}),
    });
  }
  if (profsExcluded.size) {
    // Wykluczony zawód zapisujemy w kontrakcie jako exclude (obsługiwane w filtrze kandydatów).
    for (const p of profsExcluded) if (!profs.has(p)) criteria.push({ id: `tag:!prof:${p}`, type: "tag", anyOf: [`prof:${p}`], strength: "must", negated: true });
  }

  // 7. Filtry jawne z formularza mają pierwszeństwo.
  applyExplicit(criteria, explicit);

  // 8. Pytania — tylko gdy odpowiedź zmienia wyniki; maksymalnie dwa.
  const location = criteria.find((c) => c.type === "location");
  if (location && location.type === "location" && location.anyOf.some((o) => o.mode === "in_person" && !o.city)) {
    questions.push({
      id: "city",
      text: "W jakim mieście chcesz się spotkać?",
      options: ["Warszawa", "Kraków", "Poznań", "Wrocław", "Gdańsk"].map((city) => ({
        label: city,
        apply: [{ ...location, anyOf: location.anyOf.map((o) => (o.mode === "in_person" && !o.city ? { mode: "in_person" as const, city } : o)) }],
      })),
    });
  }

  return { criteria: dedupe(criteria), questions: questions.slice(0, 2), source: "rules" };
}

function applyExplicit(criteria: Criterion[], explicit: ExplicitFilters): void {
  const set = (c: Criterion) => {
    const i = criteria.findIndex((x) => x.id === c.id);
    if (i >= 0) criteria[i] = c;
    else criteria.push(c);
  };
  const city = explicit.city ? CITY_BY_NORM.get(cityNorm(explicit.city))?.name ?? explicit.city.trim().slice(0, 60) : null;
  if (explicit.mode === "online") set({ id: "location", type: "location", anyOf: [{ mode: "online" }], strength: "must" });
  else if (explicit.mode === "in_person") set({ id: "location", type: "location", anyOf: [{ mode: "in_person", city }], strength: "must" });
  else if (city) {
    const cur = criteria.find((c) => c.id === "location");
    const keepOnline = cur?.type === "location" && cur.anyOf.some((o) => o.mode === "online");
    set({ id: "location", type: "location", anyOf: [{ mode: "in_person", city }, ...(keepOnline ? [{ mode: "online" as const }] : [])], strength: "must" });
  }
  const w: Record<string, WhenWindow> = {
    today: { kind: "today" }, this_week: { kind: "this_week" }, days_7: { kind: "days", days: 7 }, days_14: { kind: "days", days: 14 },
  };
  if (explicit.when && explicit.when !== "any") set({ id: "when", type: "when", window: w[explicit.when], strength: "must" });
}

const TYPE_ORDER = ["profession", "tag", "location", "price", "when", "hours", "language"];

function dedupe(criteria: Criterion[]): Criterion[] {
  const seen = new Map<string, Criterion>();
  for (const c of criteria) seen.set(c.id, c);
  return [...seen.values()].sort((a, b) => TYPE_ORDER.indexOf(a.type) - TYPE_ORDER.indexOf(b.type));
}

/**
 * Dopisanie szczegółu („tylko po 17 i do 500 zł”): interpretujemy sam dopisek i scalamy z istniejącymi warunkami.
 * Pozostałe kryteria zostają. Sprzeczność lokalizacji zamieniamy na pytanie zamiast po cichu wybierać.
 */
export function mergeDetail(existing: Criterion[], detail: string): { criteria: Criterion[]; questions: Question[] } {
  const profession = existing.find((c) => c.type === "profession");
  const category = profession?.type === "profession" ? PROFESSION_BY_KEY.get(profession.anyOf[0])?.category : undefined;
  const add = interpretQuery(detail, { category }).criteria;
  const out = [...existing];
  const questions: Question[] = [];
  for (const c of add) {
    if (c.type === "profession" && profession) continue;
    // Ta sama cecha mogła występować w alternatywie albo z inną siłą — nowa wersja zastępuje starą.
    const i = out.findIndex((x) => x.id === c.id || (x.type === "tag" && c.type === "tag" && x.anyOf.length === 1 && c.anyOf.includes(x.anyOf[0])));
    const prev = i >= 0 ? out[i] : null;
    if (prev && prev.type === "location" && c.type === "location" && prev.strength === "must" && c.strength === "must") {
      const key = (o: LocationOption) => (o.mode === "online" ? "online" : `in:${o.city ?? ""}`);
      const a = new Set(prev.anyOf.map(key));
      const overlap = c.anyOf.some((o) => a.has(key(o)));
      if (!overlap) {
        questions.push({
          id: "location-conflict",
          text: `Wcześniej: ${criterionLabel(prev)}. Teraz: ${criterionLabel(c)}. Którą wersję zastosować?`,
          options: [
            { label: criterionLabel(c), apply: [c] },
            { label: criterionLabel(prev), apply: [prev] },
            { label: "Obie możliwości", apply: [{ ...c, anyOf: [...prev.anyOf, ...c.anyOf] }] },
          ],
        });
        continue;
      }
    }
    if (i >= 0) out[i] = c;
    else out.push(c);
  }
  return { criteria: out, questions: questions.slice(0, 2) };
}

const fmtMin = (m: number) => `${Math.floor(m / 60)}:${String(m % 60).padStart(2, "0")}`;

export function whenLabel(w: WhenWindow): string {
  switch (w.kind) {
    case "today": return "Dzisiaj";
    case "tomorrow": return "Jutro";
    case "this_week": return "W tym tygodniu";
    case "next_week": return "W przyszłym tygodniu";
    case "days": return `W ciągu ${w.days} dni`;
  }
}

export function criterionLabel(c: Criterion): string {
  switch (c.type) {
    case "profession":
      return c.anyOf.map((k) => PROFESSION_BY_KEY.get(k)?.name ?? k).join(" lub ");
    case "tag": {
      const names = c.anyOf.map((k) =>
        k.startsWith("prof:") ? PROFESSION_BY_KEY.get(k.slice(5))?.name ?? k : TAG_BY_KEY.get(k)?.label ?? k,
      );
      return (c.negated ? "Bez: " : "") + names.join(" lub ");
    }
    case "location":
      return c.anyOf
        .map((o) => (o.mode === "online" ? "online" : o.city ? `${o.city} (na miejscu)` : "na miejscu"))
        .join(" albo ")
        .replace(/^./, (x) => x.toUpperCase());
    case "price": return `Konsultacja do ${c.maxPLN} zł`;
    case "when": return whenLabel(c.window);
    case "hours":
      if (c.toMin >= 24 * 60) return `Po ${fmtMin(c.fromMin)}`;
      return `Godziny ${fmtMin(c.fromMin)}–${fmtMin(c.toMin)}`;
    case "language": return `Rozmowa ${LANGUAGE_BY_CODE.get(c.lang)?.label ?? c.lang}`;
  }
}

export const withLabels = (criteria: Criterion[]): CriterionView[] => criteria.map((c) => ({ ...c, label: criterionLabel(c) }));

/** Zamiana na kontrakt ze specyfikacji (professionsAny / must / prefer / exclude …). */
export function toContract(criteria: Criterion[], questions: Question[] = []): CriteriaContract {
  const out: CriteriaContract = { professionsAny: [], must: [], locationAny: [], prefer: [], exclude: [], maxConsultationPLN: null, questions: questions.map((q) => q.text) };
  for (const c of criteria) {
    const bucket = c.strength === "must" ? out.must : out.prefer;
    switch (c.type) {
      case "profession": out.professionsAny = c.anyOf; break;
      case "tag":
        if (c.negated) out.exclude.push(...c.anyOf);
        else bucket.push(c.anyOf.join("|"));
        break;
      case "location": out.locationAny = c.anyOf; break;
      case "price": out.maxConsultationPLN = c.maxPLN; break;
      case "when":
        bucket.push(c.window.kind === "this_week" ? "termin_w_tym_tygodniu" : c.window.kind === "days" ? `termin_w_ciagu_${c.window.days}_dni` : `termin_${c.window.kind}`);
        break;
      case "hours": bucket.push(`godziny_${fmtMin(c.fromMin)}-${fmtMin(c.toMin)}`); break;
      case "language": bucket.push(`jezyk_${c.lang}`); break;
    }
  }
  return out;
}

/** Zakres dat dla okna czasowego — liczony w lokalnej strefie użytkownika (tydzień: poniedziałek–niedziela). */
export function windowRange(w: WhenWindow, now: Date, timezone: string): { from: Date; to: Date } {
  const n = DateTime.fromJSDate(now, { zone: timezone });
  const endOfDay = (d: DateTime) => d.endOf("day").toJSDate();
  switch (w.kind) {
    case "today": return { from: now, to: endOfDay(n) };
    case "tomorrow": return { from: n.plus({ days: 1 }).startOf("day").toJSDate(), to: endOfDay(n.plus({ days: 1 })) };
    case "this_week": return { from: now, to: endOfDay(n.set({ weekday: 7 })) };
    case "next_week": {
      const mon = n.plus({ weeks: 1 }).set({ weekday: 1 }).startOf("day");
      return { from: mon.toJSDate(), to: endOfDay(mon.set({ weekday: 7 })) };
    }
    case "days": return { from: now, to: endOfDay(n.plus({ days: w.days })) };
  }
}
