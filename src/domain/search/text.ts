/** Narzędzia tekstowe dla języka polskiego: normalizacja, lekkie tematy fleksyjne, redakcja danych identyfikujących. */

export function normalize(input: string): string {
  return input
    .toLowerCase()
    .replace(/ł/g, "l")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[„”"«»]/g, " ")
    .replace(/[–—]/g, "-")
    .replace(/\s+/g, " ")
    .trim();
}

const STOP = new Set(
  `i oraz a w we z ze na do od o u po za przy dla jest sa byc bedzie ktory ktora ktore ktorego ktorzy zeby aby czy lub albo ale to ten ta te tego tej tym sie nie tak jak juz tez tylko mnie mi moj moja moje nas nasz jestem mam potrzebuje szukam chce chcialbym chcialabym prosze bardzo jeszcze najlepiej moze mozna bede co ze ktos kogos pan pani`.split(
    /\s+/,
  ),
);

const SUFFIXES = [
  "owaniem", "owaniu", "owania", "owanie", "ościach", "osciach", "iejszy", "ajacych", "ujacych",
  "ami", "ach", "owi", "owie", "ego", "emu", "ymi", "imi", "ych", "ich", "iem", "ich", "ow", "om",
  "ie", "ia", "iu", "ej", "ym", "im", "em", "ka", "ki", "ke", "ku",
  "a", "e", "i", "o", "u", "y",
];

/** Bardzo lekki stemmer: obcina typowe końcówki fleksyjne. Wystarcza do dopasowania form, nie jest analizatorem morfologicznym. */
export function stem(token: string): string {
  if (token.length <= 4 || /\d/.test(token)) return token;
  for (const s of SUFFIXES) {
    if (token.endsWith(s) && token.length - s.length >= 4) return token.slice(0, token.length - s.length);
  }
  return token;
}

export function tokens(input: string): string[] {
  return normalize(input)
    .split(/[^a-z0-9]+/)
    .filter((t) => t.length >= 2 && !STOP.has(t));
}

export function stems(input: string): string[] {
  return tokens(input).map(stem);
}

/**
 * Usuwa zbędne identyfikatory, zanim tekst trafi do zewnętrznego modelu (i gdziekolwiek poza pamięć żądania):
 * e-maile, adresy URL, telefony, PESEL/NIP/REGON/KRS, numery kont, sygnatury akt, długie ciągi cyfr.
 */
export function redact(input: string): string {
  return input
    .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, "[e-mail]")
    .replace(/\bhttps?:\/\/\S+/gi, "[link]")
    .replace(/\bwww\.\S+/gi, "[link]")
    .replace(/\b(?:PL)?\s?\d{2}(?:[ ]?\d{4}){6}\b/g, "[nr konta]")
    .replace(/\b[IVXLC]{1,4}\s?[A-Z]{1,4}[a-z]?\s?\d{1,5}\/\d{2,4}\b/g, "[sygnatura]")
    .replace(/\b(?:pesel|nip|regon|krs|dow[oó]d\w*|paszport\w*)\b[\s:.-]*(?:nr\.?\s*)?[A-Z]{0,3}[\d -]{6,14}/gi, "[nr dokumentu]")
    .replace(/(?:\+48[ -]?)?(?<!\d)\d{3}[ -]?\d{3}[ -]?\d{3}(?!\d)/g, "[telefon]")
    .replace(/\b\d{9,}\b/g, "[numer]");
}

/** FNV-1a 32-bit — deterministyczny hash cech do lokalnego wektora. */
export function fnv1a(s: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}
