import type { Metadata } from "next";
import { Footer } from "@/components/Footer";
import { Header } from "@/components/Header";
import { brand } from "@/config";
import { BrandBoard } from "./BrandBoard";

export const metadata: Metadata = { title: "Identyfikacja — warianty logotypu", robots: { index: false, follow: false } };

export default function BrandPage() {
  return (
    <>
      <Header />
      <main id="tresc" className="container-page pb-20 pt-10 md:pt-14">
        <p className="eyebrow">Strona robocza</p>
        <h1 className="mt-2 text-[34px] font-extrabold leading-tight tracking-tight md:text-[44px]">Profile-ON — warianty logotypu</h1>
        <p className="mt-3 max-w-[720px] text-[17px] text-muted">Ekspert włącza swoją widoczność. Klient odnajduje właściwego człowieka. Każdy wariant używa tego samego motywu: przełącznika z konturem człowieka w kropce. Porównaj je i wybierz jeden — w aplikacji działa teraz wariant <strong className="text-ink">{brand.logoVariant === "classic" ? "A" : brand.logoVariant === "inside" ? "B" : brand.logoVariant === "outline" ? "C" : "D"}</strong> (zmiana: <code>brand.logoVariant</code> w <code>src/config.ts</code>).</p>
        <BrandBoard current={brand.logoVariant} />
      </main>
      <Footer />
    </>
  );
}
