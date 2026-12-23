import { absoluteUrl } from "@/config";
import { getBookingByToken, placeLabel } from "@/domain/booking/bookings";
import { bookingIcs } from "@/domain/booking/ics";
import { now } from "@/lib/clock";
import { q1 } from "@/lib/db";
import { jsonError, limited } from "@/server/http";

export const dynamic = "force-dynamic";

export async function GET(_req: Request, ctx: { params: Promise<{ token: string }> }) {
  const lim = await limited("ics", 30);
  if (lim) return lim;
  const { token } = await ctx.params;
  const found = await getBookingByToken(token, now());
  if (!found) return jsonError(404, "not_found", "Nie znaleziono rezerwacji.");
  const b = found.booking;
  const e = await q1<{ first_name: string; last_name: string; city: string }>(`SELECT first_name, last_name, city FROM experts WHERE id = $1`, [b.expert_id]);
  const ics = bookingIcs({ code: b.code, startsAt: b.starts_at, endsAt: b.ends_at, serviceName: b.service_name, expertName: `${e?.first_name} ${e?.last_name}`, place: placeLabel(b.mode, e?.city ?? ""), url: absoluteUrl("/pomoc"), createdAt: b.created_at, cancelled: b.status === "cancelled" });
  return new Response(ics, { headers: { "content-type": "text/calendar; charset=utf-8", "content-disposition": `attachment; filename="rezerwacja-${b.code}.ics"`, "cache-control": "no-store", "referrer-policy": "no-referrer" } });
}
