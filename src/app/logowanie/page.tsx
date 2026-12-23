import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Header } from "@/components/Header";
import { isDemoMode } from "@/config";
import { currentUser } from "@/server/auth";
import { LoginForm } from "./LoginForm";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Logowanie", robots: { index: false, follow: false } };

/** Dopuszczamy wyłącznie ścieżki względne w obrębie serwisu (jeden ukośnik na początku). */
function safeNext(raw: string | string[] | undefined): string | null {
  const v = Array.isArray(raw) ? raw[0] : raw;
  if (!v || v.length > 200) return null;
  if (!/^\/(?![/\\])/.test(v) || /[\\\u0000-\u001f]/.test(v)) return null;
  return v;
}

export default async function LoginPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const user = await currentUser();
  if (user) redirect("/panel");
  const next = safeNext(sp.next);
  const demo = isDemoMode();
  return (
    <>
      <Header minimal />
      <main id="tresc" className="container-page pb-20 pt-10 md:pt-16">
        <div className="mx-auto max-w-[440px]">
          <p className="eyebrow">Dla profesjonalistów</p>
          <h1 className="mt-3 text-[32px] font-extrabold md:text-[40px]">Zaloguj się</h1>
          <p className="mt-3 text-muted">Wejdź do panelu, aby edytować profil, usługi i terminy.</p>
          <LoginForm
            next={next}
            demoAccounts={demo ? [
              { id: "anna", label: "Anna Malinowska", note: "radczyni prawna · profil opublikowany", email: "anna@demo.openprofile.test", password: "demo1234", to: "/panel" },
              { id: "tomasz", label: "Tomasz Wierzbicki", note: "drugi profil demonstracyjny", email: "tomasz@demo.openprofile.test", password: "demo1234", to: "/panel" },
              { id: "admin", label: "Administrator", note: "warsztat reklam", email: "admin@demo.openprofile.test", password: "demo1234", to: "/ads" },
            ] : null}
          />
        </div>
      </main>
    </>
  );
}
