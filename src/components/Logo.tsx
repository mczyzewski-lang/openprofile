import { brand } from "@/config";

/** Znak: otwarty okrąg (przerwa u góry po prawej) — profil „otwarty” na kontakt. */
export function LogoMark({ size = 26 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" fill="none" aria-hidden="true">
      <path d="M24.6 7.9A11.5 11.5 0 1 0 27.5 16" stroke="#12634F" strokeWidth="3.4" strokeLinecap="round" />
      <circle cx="16" cy="16" r="3.2" fill="#172822" />
    </svg>
  );
}

export function Logo({ size = 26 }: { size?: number }) {
  return (
    <span className="inline-flex items-center gap-2.5 font-extrabold tracking-tight text-ink" style={{ fontSize: size * 0.72 }}>
      <LogoMark size={size} />
      <span>{brand.name}</span>
    </span>
  );
}
