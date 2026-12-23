import type { MetadataRoute } from "next";
import { absoluteUrl } from "@/config";
import { CATEGORIES } from "@/domain/search/lexicon";
import { q } from "@/lib/db";

export const dynamic = "force-dynamic";

/** Tylko opublikowane profile z włączonym indeksowaniem; bez danych demonstracyjnych. */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const rows = await q<{ slug: string; updated_at: Date }>(`SELECT slug, updated_at FROM experts WHERE status = 'published' AND indexing_enabled AND NOT is_demo ORDER BY slug LIMIT 5000`).catch(() => []);
  return [
    ...["/", "/dla-profesjonalistow", "/zasady-rankingu", "/pomoc"].map((p) => ({ url: absoluteUrl(p) })),
    ...CATEGORIES.map((c) => ({ url: absoluteUrl(`/specjalisci/${c.slug}`) })),
    ...rows.map((r) => ({ url: absoluteUrl(`/${r.slug}`), lastModified: r.updated_at })),
  ];
}
