import { mailDelivers } from "@/domain/adapters/mail";
import type { Metadata } from "next";
import { Header } from "@/components/Header";
import { isDemoMode, publicBaseUrl } from "@/config";
import { currentUser } from "@/server/auth";
import { Wizard } from "./Wizard";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Stwórz bezpłatny profil", robots: { index: false, follow: false } };

const UTM = { source: "utm_source", medium: "utm_medium", campaign: "utm_campaign", content: "utm_content" } as const;

export default async function JoinPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const one = (k: string) => {
    const v = Array.isArray(sp[k]) ? sp[k]?.[0] : sp[k];
    return typeof v === "string" && v ? v.slice(0, 80) : undefined;
  };
  const utm: Partial<Record<keyof typeof UTM, string>> = {};
  for (const [k, param] of Object.entries(UTM) as [keyof typeof UTM, string][]) {
    const v = one(param);
    if (v) utm[k] = v;
  }
  const email = one("email");
  const user = await currentUser();
  return (
    <>
      <Header minimal />
      <main id="tresc" className="container-page pb-24 pt-8 md:pt-12">
        <Wizard
          loggedIn={!!user}
          isAdmin={user?.role === "admin"}
          demo={isDemoMode()}
          mailOff={!isDemoMode() && !mailDelivers()}
          baseUrl={publicBaseUrl()}
          utm={utm}
          emailStatus={email === "potwierdzony" ? "ok" : email === "blad" ? "error" : null}
        />
      </main>
    </>
  );
}
