import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { publicBaseUrl } from "../../src/config";
import { searchExperts } from "../../src/domain/search/service";
import { closePool, pool } from "../../src/lib/db";
import { createServer, TOOL_NAMES } from "../../src/mcp/server";

const QUERY = "Jestem w konflikcie ze wspólnikiem spółki z o.o. Potrzebuję prawnika, który będzie mnie reprezentował w sądzie. Poznań albo online";
const EXPECTED = "tomasz-wierzbicki";
const MCP_DISABLED = "robert-sikora";

type Slot = { slot_id: string; start: string; end: string; local_start: string; modes: string[] };
type SearchOut = {
  understood: { labels: string[]; professions_any: string[] };
  results: { expert_id: string; name: string; profile_url: string; consultation: { service_id: string; price: { amount: number; currency: string } | null } | null; next_slots: Slot[]; reasons: { text: string }[] }[];
  total: number;
};
type ToolResult = { isError?: boolean; content: { type: string; text?: string }[]; structuredContent?: Record<string, unknown> };

let server: McpServer;
let client: Client;

const call = async (name: string, args: Record<string, unknown>) => (await client.callTool({ name, arguments: args })) as ToolResult;
const textOf = (r: ToolResult) => r.content.map((c) => c.text ?? "").join("\n");

beforeAll(async () => {
  server = createServer();
  client = new Client({ name: "openprofile-test", version: "0.0.0" });
  const [a, b] = InMemoryTransport.createLinkedPair();
  await Promise.all([server.connect(a), client.connect(b)]);
});

afterAll(async () => {
  await client.close();
  await server.close();
  await closePool();
});

describe("MCP: lista narzędzi", () => {
  it("udostępnia dokładnie 4 narzędzia tylko do odczytu, ze schematami wejścia i wyjścia", async () => {
    const { tools } = await client.listTools();
    expect(tools.map((t) => t.name).sort()).toEqual([...TOOL_NAMES].sort());
    for (const t of tools) {
      expect(t.annotations?.readOnlyHint, t.name).toBe(true);
      expect(t.annotations?.destructiveHint, t.name).toBe(false);
      expect(t.inputSchema.type).toBe("object");
      expect(t.outputSchema?.type).toBe("object");
      expect(t.description).toMatch(/not legal/i);
    }
  });
});

