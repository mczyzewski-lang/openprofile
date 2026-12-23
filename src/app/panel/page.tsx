import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Header } from "@/components/Header";
import { currentUser } from "@/server/auth";
import { PanelApp } from "./PanelApp";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Panel", robots: { index: false, follow: false } };

export default async function PanelPage() {
  const user = await currentUser();
  if (!user) redirect("/logowanie?next=/panel");
  return (
    <>
      <Header />
      <main id="tresc" className="container-page pb-24 pt-8 md:pt-12">
        <PanelApp userName={user.name} />
      </main>
    </>
  );
}
