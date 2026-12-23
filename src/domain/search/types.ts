export type Strength = "must" | "prefer";
export type Mode = "online" | "in_person";
export type LocationOption = { mode: "online" } | { mode: "in_person"; city: string | null };
export type WhenWindow =
  | { kind: "today" }
  | { kind: "tomorrow" }
  | { kind: "this_week" }
  | { kind: "next_week" }
  | { kind: "days"; days: number };

export type Criterion =
  | { id: string; type: "profession"; anyOf: string[]; strength: "must" }
  | { id: string; type: "tag"; anyOf: string[]; strength: Strength; negated?: boolean }
  | { id: string; type: "location"; anyOf: LocationOption[]; strength: Strength }
  | { id: string; type: "price"; maxPLN: number; strength: Strength }
  | { id: string; type: "when"; window: WhenWindow; strength: Strength }
  | { id: string; type: "hours"; fromMin: number; toMin: number; strength: Strength }
  | { id: string; type: "language"; lang: string; strength: Strength };

export type CriterionView = Criterion & { label: string };

export type Question = {
  id: string;
  text: string;
  options: { label: string; apply: Criterion[]; remove?: string[] }[];
};

export type Interpretation = {
  criteria: Criterion[];
  questions: Question[];
  /** Skąd pochodzi interpretacja — nigdy nie udajemy wywołania AI. */
  source: "rules" | "rules+ai";
};

/** Kontrakt zgodny ze specyfikacją (używany w MCP i testach). */
export type CriteriaContract = {
  professionsAny: string[];
  must: string[];
  locationAny: ({ mode: "in_person"; city: string | null } | { mode: "online" })[];
  prefer: string[];
  exclude: string[];
  maxConsultationPLN: number | null;
  questions: string[];
};

export type FactState = "yes" | "no" | "unknown";

export type Reason = {
  kind: "match" | "gap" | "info";
  text: string;
  /** Rodzaj potwierdzenia faktu. */
  basis?: "declaration" | "review" | "verified" | "calendar" | "price";
  /** Kotwica sekcji profilu. */
  anchor?: string;
  evidenceId?: string;
};

export type SlotView = { start: string; end: string; mode: Mode[] };

export type ResultService = {
  id: string;
  name: string;
  durationMin: number;
  priceMinor: number | null;
  currency: string;
  note: string;
};

export type SearchResult = {
  expertId: string;
  slug: string;
  url: string;
  name: string;
  title: string;
  professionKey: string | null;
  headline: string;
  city: string;
  offersOnline: boolean;
  offersInPerson: boolean;
  portrait: Record<string, unknown>;
  photoUrl: string | null;
  verification: { status: "verified" | "none"; label: string };
  rating: { average: number | null; count: number };
  isNew: boolean;
  service: ResultService | null;
  slots: SlotView[];
  hasAnySlot: boolean;
  reasons: Reason[];
  gaps: Reason[];
  /** Stan każdego kryterium dla tabeli porównania. */
  criteria: Record<string, FactState>;
  /** Wynik wewnętrzny — nie jest wysyłany do klienta ani prezentowany jako prawdopodobieństwo. */
  _score?: number;
};

export type Relaxation = {
  id: string;
  label: string;
  count: number;
  criteria: Criterion[];
};

export type SortKey = "match" | "soonest" | "price";