describe("MCP: search_experts", () => {
  it("zwraca właściwego eksperta jako pierwszego i pomija profile bez zgody na MCP", async () => {
    const r = await call("search_experts", { query: QUERY, limit: 10 });
    expect(r.isError).toBeFalsy();
    const out = r.structuredContent as unknown as SearchOut;
    expect(out.results.length).toBeGreaterThan(0);
    expect(out.total).toBeGreaterThanOrEqual(out.results.length);
    const slugs = out.results.map((x) => x.profile_url.replace(`${publicBaseUrl()}/`, ""));
    // Kolejność pochodzi z silnika wyszukiwania (kanał "mcp") — serwer MCP jej nie zmienia.
    const domain = await searchExperts({ query: QUERY, channel: "mcp", limit: 10, internal: true });
    expect(slugs).toEqual(domain.results.map((x) => x.slug));
    expect(slugs[0]).toBe(EXPECTED);
    expect(out.results.map((x) => x.profile_url)).not.toContain(`${publicBaseUrl()}/${MCP_DISABLED}`);
    expect(out.results.map((x) => x.name)).not.toContain("Robert Sikora");
    expect(out.understood.labels.length).toBeGreaterThan(0);
    const first = out.results[slugs.indexOf(EXPECTED)];
    expect(first.expert_id).toMatch(/^exp_/);
    expect(first.reasons.length).toBeGreaterThan(0);
    expect(first.consultation?.service_id).toBeTruthy();
    for (const s of first.next_slots) {
      expect(s.slot_id).toMatch(/^t\d+$/);
      expect(new Date(s.start).toISOString()).toBe(s.start);
    }
    // Żadnych danych prywatnych ani wewnętrznych identyfikatorów.
    const raw = JSON.stringify(r);
    expect(raw).not.toMatch(/@|password|contact_email|_score|[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i);
    expect(textOf(r)).toContain("Tomasz Wierzbicki");
  });

  it("profil bez zgody na MCP istnieje w bazie i jest opublikowany (test nie jest pusty)", async () => {
    const row = await pool().query(`SELECT status, mcp_enabled FROM experts WHERE slug = $1`, [MCP_DISABLED]);
    expect(row.rows[0]).toEqual({ status: "published", mcp_enabled: false });
  });

  it("odrzuca niepoprawne wejście jako błąd narzędzia", async () => {
    const r = await call("search_experts", { query: "x".repeat(2001) });
    expect(r.isError).toBe(true);
    const r2 = await call("search_experts", { query: "prawnik", limit: 11 });
    expect(r2.isError).toBe(true);
  });
});

describe("MCP: get_expert_profile", () => {
  it("zwraca publiczny profil", async () => {
    const r = await call("get_expert_profile", { expert_id: EXPECTED });
    expect(r.isError).toBeFalsy();
    const p = r.structuredContent as { expert_id: string; name: string; services: unknown[]; profile_url: string };
    expect(p.name).toBe("Tomasz Wierzbicki");
    expect(p.expert_id).toMatch(/^exp_/);
    expect(p.services.length).toBeGreaterThan(0);
    expect(p.profile_url.startsWith(publicBaseUrl())).toBe(true);
    expect(JSON.stringify(r)).not.toMatch(/contact_email|portrait|photo/i);
    // Ten sam profil po publicznym identyfikatorze.
    const byId = await call("get_expert_profile", { expert_id: p.expert_id });
    expect((byId.structuredContent as { name: string }).name).toBe("Tomasz Wierzbicki");
  });

  it("profil bez zgody na MCP, nieznany i wewnętrzny identyfikator → not found", async () => {
    const internal = (await pool().query<{ id: string }>(`SELECT id FROM experts WHERE slug = $1`, [EXPECTED])).rows[0].id;
    for (const ref of [MCP_DISABLED, "nie-ma-takiego-profilu", internal]) {
      const r = await call("get_expert_profile", { expert_id: ref });
      expect(r.isError, ref).toBe(true);
      expect(textOf(r)).toMatch(/not found/i);
      expect(JSON.stringify(r)).not.toContain("Sikora");
    }
    for (const tool of ["get_available_slots", "get_booking_link"]) {
      const r = await call(tool, { expert_id: MCP_DISABLED, service_id: "svc_x" });
      expect(r.isError, tool).toBe(true);
    }
  });
});

describe("MCP: get_available_slots i get_booking_link", () => {
  let expertId = "";
  let serviceId = "";
  let slots: Slot[] = [];

  it("zwraca wolne terminy z identyfikatorami", async () => {
    const r = await call("get_available_slots", { expert_id: EXPECTED, days: 21 });
    expect(r.isError).toBeFalsy();
    const out = r.structuredContent as { expert_id: string; service: { service_id: string }; slots: Slot[]; timezone: string };
    expect(out.slots.length).toBeGreaterThan(0);
    expect(out.timezone).toBe("Europe/Warsaw");
    const starts = out.slots.map((s) => Date.parse(s.start));
    expect(starts).toEqual([...starts].sort((a, b) => a - b));
    expect(starts[0]).toBeGreaterThan(Date.now());
    for (const s of out.slots) expect(s.slot_id).toBe(`t${Date.parse(s.start) / 1000}`);
    ({ expert_id: expertId } = out);
    serviceId = out.service.service_id;
    slots = out.slots;

    const online = await call("get_available_slots", { expert_id: expertId, service_id: serviceId, mode: "online", days: 7 });
    expect(online.isError).toBeFalsy();
    for (const s of (online.structuredContent as { slots: Slot[] }).slots) expect(s.modes).toContain("online");
    expect((await call("get_available_slots", { expert_id: expertId, days: 22 })).isError).toBe(true);
  });

  it("buduje link do rezerwacji bez tworzenia rezerwacji i bez treści zapytania", async () => {
    const before = (await pool().query<{ n: number }>(`SELECT count(*)::int AS n FROM bookings`)).rows[0].n;
    const r = await call("get_booking_link", { expert_id: expertId, service_id: serviceId, slot_id: slots[0].slot_id });
    expect(r.isError).toBeFalsy();
    const out = r.structuredContent as { booking_url: string; slot: Slot | null };
    const url = new URL(out.booking_url);
    expect(out.booking_url.startsWith(`${publicBaseUrl()}/rezerwuj/${EXPECTED}?`)).toBe(true);
    expect(Object.fromEntries(url.searchParams)).toEqual({ usluga: serviceId, termin: slots[0].slot_id, src: "mcp" });
    expect(out.slot?.slot_id).toBe(slots[0].slot_id);
    for (const word of ["wspólnik", "wspolnik", "konflik", "Pozna", "prawnik"]) expect(decodeURIComponent(out.booking_url)).not.toContain(word);
    const after = (await pool().query<{ n: number }>(`SELECT count(*)::int AS n FROM bookings`)).rows[0].n;
    expect(after).toBe(before);

    const noSlot = await call("get_booking_link", { expert_id: expertId, service_id: serviceId });
    expect([...new URL((noSlot.structuredContent as { booking_url: string }).booking_url).searchParams.keys()]).toEqual(["usluga", "src"]);
  });

  it("zajęty lub nieistniejący termin → błąd z alternatywami", async () => {
    const past = `t${Math.floor(Date.now() / 1000) - 86_400}`;
    const r = await call("get_booking_link", { expert_id: expertId, service_id: serviceId, slot_id: past });
    expect(r.isError).toBe(true);
    expect(textOf(r)).toMatch(/no longer available/i);
    expect(r.structuredContent).toBeUndefined();
    const err = (JSON.parse(r.content[1].text ?? "{}") as { error: { code: string; alternatives: Slot[] } }).error;
    expect(err.code).toBe("slot_unavailable");
    expect(err.alternatives.length).toBeGreaterThan(0);

    expect((await call("get_booking_link", { expert_id: expertId, service_id: "svc_nie_ma" })).isError).toBe(true);
    expect((await call("get_booking_link", { expert_id: expertId, service_id: serviceId, slot_id: "jan@example.com" })).isError).toBe(true);
  });
});

describe("MCP: transport stdio", () => {
  it("uruchamia się przez npx tsx, mówi wyłącznie protokołem i odpowiada na wywołania", async () => {
    const env = Object.fromEntries(Object.entries(process.env).filter((e): e is [string, string] => typeof e[1] === "string"));
    const transport = new StdioClientTransport({ command: "npx", args: ["tsx", "src/mcp/stdio.ts"], env, stderr: "pipe" });
    const c = new Client({ name: "openprofile-stdio-test", version: "0.0.0" });
    const errors: Error[] = [];
    transport.onerror = (e) => errors.push(e);
    try {
      await c.connect(transport);
      expect(c.getServerVersion()?.name).toBe("openprofile");
      const { tools } = await c.listTools();
      expect(tools).toHaveLength(4);
      const r = (await c.callTool({ name: "search_experts", arguments: { query: QUERY, limit: 3 } })) as ToolResult;
      expect(r.isError).toBeFalsy();
      const urls = (r.structuredContent as unknown as SearchOut).results.map((x) => x.profile_url);
      expect(urls).toContain(`${publicBaseUrl()}/${EXPECTED}`);
      expect(urls).not.toContain(`${publicBaseUrl()}/${MCP_DISABLED}`);
      // Każda linia na stdout musiała być poprawnym komunikatem JSON-RPC — inaczej transport zgłosiłby błąd.
      expect(errors).toEqual([]);
    } finally {
      await c.close();
    }
  }, 60_000);
});
