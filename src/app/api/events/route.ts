import { z } from "zod";
import { track } from "@/domain/events";
import { resolveExpertId } from "@/domain/profiles/public";
import { anonId, jsonError, jsonOk, limited, sameOrigin } from "@/server/http";

const Body = z.object({
  name: z.enum(["profile_viewed", "slot_selected", "profile_link_copied", "shared_profile_to_search", "onboarding_started"]),
  expert: z.string().max(80).optional(),
  source: z.enum(["catalog", "direct_link", "mcp", "unknown"]).optional(),
});

/** Zdarzenia z przeglądarki: tylko nazwa z białej listy, profil i neutralne źródło wejścia. */
export async function POST(req: Request) {
  if (!(await sameOrigin())) return jsonError(403, "forbidden", "Nieprawidłowe źródło żądania.");
  const lim = await limited("events", 120);
  if (lim) return lim;
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return jsonError(400, "invalid", "Nieprawidłowe zdarzenie.");
  const expertId = parsed.data.expert ? await resolveExpertId(parsed.data.expert) : null;
  await track(parsed.data.name, { anonId: await anonId(), expertId, props: parsed.data.source ? { source: parsed.data.source } : {} });
  return jsonOk({ ok: true });
}
