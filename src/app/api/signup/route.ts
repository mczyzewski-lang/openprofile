import { z } from "zod";
import { signup } from "@/domain/profiles/owner";
import { anonId, jsonError, jsonOk, limited, sameOrigin } from "@/server/http";
import { ownerErrorResponse } from "@/server/owner";

const Body = z.object({
  email: z.string().max(254), password: z.string().max(200), name: z.string().max(120),
  utm: z.object({ source: z.string().max(80).optional(), medium: z.string().max(80).optional(), campaign: z.string().max(80).optional(), content: z.string().max(80).optional(), landing: z.string().max(80).optional() }).optional(),
  // Pole-pułapka na boty: prawdziwy użytkownik go nie widzi i nie wypełnia.
  website: z.string().max(200).optional(),
});

export async function POST(req: Request) {
  if (!(await sameOrigin())) return jsonError(403, "forbidden", "Nieprawidłowe źródło żądania.");
  const lim = await limited("signup", 6, 10 * 60_000);
  if (lim) return lim;
  const p = Body.safeParse(await req.json().catch(() => null));
  if (!p.success) return jsonError(400, "invalid", "Sprawdź wprowadzone dane.");
  if (p.data.website) return jsonOk({ ok: true });
  try {
    await signup({ ...p.data, anonId: await anonId() });
    return jsonOk({ ok: true });
  } catch (e) {
    return ownerErrorResponse(e);
  }
}
