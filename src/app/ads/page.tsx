import { notFound } from "next/navigation";
import { Footer } from "@/components/Footer";
import { Header } from "@/components/Header";
import { absoluteUrl } from "@/config";
import { listAds } from "@/domain/ads/repo";
import { adLink } from "@/domain/ads/seed";
import { pool } from "@/lib/db";
import { canAccessAds } from "@/server/auth";
import { AdsWorkspace } from "./AdsWorkspace";

export const metadata = { title: "Ads — warsztat reklam", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default async function AdsPage() {
  if (!(await canAccessAds())) notFound();
  const ads = (await listAds(pool())).map((a) => ({ ...a, link: absoluteUrl(adLink(a.id)) }));
  return (
    <>
      <Header />
      <main id="tresc" className="pb-20 pt-8 md:pt-12">
        <div className="container-page !max-w-[1400px]">
        <p className="eyebrow">Narzędzie robocze zespołu</p>
        <h1 className="mt-3 text-[32px] font-extrabold md:text-[44px]">Warsztat reklam</h1>
        <p className="mt-3 max-w-[720px] text-[17px] text-muted">
          Kreacje startowe do pozyskiwania ekspertów: teksty, podgląd w proporcjach Meta, linki z UTM, statusy i notatki zespołu.
        </p>
        <div className="mt-6 grid gap-3 md:grid-cols-2">
          <div className="rounded-lg bg-soft px-5 py-4">
            <p className="text-[13px] font-bold uppercase tracking-[0.06em] text-accent-strong">Podstawowa miara testu</p>
            <p className="mt-1 text-[16px] font-semibold">Koszt aktywowanego eksperta z opublikowaną usługą i wolnym terminem.</p>
          </div>
          <div className="card px-5 py-4">
            <p className="text-[13px] font-bold uppercase tracking-[0.06em] text-muted">Jak to działa</p>
            <p className="mt-1 text-[15px] text-muted">
              Warsztat nie jest połączony z żadnym kontem reklamowym i nie pokazuje wyników kampanii. Statusy i notatki wpisuje zespół ręcznie.
            </p>
          </div>
        </div>
        <AdsWorkspace initialAds={ads} />
        </div>
      </main>
      <Footer />
    </>
  );
}
