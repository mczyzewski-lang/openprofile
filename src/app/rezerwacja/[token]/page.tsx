import type { Metadata } from "next";
import Link from "next/link";
import { Footer } from "@/components/Footer";
import { Header } from "@/components/Header";
import { getBookingByToken } from "@/domain/booking/bookings";
import { now } from "@/lib/clock";
import { q1 } from "@/lib/db";
import { formatPrice } from "@/lib/format";
import { ManageBooking } from "./ManageBooking";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Twoja rezerwacja", robots: { index: false, follow: false }, referrer: "no-referrer" };

export default async function ManagePage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const found = await getBookingByToken(token, now());
  const b = found?.booking;
  const e = b ? await q1<{ public_id: string; slug: string; first_name: string; last_name: string; title: string; city: string; cancellation_policy: string; svc: string }>(
    `SELECT e.public_id, e.slug, e.first_name, e.last_name, e.title, e.city, e.cancellation_policy, s.public_id AS svc FROM experts e JOIN services s ON s.id = $2 WHERE e.id = $1`, [b.expert_id, b.service_id]) : null;
  return (
    <>
      <Header minimal />
      <main id="tresc" className="container-page pb-16 pt-8 md:pt-12">
        <div className="mx-auto max-w-[640px]">
          {!b || !e ? (
            <div className="text-center"><h1 className="text-[26px] font-bold">Nie znaleźliśmy tej rezerwacji</h1><p className="mt-3 text-muted">Sprawdź, czy link z wiadomości został skopiowany w całości.</p><Link href="/" className="btn btn-secondary mt-6">Strona główna</Link></div>
          ) : (
            <ManageBooking token={token} expired={found!.expired} booking={{ code: b.code, status: b.status, startsAt: b.starts_at.toISOString(), mode: b.mode, serviceName: b.service_name, price: formatPrice(b.price_minor, b.currency) }}
              expert={{ id: e.public_id, slug: e.slug, name: `${e.first_name} ${e.last_name}`, title: e.title, city: e.city, policy: e.cancellation_policy, serviceId: e.svc }} />
          )}
        </div>
      </main>
      <Footer />
    </>
  );
}
