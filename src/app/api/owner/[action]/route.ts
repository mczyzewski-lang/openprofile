import { calendarStatus } from "@/domain/adapters/calendar";
import { listBookingsForExpert, setBookingStatusByOwner } from "@/domain/booking/bookings";
import * as owner from "@/domain/profiles/owner";
import { now } from "@/lib/clock";
import { anonId, jsonError, jsonOk, limited, sameOrigin } from "@/server/http";
import { ownerErrorResponse, requireUser } from "@/server/owner";

export const dynamic = "force-dynamic";

/** GET /api/owner/me — komplet danych panelu właściciela (tylko własny profil). */
export async function GET(_req: Request, ctx: { params: Promise<{ action: string }> }) {
  const { action } = await ctx.params;
  if (action !== "me") return jsonError(404, "not_found", "Nie znaleziono.");
  const user = await requireUser();
  if (user instanceof Response) return user;
  try {
    const actor = { userId: user.id, role: user.role };
    const expert = await owner.getOwnExpert(actor);
    if (!expert) return jsonOk({ user, expert: null });
    const [checklist, stats, bookings, calendar] = await Promise.all([
      owner.publishChecklist(actor), owner.ownerStats(actor, expert.id), listBookingsForExpert(expert.id), calendarStatus(expert.id, now()),
    ]);
    return jsonOk({
      user, expert, checklist, stats, calendar, now: now().toISOString(),
      bookings: bookings.map((b) => ({
        id: b.id, code: b.code, startsAt: b.starts_at.toISOString(), endsAt: b.ends_at.toISOString(), mode: b.mode, status: b.status, clientName: b.client_name,
        clientEmail: b.client_email, clientNote: b.client_note, serviceName: b.service_name, priceMinor: b.price_minor, currency: b.currency, source: b.source,
      })),
    });
  } catch (e) {
    return ownerErrorResponse(e);
  }
}

/**
 * POST /api/owner/{akcja} — mutacje profilu. Każda akcja sprawdza sesję, a moduł domenowy — właściciela zasobu.
 * Treść: JSON { expertId, ... }.
 */
export async function POST(req: Request, ctx: { params: Promise<{ action: string }> }) {
  const { action } = await ctx.params;
  if (!(await sameOrigin())) return jsonError(403, "forbidden", "Nieprawidłowe źródło żądania.");
  const lim = await limited("owner", 120);
  if (lim) return lim;
  const user = await requireUser();
  if (user instanceof Response) return user;
  const actor = { userId: user.id, role: user.role };
  const b = ((await req.json().catch(() => null)) ?? {}) as Record<string, unknown>;
  const expertId = String(b.expertId ?? "");
  const aid = await anonId();
  try {
    switch (action) {
      case "profile.update": await owner.updateProfile(actor, expertId, b.patch); break;
      case "slug.check": {
        const slug = owner.slugify(String(b.slug ?? ""));
        const free = await owner.isSlugFree(slug, expertId || null);
        return jsonOk({ slug, free, suggestion: free ? slug : await owner.suggestSlug(slug || "profil", expertId || null) });
      }
      case "facts.propose": return jsonOk(await owner.proposeFromInterview(actor, expertId, (b.answers ?? {}) as owner.InterviewAnswers));
      case "facts.add": return jsonOk({ id: await owner.addFact(actor, expertId, b.fact) });
      case "facts.update": await owner.updateFact(actor, expertId, String(b.factId ?? ""), { approved: typeof b.approved === "boolean" ? b.approved : undefined, text: typeof b.text === "string" ? b.text : undefined }); break;
      case "facts.delete": await owner.deleteFact(actor, expertId, String(b.factId ?? "")); break;
      case "service.save": return jsonOk({ id: await owner.saveService(actor, expertId, b.serviceId ? String(b.serviceId) : null, b.service) });
      case "service.delete": await owner.deleteService(actor, expertId, String(b.serviceId ?? "")); break;
      case "rules.set": await owner.setWeeklyRules(actor, expertId, b.rules, aid); break;
      case "exception.add": await owner.addException(actor, expertId, b.exception); break;
      case "exception.delete": await owner.deleteException(actor, expertId, String(b.exceptionId ?? "")); break;
      case "visibility.set": await owner.setVisibility(actor, expertId, { mcpEnabled: typeof b.mcpEnabled === "boolean" ? b.mcpEnabled : undefined, indexingEnabled: typeof b.indexingEnabled === "boolean" ? b.indexingEnabled : undefined }); break;
      case "verification.simulate": await owner.simulateVerification(actor, expertId); break;
      case "verification.request": await owner.requestVerification(actor, expertId, String(b.note ?? "")); break;
      case "publish": return jsonOk(await owner.publish(actor, expertId, aid));
      case "withdraw": await owner.withdraw(actor, expertId); break;
      case "pro.interest": await owner.saveProInterest(actor, Array.isArray(b.features) ? b.features.map(String) : [], String(b.note ?? ""), aid); break;
      case "email.resend": await owner.sendVerifyEmail(user.id); break;
      case "booking.status": {
        const status = String(b.status ?? "");
        if (!["cancelled", "completed", "no_show", "confirmed"].includes(status)) return jsonError(400, "invalid", "Nieznany status.");
        await setBookingStatusByOwner(actor, String(b.bookingId ?? ""), status as "cancelled", now());
        break;
      }
      default: return jsonError(404, "not_found", "Nieznana akcja.");
    }
    return jsonOk({ ok: true });
  } catch (e) {
    return ownerErrorResponse(e);
  }
}
