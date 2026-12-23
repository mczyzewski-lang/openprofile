import { cookies, headers } from "next/headers";
import { NextResponse } from "next/server";
import { publicBaseUrl } from "@/config";
import { rateLimit } from "./rate-limit";

export async function clientIp(): Promise<string> {
  const h = await headers();
  return h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip") || "local";
}

export async function anonId(): Promise<string | null> {
  return (await cookies()).get("op_aid")?.value ?? null;
}

export const jsonError = (status: number, code: string, message: string, extra: Record<string, unknown> = {}) =>
  NextResponse.json({ error: { code, message, ...extra } }, { status, headers: { "cache-control": "no-store" } });

export const jsonOk = (data: unknown, init: { status?: number } = {}) =>
  NextResponse.json(data, { status: init.status ?? 200, headers: { "cache-control": "no-store" } });

/** Limit żądań na adres IP; zwraca odpowiedź 429 albo null. */
export async function limited(bucket: string, max: number, windowMs = 60_000): Promise<NextResponse | null> {
  const ip = await clientIp();
  return rateLimit(`${bucket}:${ip}`, max, windowMs) ? null : jsonError(429, "rate_limited", "Za dużo prób. Spróbuj ponownie za chwilę.");
}

/** Ochrona mutacji przed żądaniami z obcych witryn: nagłówek Origin musi zgadzać się z adresem aplikacji. */
export async function sameOrigin(): Promise<boolean> {
  const h = await headers();
  const origin = h.get("origin");
  if (!origin) return true; // żądania bez Origin (np. narzędzia serwerowe) nie niosą ciasteczek przeglądarki
  try {
    const o = new URL(origin);
    return o.origin === new URL(publicBaseUrl()).origin || o.host === h.get("host");
  } catch {
    return false;
  }
}
