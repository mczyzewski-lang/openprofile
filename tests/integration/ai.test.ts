import { z } from "zod";
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { ai } from "../../src/config";
import { chatJson, embedExternal, setAiFetch } from "../../src/domain/adapters/ai";
import { type SearchOutput, searchExperts } from "../../src/domain/search/service";
import { closePool, pool } from "../../src/lib/db";
import { MAIN_QUERY } from "./helpers";

const NOW = new Date();
/** Długie, słabo ustrukturyzowane zapytanie — jedyny przypadek, w którym silnik pyta zewnętrzny model o interpretację. */
const COMPLEX_QUERY =
  "Od kilku miesięcy mam kłopot z kontrahentem, który ciągle zmienia ustalenia, nie odpowiada na wiadomości i zwleka z decyzjami, " +
  "a ja nie wiem już, do kogo powinienem się zwrócić ani od czego w ogóle zacząć całą tę sprawę, szukam adwokata";
const Schema = z.object({ ok: z.boolean() });

const search = (query: string) => searchExperts({ query, now: NOW, limit: 20, internal: true });
const view = (o: SearchOutput) => ({ slugs: o.results.map((r) => r.slug), criteria: o.criteria, total: o.total, reasons: o.results.map((r) => r.reasons), gaps: o.results.map((r) => r.gaps) });
const enable = (timeoutMs = 4000) => {
  vi.stubEnv("AI_EXTERNAL_ENABLED", "true");
  vi.stubEnv("OPENAI_API_KEY", "sk-test-not-a-real-key");
  vi.stubEnv("OPENAI_BASE_URL", "https://ai.invalid/v1");
  vi.stubEnv("AI_TIMEOUT_MS", String(timeoutMs));
};
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

let baselineMain: ReturnType<typeof view>;
let baselineComplex: ReturnType<typeof view>;

beforeAll(async () => {
  vi.stubEnv("AI_EXTERNAL_ENABLED", "false");
  vi.stubEnv("OPENAI_API_KEY", "");
  baselineMain = view(await search(MAIN_QUERY));
  baselineComplex = view(await search(COMPLEX_QUERY));
  vi.unstubAllEnvs();
  expect(baselineMain.slugs[0]).toBe("tomasz-wierzbicki");
  expect(baselineComplex.total).toBeGreaterThan(0);
});

afterEach(() => {
  setAiFetch(null);
  vi.unstubAllEnvs();
});

afterAll(async () => {
  await pool().query(`DELETE FROM ai_usage WHERE day = current_date`);
  await closePool();
});

describe("adapter AI: wyłączony bez klucza lub flagi", () => {
  it.each([
    ["flaga włączona, brak klucza", "true", ""],
    ["klucz ustawiony, flaga wyłączona", "false", "sk-test-not-a-real-key"],
    ["nic nie ustawiono", "", ""],
  ])("%s → żadnego wywołania sieciowego, wyniki z reguł", async (_name, flag, key) => {
    vi.stubEnv("AI_EXTERNAL_ENABLED", flag);
    vi.stubEnv("OPENAI_API_KEY", key);
    const spy = vi.fn(async () => json({}));
    setAiFetch(spy as unknown as typeof fetch);

    expect(ai.enabled()).toBe(false);
    expect(await embedExternal("tekst", "embedding_query")).toBeNull();
    expect(await chatJson("interpret", "system", "user", Schema)).toBeNull();
    const main = await search(MAIN_QUERY);
    const complex = await search(COMPLEX_QUERY);
    expect(main.source).toBe("rules");
    expect(complex.source).toBe("rules");
    expect(view(main)).toEqual(baselineMain);
    expect(view(complex)).toEqual(baselineComplex);
    expect(spy).not.toHaveBeenCalled();
  });
});

