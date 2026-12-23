import { z } from "zod";
import { CriterionSchema, searchExperts } from "@/domain/search/service";
import { anonId, jsonError, jsonOk, limited, sameOrigin } from "@/server/http";

export const dynamic = "force-dynamic";

const Body = z.object({
  query: z.string().max(2000).optional(),
  criteria: z.array(CriterionSchema).max(24).optional(),
  detail: z.string().max(300).optional(),
  explicit: z.object({
    mode: z.enum(["any", "online", "in_person"]).optional(),
    city: z.string().max(60).nullable().optional(),
    when: z.enum(["any", "today", "this_week", "days_7", "days_14"]).optional(),
    professions: z.array(z.string().max(60)).max(6).optional(),
    category: z.string().max(60).optional(),
  }).optional(),
  sort: z.enum(["match", "soonest", "price"]).optional(),
  limit: z.number().int().min(1).max(20).optional(),
  offset: z.number().int().min(0).max(200).optional(),
  timezone: z.string().max(64).optional(),
});

/**
 * Wyszukiwanie wyłącznie przez POST: opis sprawy nie trafia do adresu, referrera ani logów serwera.
 * Treść zapytania nie jest nigdzie utrwalana.
 */
export async function POST(req: Request) {
  if (!(await sameOrigin())) return jsonError(403, "forbidden", "Nieprawidłowe źródło żądania.");
  const lim = await limited("search", 40);
  if (lim) return lim;
  let parsed;
  try {
    parsed = Body.safeParse(await req.json());
  } catch {
    return jsonError(400, "invalid", "Nieprawidłowe dane.");
  }
  if (!parsed.success) return jsonError(400, "invalid", "Nieprawidłowe dane wyszukiwania.");
  try {
    const out = await searchExperts({ ...parsed.data, channel: "web", anonId: await anonId() });
    return jsonOk(out);
  } catch (e) {
    console.error("[search] błąd:", (e as Error).name); // bez treści zapytania
    return jsonError(500, "search_failed", "Nie udało się wykonać wyszukiwania.");
  }
}
