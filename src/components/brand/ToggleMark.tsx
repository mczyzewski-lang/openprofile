/**
 * Znak marki: przełącznik z konturem człowieka w kropce. Czysty SVG, bez zewnętrznych grafik.
 * Kolor stanu pochodzi z `currentColor` (klasa .pon-tint), dzięki czemu jedna animacja CSS obsługuje wszystkie warianty.
 */
export type LogoVariant = "classic" | "inside" | "outline" | "square";
export const LOGO_VARIANTS: { key: LogoVariant; name: string; note: string }[] = [
  { key: "classic", name: "A · Klasyczny", note: "Profile [przełącznik] ON — przełącznik zastępuje myślnik z domeny." },
  { key: "inside", name: "B · ON w przełączniku", note: "Napis ON siedzi wewnątrz przełącznika; znak jest szerszy i samowystarczalny." },
  { key: "outline", name: "C · Kontur", note: "Lekki obrys toru i pełna zielona kropka z białym konturem człowieka." },
  { key: "square", name: "D · Miękki kwadrat", note: "Zaokrąglony kwadratowy tor i kropka, małe litery — bardziej „aplikacyjny” charakter." },
];

const GEO: Record<LogoVariant, { w: number; rx: number; off: number; on: number }> = {
  classic: { w: 44, rx: 12, off: 12, on: 32 },
  inside: { w: 60, rx: 12, off: 12, on: 48 },
  outline: { w: 44, rx: 12, off: 12, on: 32 },
  square: { w: 44, rx: 7.5, off: 12, on: 32 },
};
export const toggleRatio = (v: LogoVariant) => GEO[v].w / 24;

function Person({ stroke }: { stroke: string }) {
  return (
    <g fill="none" stroke={stroke} strokeWidth="1.75" strokeLinecap="round">
      <circle cx="0" cy="-2.7" r="2.55" />
      <path d="M-4.7 5.3a4.7 4.4 0 0 1 9.4 0" />
    </g>
  );
}

export function ToggleMark({ variant = "classic", height = 24, on = true, live = false, className = "", title }: { variant?: LogoVariant; height?: number; on?: boolean; /** Pozycję kropki animuje CSS (duży przełącznik). */ live?: boolean; className?: string; title?: string }) {
  const g = GEO[variant];
  const outline = variant === "outline";
  const square = variant === "square";
  const x = on || live ? g.on : g.off;
  return (
    <svg viewBox={`0 0 ${g.w} 24`} width={(height * g.w) / 24} height={height} overflow="visible" role={title ? "img" : undefined} aria-label={title} aria-hidden={title ? undefined : true}
      className={`pon-toggle ${live ? "pon-live" : ""} ${on ? "" : "pon-is-off"} ${className}`} style={{ ["--pon-travel" as string]: `${g.on - g.off}px` }}>
      <g className="pon-tint">
        {outline
          ? <rect x="1.1" y="1.1" width={g.w - 2.2} height="21.8" rx="10.9" fill="none" stroke="currentColor" strokeWidth="2.2" />
          : <rect width={g.w} height="24" rx={g.rx} fill="currentColor" />}
        {variant === "inside" && (
          <>
            <text className="pon-in-on" x="19" y="16.6" textAnchor="middle" fontSize="12.5" fontWeight="800" fill="#fff" letterSpacing="0.3">ON</text>
            <text className="pon-in-off" x="40" y="16.6" textAnchor="middle" fontSize="11.5" fontWeight="800" fill="#fff" letterSpacing="0.2">OFF</text>
          </>
        )}
        <g transform={`translate(${g.on} 12)`}>
          <circle className="pon-ring pon-ring-1" r="10" fill="none" stroke="var(--pon-on)" strokeWidth="1.4" />
          <circle className="pon-ring pon-ring-2" r="10" fill="none" stroke="var(--pon-on)" strokeWidth="1.2" />
        </g>
        <g transform={`translate(${x} 12)`}>
          <g className="pon-knob">
            {square
              ? <rect x="-8.6" y="-8.6" width="17.2" height="17.2" rx="5.2" fill="#fff" />
              : <circle r={outline ? 7.4 : 9.4} fill={outline ? "currentColor" : "#fff"} />}
            <g transform={outline ? "scale(0.8)" : undefined}><Person stroke={outline ? "#fff" : "currentColor"} /></g>
          </g>
        </g>
      </g>
    </svg>
  );
}
