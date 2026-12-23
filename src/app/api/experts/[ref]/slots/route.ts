import { slotId } from "@/domain/availability/slots";
import { nextSlots } from "@/domain/booking/bookings";
import { resolveExpertId, resolveService } from "@/domain/profiles/public";
import { q1 } from "@/lib/db";
import { now } from "@/lib/clock";
import { jsonError, jsonOk, limited } from "@/server/http";

export const dynamic = "force-dynamic";

/** Wolne terminy usługi w najbliższych 21 dniach. Tylko opublikowane profile i aktywne usługi. */
export async function GET(req: Request, ctx: { params: Promise<{ ref: string }> }) {
  const lim = await limited("slots", 90);
  if (lim) return lim;
  const { ref } = await ctx.params;
  const url = new URL(req.url);
  const serviceRef = url.searchParams.get("service") ?? "";
  const modeParam = url.searchParams.get("mode");
  const mode = modeParam === "online" || modeParam === "in_person" ? modeParam : null;
  const expertId = await resolveExpertId(ref);
  if (!expertId) return jsonError(404, "not_found", "Nie znaleziono profilu.");
  const service = await resolveService(expertId, serviceRef);
  if (!service || !service.bookable) return jsonError(404, "not_found", "Ta usługa nie jest dostępna do rezerwacji.");
  const e = await q1<{ timezone: string }>(`SELECT timezone FROM experts WHERE id = $1`, [expertId]);
  const slots = await nextSlots(expertId, { durationMin: service.duration_min, mode: service.mode }, now(), { mode, days: 21 });
  return jsonOk({
    timezone: e?.timezone ?? "Europe/Warsaw", generatedAt: now().toISOString(),
    slots: slots.map((s) => ({ id: slotId(s.start), start: s.start.toISOString(), end: s.end.toISOString(), modes: s.modes })),
  });
}
