import { TAGS } from "./lexicon";
import { fnv1a, normalize, stems } from "./text";

export const LOCAL_DIMS = 256;
export const LOCAL_MODEL = "local-hash-v1";

/** Rozpoznaje pojęcia z leksykonu w dowolnym tekście (profil lub zapytanie). */
export function conceptsIn(text: string): string[] {
  const n = normalize(text);
  const out: string[] = [];
  for (const tag of TAGS) {
    if (tag.patterns.some((p) => new RegExp(p.startsWith("\\b") || p.startsWith("(") ? p : `\\b${p}`).test(n))) out.push(tag.key);
  }
  return out;
}

/**
 * Lokalny, deterministyczny wektor cech (bez AI): tematy słów, pary sąsiednich słów oraz pojęcia z leksykonu
 * rzutowane haszem do 256 wymiarów. Daje podobieństwo synonimów ujętych w leksykonie i działa bez kluczy API.
 * Gdy skonfigurowano zewnętrzny model, obok zapisywany jest embedding zewnętrzny (kolumna embedding_ext).
 */
export function localEmbed(text: string, concepts: string[] = [], extra: string[] = []): number[] {
  const v = new Array<number>(LOCAL_DIMS).fill(0);
  const add = (feature: string, w: number) => {
    const h = fnv1a(feature);
    v[h % LOCAL_DIMS] += (h & 0x80000000 ? -1 : 1) * w;
  };
  const st = stems(text);
  for (let i = 0; i < st.length; i++) {
    add(`w:${st[i]}`, 1);
    if (i + 1 < st.length) add(`b:${st[i]}_${st[i + 1]}`, 0.5);
  }
  for (const c of new Set([...concepts, ...conceptsIn(text)])) add(`c:${c}`, 3);
  for (const e of extra) add(`x:${e}`, 2);
  const norm = Math.sqrt(v.reduce((s, x) => s + x * x, 0));
  return norm === 0 ? v : v.map((x) => x / norm);
}

export const isZeroVector = (v: number[]): boolean => v.every((x) => x === 0);
