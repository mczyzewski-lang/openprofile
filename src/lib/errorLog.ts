/** Ostatnie błędy serwera w pamięci procesu — do diagnozy na wdrożeniu pokazowym. Bez treści zapytań i danych osobowych. */
export type LoggedError = { at: string; path: string; digest: string; message: string };
type G = typeof globalThis & { __ponErrors?: LoggedError[] };

export function recordError(e: LoggedError): void {
  const g = globalThis as G;
  g.__ponErrors = [e, ...(g.__ponErrors ?? [])].slice(0, 20);
}
export const recentErrors = (): LoggedError[] => (globalThis as G).__ponErrors ?? [];
