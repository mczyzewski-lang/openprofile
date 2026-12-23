import { absoluteUrl } from "@/config";
import { adsToCsv, filterAds, listAds } from "@/domain/ads/repo";
import { adLink } from "@/domain/ads/seed";
import { pool } from "@/lib/db";
import { canAccessAds } from "@/server/auth";
import { jsonError } from "@/server/http";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  if (!(await canAccessAds())) return jsonError(404, "not_found", "Nie znaleziono.");
  const p = new URL(req.url).searchParams;
  try {
    const rows = filterAds(await listAds(pool()), {
      audience: p.get("audience"), benefit: p.get("benefit"), format: p.get("format"), q: (p.get("q") ?? "").slice(0, 200),
    });
    const csv = adsToCsv(rows, (id) => absoluteUrl(adLink(id)));
    return new Response(csv, {
      status: 200,
      headers: {
        "content-type": "text/csv; charset=utf-8",
        "content-disposition": 'attachment; filename="open-profile-ads.csv"',
        "cache-control": "no-store",
        "x-robots-tag": "noindex",
      },
    });
  } catch (e) {
    console.error("[ads] eksport:", (e as Error).message);
    return jsonError(500, "server_error", "Nie udało się przygotować eksportu.");
  }
}
