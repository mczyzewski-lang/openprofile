/**
 * Prosty limiter w pamięci procesu (okno stałe). Wystarcza dla jednej instancji;
 * przy wielu instancjach należy go zastąpić wspólnym magazynem (ograniczenie opisane w README).
 */
type G = typeof globalThis & { __opRate?: Map<string, { n: number; reset: number }> };
const store = () => ((globalThis as G).__opRate ??= new Map());

export function rateLimit(key: string, max: number, windowMs: number): boolean {
  const s = store();
  const now = Date.now();
  const cur = s.get(key);
  if (!cur || cur.reset <= now) {
    if (s.size > 20_000) for (const [k, v] of s) if (v.reset <= now) s.delete(k);
    s.set(key, { n: 1, reset: now + windowMs });
    return true;
  }
  cur.n++;
  return cur.n <= max;
}
