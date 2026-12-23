import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Footer } from "@/components/Footer";
import { Header } from "@/components/Header";
import { getPublicProfile } from "@/domain/profiles/public";
import { BookingFlow } from "./BookingFlow";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Rezerwacja terminu", robots: { index: false, follow: false } };

export default async function BookPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const p = await getPublicProfile(slug);
  if (!p) notFound();
  const services = p.services.filter((s) => s.bookable);
  return (
    <>
      <Header minimal />
      <main id="tresc" className="container-page pb-16 pt-6 md:pt-10">
        <BookingFlow expert={{ id: p.expertId, slug: p.slug, name: p.name, title: p.title, city: p.city, portrait: p.portrait, photoUrl: p.photoUrl, cancellationPolicy: p.cancellationPolicy, offersOnline: p.offersOnline, offersInPerson: p.offersInPerson, address: p.locations[0]?.address ?? "" }} services={services} />
      </main>
      <Footer />
    </>
  );
}
