import { z } from "zod";
import { parseSlotId } from "@/domain/availability/slots";
import { BookingError, createBooking } from "@/domain/booking/bookings";
import { resolveExpertId, resolveService } from "@/domain/profiles/public";
import { now } from "@/lib/clock";
import { anonId, jsonError, jsonOk, limited, sameOrigin } from "@/server/http";

export const dynamic = "force-dynamic";

const Body = z.object({
  expert: z.string().min(1).max(80), service: z.string().min(1).max(80), slot: z.string().regex(/^t\d{9,11}$/),
  mode: z.enum(["online", "in_person"]), name: z.string().min(2).max(120), email: z.string().min(5).max(254),
  note: z.string().max(500).optional(), timezone: z.string().max(64).optional(),
  source: z.enum(["catalog", "direct_link", "mcp", "unknown"]).optional(), idempotencyKey: z.string().regex(/^[A-Za-z0-9_-]{8,80}$/),
  accept: z.literal(true),
});

/** Rezerwacja terminu. Dane klienta wyłącznie w treści żądania; dostępność sprawdzana ponownie w transakcji. */
export async function POST(req: Request) {
  if (!(await sameOrigin())) return jsonError(403, "forbidden", "Nieprawidłowe źródło żądania.");
  const lim = await limited("booking", 10);
  if (lim) return lim;
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    const f = parsed.error.issues[0]?.path[0];
    return jsonError(400, "invalid", f === "email" ? "Podaj poprawny adres e-mail." : f === "name" ? "Podaj imię." : f === "accept" ? "Zaakceptuj warunki rezerwacji." : "Sprawdź dane rezerwacji.", { field: f });
  }
  const d = parsed.data;
  const start = parseSlotId(d.slot);
  const expertId = await resolveExpertId(d.expert);
  const service = expertId ? await resolveService(expertId, d.service) : null;
  if (!start || !expertId || !service) return jsonError(404, "not_found", "Ten profil lub usługa nie przyjmuje teraz rezerwacji.");
  try {
    const r = await createBooking({ expertId, serviceId: service.id, start: start.toISOString(), mode: d.mode, name: d.name, email: d.email, note: d.note, timezone: d.timezone, source: d.source, idempotencyKey: d.idempotencyKey, anonId: await anonId() }, now());
    const b = r.booking;
    return jsonOk({ code: b.code, startsAt: b.starts_at.toISOString(), endsAt: b.ends_at.toISOString(), mode: b.mode, serviceName: b.service_name, priceMinor: b.price_minor, currency: b.currency, manageToken: r.manageToken, replay: r.replay }, { status: r.replay ? 200 : 201 });
  } catch (e) {
    if (e instanceof BookingError) return jsonError(e.status, e.code, e.message, { alternatives: e.alternatives });
    console.error("booking_failed", (e as Error).name);
    return jsonError(500, "server", "Nie udało się zapisać rezerwacji. Spróbuj ponownie.");
  }
}
