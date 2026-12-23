import type { MetadataRoute } from "next";
import { absoluteUrl, isDemoMode } from "@/config";

export default function robots(): MetadataRoute.Robots {
  if (isDemoMode()) return { rules: [{ userAgent: "*", disallow: "/" }] };
  return { rules: [{ userAgent: "*", allow: "/", disallow: ["/api/", "/panel", "/ads", "/szukaj", "/rezerwuj/", "/rezerwacja/", "/demo/", "/logowanie", "/dolacz"] }], sitemap: absoluteUrl("/sitemap.xml") };
}
