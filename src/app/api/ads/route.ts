import { absoluteUrl } from "@/config";
import { listAds } from "@/domain/ads/repo";
import { adLink } from "@/domain/ads/seed";
import { pool } from "@/lib/db";
import { canAccessAds } from "@/server/auth";
import { jsonError, jsonOk } from "@/server/http";

export const dynamic = "force-dynamic";

export async function GET() {
  if (!(await canAccessAds())) return jsonError(404, "not_found", "Nie znaleziono.");
  try {
    const ads = (await listAds(pool())).map((a) => ({ ...a, link: absoluteUrl(adLink(a.id)) }));
    return jsonOk({ ads, total: ads.length });
  } catch (e) {
    console.error("[ads] lista:", (e as Error).message);
    return jsonError(500, "server_error", "Nie udało się wczytać kreacji.");
  }
}
