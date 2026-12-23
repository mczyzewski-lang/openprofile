import { z } from "zod";
import { parseSlotId } from "@/domain/availability/slots";
import { BookingError, cancelByToken, rescheduleByToken } from "@/domain/booking/bookings";
import { now } from "@/lib/clock";
import { jsonError, jsonOk, limited, sameOrigin } from "@/server/http";

export const dynamic = "force-dynamic";
const Body = z.discriminatedUnion("action", [
  z.object({ action: z.literal("cancel") }),
  z.object({ action: z.literal("reschedule"), slot: z.string().regex(/^t\d{9,11}$/) }),
]);

/** Odwołanie lub zmiana terminu przez klienta — uprawnia do tego wyłącznie token z wiadomości. */
export async function POST(req: Request, ctx: { params: Promise<{ token: string }> }) {
  if (!(await sameOrigin())) return jsonError(403, "forbidden", "Nieprawidłowe źródło żądania.");
  const lim = await limited("manage", 20);
  if (lim) return lim;
  const { token } = await ctx.params;
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return jsonError(400, "invalid", "Nieprawidłowe dane.");
  try {
    const d = parsed.data;
    const b = d.action === "cancel" ? await cancelByToken(token, now()) : await rescheduleByToken(token, parseSlotId(d.slot)?.toISOString() ?? "", now());
    return jsonOk({ status: b.status, startsAt: b.starts_at.toISOString(), endsAt: b.ends_at.toISOString() });
  } catch (e) {
    if (e instanceof BookingError) return jsonError(e.status, e.code, e.message, { alternatives: e.alternatives });
    console.error("manage_failed", (e as Error).name);
    return jsonError(500, "server", "Nie udało się zapisać zmiany. Spróbuj ponownie.");
  }
}
