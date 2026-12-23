/**
 * Konfiguracja marki i środowiska. Jedno miejsce na nazwę, język, walutę, strefę i adres bazowy.
 * Moduł jest używany przez aplikację WWW, skrypty i serwer MCP — bez zależności od Next.js.
 */
const env = (k: string, d = ""): string => process.env[k] ?? d;
const bool = (k: string, d = false): boolean => {
  const v = process.env[k];
  return v == null || v === "" ? d : ["1", "true", "yes", "on"].includes(v.toLowerCase());
};
const num = (k: string, d: number): number => {
  const v = Number(process.env[k]);
  return Number.isFinite(v) && process.env[k] !== "" && process.env[k] != null ? v : d;
};

export const brand = {
  name: "Profile-ON",
  conceptDomain: "profile-on.com",
  /** Wybrany wariant logotypu (porównanie: /brand). */
  logoVariant: "classic" as "classic" | "inside" | "outline" | "square",
  locale: "pl-PL",
  lang: "pl",
  currency: "PLN",
  timezone: "Europe/Warsaw",
  colors: { bg: "#FAFAF7", surface: "#FFFFFF", text: "#172822", accent: "#12634F", soft: "#EAF4EF", on: "#10B981" },
  supportEmail: "pomoc@profile-on.example",
} as const;

export function publicBaseUrl(): string {
  const explicit = env("PUBLIC_BASE_URL");
  if (explicit) return explicit.replace(/\/+$/, "");
  // Hosting (Railway) podaje publiczną domenę usługi — używamy jej, gdy adres nie jest ustawiony ręcznie.
  const hosted = env("RAILWAY_PUBLIC_DOMAIN");
  return hosted ? `https://${hosted}` : "http://localhost:3000";
}

export function isLocalBaseUrl(): boolean {
  try {
    const h = new URL(publicBaseUrl()).hostname;
    return h === "localhost" || h === "127.0.0.1" || h === "[::1]";
  } catch {
    return false;
  }
}

/** Tryb demo działa wyłącznie lokalnie: wymaga flagi ORAZ adresu bazowego na localhost. */
export function isDemoMode(): boolean {
  return bool("DEMO_MODE", false) && isLocalBaseUrl();
}

/**
 * Dane pokazowe: fikcyjni specjaliści bez kont do logowania, z wyraźnym oznaczeniem w serwisie.
 * Lokalnie wynika z trybu demo; na hostingu domyślnie włączone, wyłącza je SHOWCASE_DATA=false.
 */
export function isShowcase(): boolean {
  return isDemoMode() || (!isLocalBaseUrl() && bool("SHOWCASE_DATA", true));
}

export function adsWorkspaceFlag(): boolean {
  return bool("ENABLE_ADS_WORKSPACE", false);
}

/** Buduje bezwzględny adres. HTTP jest dopuszczalne wyłącznie na localhost. */
export function absoluteUrl(path: string): string {
  const base = publicBaseUrl();
  const u = new URL(path.startsWith("/") ? path : `/${path}`, base + "/");
  if (u.protocol !== "https:" && !(u.protocol === "http:" && isLocalBaseUrl())) {
    throw new Error("PUBLIC_BASE_URL musi używać HTTPS poza localhost");
  }
  return u.toString();
}

export const ai = {
  enabled: () => bool("AI_EXTERNAL_ENABLED", false) && env("OPENAI_API_KEY") !== "",
  apiKey: () => env("OPENAI_API_KEY"),
  baseUrl: () => env("OPENAI_BASE_URL", "https://api.openai.com/v1").replace(/\/+$/, ""),
  embeddingModel: () => env("AI_EMBEDDING_MODEL", "text-embedding-3-small"),
  interpretModel: () => env("AI_INTERPRET_MODEL", "gpt-5.4-nano"),
  rerankModel: () => env("AI_RERANK_MODEL", "gpt-5.4-nano"),
  timeoutMs: () => num("AI_TIMEOUT_MS", 4000),
  maxOutputTokens: () => num("AI_MAX_OUTPUT_TOKENS", 400),
  dailyBudgetUsd: () => num("AI_DAILY_BUDGET_USD", 5),
};

/**
 * Ceny modeli (USD za 1 mln tokenów) — WARTOŚCI ROBOCZE do edycji.
 * Źródło i data: cennik dostawcy należy zweryfikować przed wdrożeniem; nie pobieramy go automatycznie.
 */
export const modelPricing = {
  asOf: "2026-12-23",
  source: "wartości robocze wpisane ręcznie — zweryfikuj w aktualnym cenniku dostawcy",
  perMillionUsd: {
    embedding: { input: 0.02, output: 0 },
    interpret: { input: 0.2, output: 1.25 },
    rerank: { input: 0.2, output: 1.25 },
  },
} as const;

export const google = {
  configured: () => env("GOOGLE_CLIENT_ID") !== "" && env("GOOGLE_CLIENT_SECRET") !== "",
  clientId: () => env("GOOGLE_CLIENT_ID"),
  clientSecret: () => env("GOOGLE_CLIENT_SECRET"),
  staleAfterMin: () => num("CALENDAR_STALE_AFTER_MIN", 10),
};

export const search = {
  maxQueryChars: 2000,
  candidatePool: 50,
  pageSize: 6,
  compareTop: 3,
  /** Startowe wagi rankingu (wewnętrzne, do testowania). Płatny plan nie jest składnikiem. */
  weights: { caseFit: 0.4, experience: 0.25, preferences: 0.2, availability: 0.1, reviews: 0.05 },
  reviewPrior: { mean: 4.5, weight: 5 },
};

export const mcp = {
  host: () => env("MCP_HTTP_HOST", "127.0.0.1"),
  port: () => num("MCP_HTTP_PORT", 3333),
  authToken: () => env("MCP_AUTH_TOKEN"),
  allowedOrigins: () => env("MCP_ALLOWED_ORIGINS").split(",").map((s) => s.trim()).filter(Boolean),
};

export const databaseUrl = () => env("DATABASE_URL", "postgres://openprofile:openprofile@localhost:5432/openprofile");
