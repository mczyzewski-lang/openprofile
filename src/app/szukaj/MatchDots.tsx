"use client";
import { Portrait } from "@/components/Portrait";
import type { SearchResult } from "@/domain/search/types";

const COUNT = 22;
/** Pozycje kropek, które „włączają się” — rozrzucone, zawsze te same. */
const SPOTS = [3, 9, 15, 6, 19, 12];

/**
 * Wielu specjalistów jako szare kropki; po dopasowaniu kilka z nich włącza się na zielono
 * i zamienia w portrety osób z wyników. Czysto dekoracyjne — treść niosą nagłówek i lista.
 */
export function MatchDots({ loading, results }: { loading: boolean; results: SearchResult[] }) {
  const top = loading ? [] : results.slice(0, SPOTS.length);
  return (
    <div aria-hidden="true" data-testid="match-dots" className={`match-dots mt-3 ${loading ? "is-loading" : "is-done"}`}>
      {Array.from({ length: COUNT }, (_, i) => {
        const k = SPOTS.indexOf(i);
        const r = k >= 0 ? top[k] : undefined;
        return (
          <span key={i} className={`match-dot ${r ? "is-on" : ""}`} style={{ ["--i" as string]: i, ["--k" as string]: Math.max(0, k) }}>
            <i />
            {r && <span className="match-face"><Portrait name={r.name} portrait={r.portrait} photoUrl={r.photoUrl} size={30} /></span>}
          </span>
        );
      })}
    </div>
  );
}
