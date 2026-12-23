import { z } from "zod";
import { ai, modelPricing } from "../../config";
import { pool } from "../../lib/db";

/**
 * Adapter zewnętrznego AI (API zgodne z OpenAI). Wyłączony bez AI_EXTERNAL_ENABLED i klucza.
 * Każde wywołanie ma timeout, limit tokenów i podlega budżetowi dziennemu. Promptów nie utrwalamy —
 * zapisujemy wyłącznie zagregowane liczniki (tabela ai_usage).
 * UWAGA: nazwy modeli i parametry pochodzą z konfiguracji i nie były weryfikowane na żywym API.
 */
type Step = "embedding_query" | "embedding_profile" | "interpret" | "rerank";
type Fetch = typeof fetch;
let fetchImpl: Fetch = (...a) => fetch(...a);
/** Do testów: podmiana transportu (np. symulacja timeoutu). */
export function setAiFetch(f: Fetch | null): void {
  fetchImpl = f ?? ((...a) => fetch(...a));
}

async function record(step: Step, ok: boolean, inTok: number, outTok: number): Promise<void> {
  const kind = step.startsWith("embedding") ? "embedding" : (step as "interpret" | "rerank");
  const p = modelPricing.perMillionUsd[kind];
  const costMicro = Math.round(inTok * p.input + outTok * p.output); // USD/1M tok → mikro-USD/token
  try {
    await pool().query(
      `INSERT INTO ai_usage (day, step, calls, errors, input_tokens, output_tokens, cost_micro_usd) VALUES (current_date, $1, 1, $2, $3, $4, $5)
       ON CONFLICT (day, step) DO UPDATE SET calls = ai_usage.calls + 1, errors = ai_usage.errors + $2, input_tokens = ai_usage.input_tokens + $3, output_tokens = ai_usage.output_tokens + $4, cost_micro_usd = ai_usage.cost_micro_usd + $5`,
      [step, ok ? 0 : 1, inTok, outTok, costMicro]);
  } catch { /* metryka nie może zatrzymać wyszukiwania */ }
}

async function withinBudget(): Promise<boolean> {
  try {
    const r = await pool().query<{ c: number }>(`SELECT coalesce(sum(cost_micro_usd),0)::bigint AS c FROM ai_usage WHERE day = current_date`);
    return Number(r.rows[0].c) / 1_000_000 < ai.dailyBudgetUsd();
  } catch {
    return false;
  }
}

async function call(path: string, body: unknown, step: Step): Promise<Record<string, unknown> | null> {
  if (!ai.enabled() || !(await withinBudget())) return null;
  try {
    const r = await fetchImpl(`${ai.baseUrl()}${path}`, {
      method: "POST", headers: { authorization: `Bearer ${ai.apiKey()}`, "content-type": "application/json" },
      body: JSON.stringify(body), signal: AbortSignal.timeout(ai.timeoutMs()),
    });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    const j = (await r.json()) as Record<string, unknown> & { usage?: { prompt_tokens?: number; completion_tokens?: number; total_tokens?: number } };
    await record(step, true, j.usage?.prompt_tokens ?? j.usage?.total_tokens ?? 0, j.usage?.completion_tokens ?? 0);
    return j;
  } catch {
    await record(step, false, 0, 0);
    return null;
  }
}

export async function embedExternal(text: string, step: "embedding_query" | "embedding_profile"): Promise<number[] | null> {
  const j = await call("/embeddings", { model: ai.embeddingModel(), input: text.slice(0, 8000) }, step);
  const v = (j?.data as { embedding?: number[] }[] | undefined)?.[0]?.embedding;
  return Array.isArray(v) && v.length === 1536 ? v : null;
}

/** Jedno wywołanie zwracające JSON; wynik zawsze walidowany schematem Zod. Przy błędzie → null (ścieżka regułowa). */
export async function chatJson<T>(step: "interpret" | "rerank", system: string, user: string, schema: z.ZodType<T>): Promise<T | null> {
  const j = await call("/chat/completions", {
    model: step === "interpret" ? ai.interpretModel() : ai.rerankModel(),
    messages: [{ role: "system", content: system }, { role: "user", content: user }],
    response_format: { type: "json_object" }, max_completion_tokens: ai.maxOutputTokens(),
  }, step);
  const content = (j?.choices as { message?: { content?: string } }[] | undefined)?.[0]?.message?.content;
  if (!content) return null;
  try {
    const parsed = schema.safeParse(JSON.parse(content));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}
