import { recordError } from "@/lib/errorLog";

/** Zapamiętuje błędy renderowania i tras (ścieżka bez parametrów, komunikat, skrót) — widać je w /api/health. */
export function onRequestError(err: unknown, request: { path: string }): void {
  const e = err as { message?: string; digest?: string };
  recordError({ at: new Date().toISOString(), path: String(request.path ?? "").split("?")[0], digest: String(e?.digest ?? ""), message: String(e?.message ?? err).slice(0, 400) });
}
