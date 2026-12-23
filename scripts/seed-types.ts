/** Zwięzły format danych demonstracyjnych. Wszystkie osoby i opinie są FIKCYJNE. */
export type SeedFact = {
  /** Klucz cechy z src/domain/search/lexicon.ts (TAGS) albo null dla faktu bez cechy (np. uprawnienie). */
  tag: string | null;
  /** Krótkie zdanie widoczne publicznie, w 3. osobie, np. „Prowadzi spory między wspólnikami spółek z o.o.” */
  text: string;
  /** d = deklaracja eksperta (domyślnie), v = zweryfikowane uprawnienie, r = potwierdzone opinią klienta */
  kind?: "d" | "v" | "r";
  /** experience (domyślnie) | credential | collaboration | scope | exclusion */
  section?: "experience" | "credential" | "collaboration" | "scope" | "exclusion";
  /** „no” = ekspert jawnie deklaruje, że tego NIE robi. Domyślnie „yes”. */
  status?: "yes" | "no";
  source?: string;
};

export type SeedService = {
  name: string;
  min: number;
  /** Cena w PLN albo null = „Wycena indywidualna”. */
  pln: number | null;
  desc: string;
  /** Co obejmuje (1 zdanie). */
  includes?: string;
  /** Uwaga o cenie dalszych usług, np. „Cena reprezentacji ustalana osobno.” */
  note?: string;
  mode?: "online" | "in_person" | "both";
  /** false = usługa bez rezerwacji online (np. prowadzenie sprawy). Domyślnie true. */
  bookable?: boolean;
  /** false = to nie jest konsultacja porównywana w wynikach. Domyślnie true dla usług z ceną. */
  consult?: boolean;
};

export type SeedHours = "std" | "morn" | "eve" | "aft" | "mix" | "sat" | "none";

export type SeedExpert = {
  slug: string;
  first: string;
  last: string;
  g: "f" | "m";
  /** Tytuł w formie zgodnej z płcią, małą literą, np. „radczyni prawna”. */
  title: string;
  /** Klucz zawodu z lexicon.ts (PROFESSIONS). */
  prof: string;
  city: string;
  modes: "both" | "online" | "in_person";
  langs?: string[];
  years: number;
  /** Jedno konkretne zdanie w 1. osobie: „Pomagam …”. */
  headline: string;
  /** 2–3 zdania w 1. osobie. */
  about: string;
  /** 3–5 sytuacji językiem klienta. */
  helps: string[];
  notDoing?: string[];
  facts: SeedFact[];
  services: SeedService[];
  hours: SeedHours;
  /** [ocena 1–5, treść, ile dni temu] */
  reviews?: [number, string, number][];
  /** Zakres zweryfikowanych uprawnień (tylko zawody z rejestrem), np. „Wpis na listę radców prawnych”. */
  verified?: string;
  faq?: { q: string; a: string }[];
  status?: "draft" | "published";
  mcp?: boolean;
  /** Dodatkowe godziny w 3 najbliższych dniach — gwarantuje „termin w tym tygodniu” w demo. */
  soon?: boolean;
  noticeHours?: number;
  address?: string;
};
