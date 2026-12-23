import { BookingError } from "@/domain/booking/bookings";
import { OwnerError } from "@/domain/profiles/owner";
import { currentUser, type SessionUser } from "./auth";
import { jsonError } from "./http";

export async function requireUser(): Promise<SessionUser | Response> {
  const u = await currentUser();
  return u ?? jsonError(401, "unauthorized", "Zaloguj się, aby kontynuować.");
}

export function ownerErrorResponse(e: unknown): Response {
  if (e instanceof OwnerError) return jsonError(e.status, e.code, e.message, { details: e.details });
  if (e instanceof BookingError) return jsonError(e.status, e.code, e.message, { alternatives: e.alternatives });
  console.error("[owner] błąd:", (e as Error).message);
  return jsonError(500, "server_error", "Coś poszło nie tak. Spróbuj ponownie.");
}
