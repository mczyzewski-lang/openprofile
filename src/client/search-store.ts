"use client";
import { useSyncExternalStore } from "react";
import type { ExplicitFilters } from "@/domain/search/interpret";
import type { SearchOutput } from "@/domain/search/service";
import type { CriterionView, SortKey } from "@/domain/search/types";

/**
 * Stan wyszukiwania żyje WYŁĄCZNIE w pamięci karty (moduł JS) — nie w adresie, nie w localStorage,
 * nie w sessionStorage. Przetrwa nawigację wewnątrz aplikacji („Wróć do wyników”), znika po odświeżeniu.
 */
export type SearchState = {
  query: string;
  explicit: ExplicitFilters;
  /** Żądanie oczekujące na wykonanie po przejściu na /szukaj. */
  pending: boolean;
  criteria: CriterionView[] | null;
  output: SearchOutput | null;
  sort: SortKey;
};

let state: SearchState = { query: "", explicit: {}, pending: false, criteria: null, output: null, sort: "match" };
const listeners = new Set<() => void>();

export const searchStore = {
  get: () => state,
  set(patch: Partial<SearchState>) {
    state = { ...state, ...patch };
    listeners.forEach((l) => l());
  },
  subscribe(l: () => void) {
    listeners.add(l);
    return () => listeners.delete(l);
  },
};

export function useSearchStore(): SearchState {
  return useSyncExternalStore(searchStore.subscribe, searchStore.get, searchStore.get);
}