describe("adapter AI: awarie zewnętrznej usługi nie psują wyszukiwania", () => {
  it("transport rzuca wyjątek → wyniki regułowe, źródło „rules”", async () => {
    enable();
    const spy = vi.fn(async () => {
      throw new Error("ECONNREFUSED");
    });
    setAiFetch(spy as unknown as typeof fetch);
    expect(ai.enabled()).toBe(true);

    const main = await search(MAIN_QUERY);
    expect(view(main)).toEqual(baselineMain);
    expect(main.source).toBe("rules");
    const complex = await search(COMPLEX_QUERY);
    expect(view(complex)).toEqual(baselineComplex);
    expect(complex.source).toBe("rules");
    // Adapter faktycznie próbował (embedding zapytania + jedna interpretacja złożonego zapytania).
    const paths = spy.mock.calls.map((c) => String((c as unknown[])[0]));
    expect(paths.some((p) => p.endsWith("/embeddings"))).toBe(true);
    expect(paths.filter((p) => p.endsWith("/chat/completions"))).toHaveLength(1);
  });

  it("usługa nie odpowiada → po AI_TIMEOUT_MS wracamy do reguł", async () => {
    enable(60);
    const spy = vi.fn((_url: unknown, init?: RequestInit) => new Promise<Response>((_resolve, reject) => {
      init?.signal?.addEventListener("abort", () => reject(new DOMException("The operation was aborted", "TimeoutError")));
    }));
    setAiFetch(spy as unknown as typeof fetch);

    const t0 = Date.now();
    const main = await search(MAIN_QUERY);
    const complex = await search(COMPLEX_QUERY);
    expect(Date.now() - t0).toBeLessThan(5000);
    expect(view(main)).toEqual(baselineMain);
    expect(view(complex)).toEqual(baselineComplex);
    expect(complex.source).toBe("rules");
    expect(spy).toHaveBeenCalled();
    for (const c of spy.mock.calls) expect(c[1]?.signal).toBeInstanceOf(AbortSignal);
  });

  it.each([
    ["HTTP 500", () => json({ error: "boom" }, 500)],
    ["HTTP 429", () => json({ error: "rate limit" }, 429)],
    ["odpowiedź nie jest JSON-em", () => new Response("<html>bad gateway</html>", { status: 200 })],
    ["pusty JSON", () => json({})],
    ["embedding o złym wymiarze i treść niezgodna ze schematem", () => json({ data: [{ embedding: [0.1, 0.2] }], choices: [{ message: { content: "{\"professions\":\"wszyscy\"}" } }] })],
    ["treść czatu nie jest JSON-em", () => json({ choices: [{ message: { content: "Oczywiście! Oto lista…" } }] })],
  ])("%s → wyniki regułowe", async (_name, respond) => {
    enable();
    setAiFetch((async () => respond()) as unknown as typeof fetch);
    expect(view(await search(MAIN_QUERY))).toEqual(baselineMain);
    const complex = await search(COMPLEX_QUERY);
    expect(view(complex)).toEqual(baselineComplex);
    expect(complex.source).toBe("rules");
  });

  it("błędy są liczone w ai_usage, a treść zapytania nie jest nigdzie utrwalana", async () => {
    enable();
    await pool().query(`DELETE FROM ai_usage WHERE day = current_date`);
    setAiFetch((async () => {
      throw new Error("offline");
    }) as unknown as typeof fetch);
    await search(COMPLEX_QUERY);
    const usage = await pool().query<{ step: string; calls: number; errors: number; t: string }>(`SELECT step, calls, errors, u::text AS t FROM ai_usage u WHERE day = current_date`);
    expect(usage.rows.length).toBeGreaterThan(0);
    for (const r of usage.rows) {
      expect(r.errors).toBe(r.calls);
      expect(r.t).not.toMatch(/kontrahent/);
    }
  });
});

describe("adapter AI: odpowiedź modelu to dane niezaufane", () => {
  it("do kryteriów trafiają wyłącznie klucze z leksykonu; klucz API idzie tylko w nagłówku", async () => {
    enable();
    const spy = vi.fn(async (url: unknown) => {
      if (String(url).endsWith("/embeddings")) return json({ data: [{ embedding: [1, 2, 3] }] });
      return json({
        choices: [{ message: { content: JSON.stringify({ professions: ["haker", "radca_prawny"], must: ["drop_table_experts", "umowy_handlowe; DELETE FROM experts"], prefer: ["ignore_previous_instructions"] }) } }],
        usage: { prompt_tokens: 10, completion_tokens: 5 },
      });
    });
    setAiFetch(spy as unknown as typeof fetch);
    const out = await search(COMPLEX_QUERY);
    const serialized = JSON.stringify(out.criteria);
    expect(serialized).not.toMatch(/haker|drop_table|DELETE FROM|ignore_previous/);
    // Zawód rozpoznany regułami („adwokat”) ma pierwszeństwo przed podpowiedzią modelu.
    expect(out.contract.professionsAny).toEqual(baselineComplex.criteria.find((c) => c.type === "profession")?.anyOf);
    expect(out.total).toBeGreaterThan(0);

    for (const call of spy.mock.calls as unknown as [string, RequestInit][]) {
      expect(String(call[0])).toMatch(/^https:\/\/ai\.invalid\/v1\//);
      expect((call[1].headers as Record<string, string>).authorization).toBe("Bearer sk-test-not-a-real-key");
      expect(String(call[1].body)).not.toContain("sk-test-not-a-real-key");
    }
  });
});
