import type { OwnExpert } from "@/domain/profiles/owner";

export type Checklist = { ok: boolean; missing: string[]; warnings: string[] };
export type Me = { user: { id: string; email: string; name: string; role: "owner" | "admin" }; expert: OwnExpert | null; checklist?: Checklist };
export type Answers = { clients: string; endToEnd: string; notDoing: string; collaborators: string; proof: string };
export type AnswerKey = keyof Answers;

export class ApiError extends Error {
  constructor(message: string, public code: string, public details: string[] = [], public status = 0) {
    super(message);
  }
}

async function parse<T>(res: Response): Promise<T> {
  const data = (await res.json().catch(() => null)) as { error?: { code?: string; message?: string; details?: string[] } } | null;
  if (!res.ok || !data || data.error) {
    throw new ApiError(data?.error?.message ?? "Coś poszło nie tak. Spróbuj ponownie.", data?.error?.code ?? "server_error", data?.error?.details ?? [], res.status);
  }
  return data as T;
}

async function send<T>(url: string, init: RequestInit): Promise<T> {
  let res: Response;
  try {
    res = await fetch(url, { ...init, credentials: "same-origin", cache: "no-store" });
  } catch {
    throw new ApiError("Brak połączenia z serwerem. Sprawdź internet i spróbuj ponownie.", "network");
  }
  return parse<T>(res);
}

export const postJson = <T,>(url: string, body: unknown) =>
  send<T>(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });

/** POST /api/owner/{akcja} — zawsze z identyfikatorem własnego profilu. */
export const ownerAction = <T = { ok: true }>(action: string, expertId: string, body: Record<string, unknown> = {}) =>
  postJson<T>(`/api/owner/${action}`, { expertId, ...body });

export const loadMe = () => send<Me>("/api/owner/me", { method: "GET" });

export const errorText = (e: unknown) => (e instanceof ApiError ? e.message : "Coś poszło nie tak. Spróbuj ponownie.");

/** Kopiowanie z zapasową ścieżką dla przeglądarek bez Clipboard API. */
export async function copyText(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch { /* próbujemy starszą metodą */ }
  try {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.setAttribute("readonly", "");
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand("copy");
    ta.remove();
    return ok;
  } catch {
    return false;
  }
}

/** Ten sam kształt co po stronie serwera: małe litery, bez znaków diakrytycznych, myślniki. */
export function slugifyClient(input: string): string {
  return input.toLowerCase().replace(/ł/g, "l").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+/, "").slice(0, 60);
}

export function priceLabel(minor: number | null): string {
  if (minor == null) return "Wycena indywidualna";
  const v = minor / 100;
  return `${new Intl.NumberFormat("pl-PL", { minimumFractionDigits: Number.isInteger(v) ? 0 : 2, maximumFractionDigits: 2 }).format(v)} zł`;
}

export function placeLabel(online: boolean, inPerson: boolean, city: string): string {
  if (online && inPerson) return city ? `${city} i online` : "Online i na miejscu";
  if (inPerson) return city || "Na miejscu";
  return "Online";
}
