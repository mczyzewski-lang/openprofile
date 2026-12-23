/* eslint-disable @next/next/no-img-element */
/**
 * Portret eksperta. Gdy brak zdjęcia, rysujemy spokojną lokalną ilustrację (bez twarzy prawdziwych osób)
 * wyprowadzoną deterministycznie z identyfikatora profilu; ostatecznie — monogram.
 */
const BG = ["#EAF4EF", "#F3EBDD", "#E6EDF3", "#F5E7E0", "#ECEAF3", "#E7F0E2", "#F4EEDC"];
const SKIN = ["#F3D6BD", "#EAC3A2", "#DDAA85", "#C98F68", "#F7E0CC", "#B57A55"];
const HAIR = ["#2A2019", "#463224", "#6A4930", "#8B6B45", "#1F1F1F", "#A9A49C", "#B2613B", "#D9B777"];
const TOP = ["#12634F", "#2F4858", "#7A4E3A", "#3D405B", "#5B7065", "#8D5B4C", "#F4F1EA", "#1F3A33", "#B08968"];

function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}

export type PortraitProps = {
  name: string;
  portrait?: Record<string, unknown> | null;
  photoUrl?: string | null;
  size?: number;
  className?: string;
  rounded?: "full" | "xl";
};

export function Portrait({ name, portrait, photoUrl, size = 72, className = "", rounded = "full" }: PortraitProps) {
  const r = rounded === "full" ? "9999px" : "20px";
  const style = { width: size, height: size, borderRadius: r, flex: "none" } as const;
  if (photoUrl) {
    return <img src={photoUrl} alt={`Zdjęcie: ${name}`} width={size} height={size} style={{ ...style, objectFit: "cover" }} className={className} />;
  }
  const seed = typeof portrait?.seed === "string" ? portrait.seed : name;
  const g = portrait?.g === "f" ? "f" : portrait?.g === "m" ? "m" : null;
  if (!g) {
    const initials = name.split(/\s+/).map((p) => p[0]).filter(Boolean).slice(0, 2).join("").toUpperCase();
    return (
      <span role="img" aria-label={`Monogram: ${name}`} style={{ ...style, background: BG[hash(seed) % BG.length], fontSize: size * 0.36 }} className={`inline-flex items-center justify-center font-bold text-accent-strong ${className}`}>
        {initials}
      </span>
    );
  }
  const h = hash(seed);
  const pick = <T,>(arr: T[], shift: number) => arr[(h >>> shift) % arr.length];
  const bg = pick(BG, 0), skin = pick(SKIN, 3), hair = pick(HAIR, 7), top = pick(TOP, 11);
  const style3 = (h >>> 15) % 3;
  const shade = "rgba(23,40,34,0.10)";
  return (
    <svg role="img" aria-label={`Ilustracja portretowa: ${name}`} viewBox="0 0 120 120" style={style} className={className}>
      <rect width="120" height="120" fill={bg} />
      {/* włosy z tyłu */}
      {g === "f" && style3 === 0 && <path d="M34 54c0-20 11-31 26-31s26 11 26 31v34c0 4-3 6-6 6H40c-3 0-6-2-6-6z" fill={hair} />}
      {g === "f" && style3 === 1 && <path d="M36 52c0-19 10-29 24-29s24 10 24 29v16c0 3-2 5-5 5H41c-3 0-5-2-5-5z" fill={hair} />}
      {g === "f" && style3 === 2 && <circle cx="60" cy="22" r="10" fill={hair} />}
      {/* ramiona */}
      <path d="M18 120c0-22 18-32 42-32s42 10 42 32z" fill={top} />
      <path d="M49 88c3 6 7 9 11 9s8-3 11-9l-11-3z" fill={top === "#F4F1EA" ? "#E4DFD3" : shade} />
      {/* szyja */}
      <path d="M52 70h16v16c0 4-4 8-8 8s-8-4-8-8z" fill={skin} />
      <path d="M52 76c5 4 11 4 16 0v5c-5 4-11 4-16 0z" fill={shade} />
      {/* głowa */}
      <ellipse cx="60" cy="52" rx="18.5" ry="22" fill={skin} />
      {/* włosy z przodu */}
      {g === "f" && style3 === 0 && <path d="M41 50c0-14 8-23 19-23s19 9 19 23c-4-9-11-13-22-13-7 0-12 4-16 13z" fill={hair} />}
      {g === "f" && style3 === 1 && <path d="M41 52c-1-16 7-26 19-26s20 10 19 26c-3-8-7-12-12-14-8 5-17 6-26 14z" fill={hair} />}
      {g === "f" && style3 === 2 && <path d="M41 50c0-15 8-23 19-23s19 8 19 23c-2-8-8-14-19-14s-17 6-19 14z" fill={hair} />}
      {g === "m" && style3 === 0 && <path d="M41 48c-1-13 7-21 19-21s20 8 19 21c-2-6-5-10-9-11-9 3-20 2-29 11z" fill={hair} />}
      {g === "m" && style3 === 1 && <path d="M41 47c0-12 8-20 19-20s19 8 19 20c-3-7-9-11-19-11s-16 4-19 11z" fill={hair} />}
      {g === "m" && style3 === 2 && (<>
        <path d="M42 46c0-11 8-18 18-18s18 7 18 18c-3-6-9-9-18-9s-15 3-18 9z" fill={hair} />
        <path d="M43 58c1 10 8 17 17 17s16-7 17-17c-2 6-8 9-17 9s-15-3-17-9z" fill={hair} opacity="0.92" />
      </>)}
    </svg>
  );
}
