import type { Metadata, Viewport } from "next";
import { brand, isDemoMode, publicBaseUrl } from "@/config";
import { m } from "@/i18n";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL(publicBaseUrl()),
  title: { default: `${brand.name} — ${m.home.h1}`, template: `%s · ${brand.name}` },
  description: m.home.sub,
  openGraph: { siteName: brand.name, locale: "pl_PL", type: "website" },
  // Wersja demonstracyjna nie jest indeksowana.
  robots: isDemoMode() ? { index: false, follow: false } : undefined,
};
export const viewport: Viewport = { themeColor: brand.colors.bg, width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang={brand.lang}>
      <body className="min-h-dvh">
        {isDemoMode() && (
          <p className="bg-ink px-4 py-1.5 text-center text-[12.5px] font-medium text-white">{m.demo.banner}</p>
        )}
        {children}
      </body>
    </html>
  );
}
