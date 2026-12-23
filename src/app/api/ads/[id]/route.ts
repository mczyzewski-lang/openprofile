import { z } from "zod";
import { absoluteUrl } from "@/config";
import { AD_ID_RE, AD_NOTES_MAX, AD_STATUSES, updateAd } from "@/domain/ads/repo";
import { adLink } from "@/domain/ads/seed";
import { pool } from "@/lib/db";
import { canAccessAds } from "@/server/auth";
import { jsonError, jsonOk, limited, sameOrigin } from "@/server/http";

export const dynamic = "force-dynamic";

const Body = z
  .object({ status: z.enum(AD_STATUSES).optional(), notes: z.string().max(AD_NOTES_MAX).optional() })
  .strict()
  .refine((b) => b.status !== undefined || b.notes !== undefined, { message: "Podaj status lub notatki." });

export async function PATCH(req: Request, ctx: { params: Promise<{ id: string }> }) {
  if (!(await canAccessAds())) return jsonError(404, "not_found", "Nie znaleziono.");
  if (!(await sameOrigin())) return jsonError(403, "forbidden", "Żądanie z niedozwolonego źródła.");
  const tooMany = await limited("ads-patch", 120);
  if (tooMany) return tooMany;

  const { id } = await ctx.params;
  if (!AD_ID_RE.test(id)) return jsonError(400, "invalid_id", "Nieprawidłowy identyfikator kreacji.");

  let raw: unknown;
  try {
    raw = await req.json();
  } catch {
    return jsonError(400, "invalid_json", "Nieprawidłowa treść żądania.");
  }
  const parsed = Body.safeParse(raw);
  if (!parsed.success) return jsonError(400, "invalid_body", `Nieprawidłowe dane. Notatka może mieć najwyżej ${AD_NOTES_MAX} znaków.`);

  try {
    const ad = await updateAd(pool(), id, parsed.data);
    if (!ad) return jsonError(404, "not_found", "Nie znaleziono kreacji.");
    return jsonOk({ ad: { ...ad, link: absoluteUrl(adLink(ad.id)) } });
  } catch (e) {
    console.error("[ads] zapis:", (e as Error).message);
    return jsonError(500, "server_error", "Nie udało się zapisać zmian.");
  }
}
