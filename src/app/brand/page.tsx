import type { Metadata } from "next";
import { Footer } from "@/components/Footer";
import { Header } from "@/components/Header";
import { Findable } from "@/components/brand/Findable";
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
        <section aria-labelledby="findable-h" className="mt-8">
          <h2 id="findable-h" className="text-[22px] font-bold">Animacja „Findable on…”</h2>
          <p className="mt-1 max-w-[640px] text-muted">Profil włącza się, a pod spodem przewijają się asystenci AI — najpierw najbardziej znani, potem kolejni, coraz bledsi. Używana na stronie dla profesjonalistów.</p>
          <div className="mt-4 grid gap-4 lg:grid-cols-2"><Findable variant={brand.logoVariant} size={52} /><Findable variant={brand.logoVariant} theme="light" size={52} /></div>
        </section>
        <BrandBoard current={brand.logoVariant} />
      </main>
      <Footer />
    </>
  );
}
