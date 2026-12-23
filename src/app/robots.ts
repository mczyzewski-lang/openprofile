import type { MetadataRoute } from "next";
import { absoluteUrl, isShowcase } from "@/config";

export default function robots(): MetadataRoute.Robots {
  if (isShowcase()) return { rules: [{ userAgent: "*", disallow: "/" }] };
  return { rules: [{ userAgent: "*", allow: "/", disallow: ["/api/", "/panel", "/ads", "/szukaj", "/rezerwuj/", "/rezerwacja/", "/demo/", "/logowanie", "/dolacz"] }], sitemap: absoluteUrl("/sitemap.xml") };
}
