"use client";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { type LogoVariant, ToggleMark } from "./ToggleMark";

const useIsoLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;
const DURATION = 1500;

/**
 * Logotyp „Profile [przełącznik] ON”. Statycznie pokazuje stan ON; animacja OFF → ON (ok. 1,5 s)
 * odtwarza się raz przy pierwszym wejściu w tej karcie oraz po najechaniu. Nie zapętla się.
 * Przy prefers-reduced-motion animacje są wyłączone w CSS.
 */
export function BrandLogo({ variant = "classic", size = 26, theme = "light", intro = false, hover = true, replay = 0, wordmark = true }: {
  variant?: LogoVariant; size?: number; theme?: "light" | "dark"; intro?: boolean; hover?: boolean; replay?: number; wordmark?: boolean;
}) {
  const [run, setRun] = useState(0);
  const busy = useRef(false);
  const play = useCallback(() => {
    if (busy.current) return;
    busy.current = true;
    setRun((n) => n + 1);
    setTimeout(() => { busy.current = false; }, DURATION + 100);
  }, []);

  useIsoLayoutEffect(() => {
    if (!intro) return;
    try {
      if (sessionStorage.getItem("pon_intro")) return;
      sessionStorage.setItem("pon_intro", "1");
    } catch { /* tryb prywatny: po prostu odtwórz */ }
    play();
  }, [intro, play]);
  useEffect(() => { if (replay > 0) play(); }, [replay, play]);

  const lower = variant === "square";
  const inside = variant === "inside";
  return (
    <span key={run} onMouseEnter={hover ? play : undefined} data-theme={theme} data-testid="brand-logo"
      className={`pon-logo ${run > 0 ? "pon-play" : ""}`} style={{ fontSize: size * 0.82, gap: size * 0.22 }}>
      {wordmark && <span className="pon-word">{lower ? "profile" : "Profile"}</span>}
      <ToggleMark variant={variant} height={size * (inside ? 0.96 : 0.86)} />
      {wordmark && !inside && (
        <span className="pon-state" aria-hidden="true">
          <span className="pon-on-text">{lower ? "on" : "ON"}</span>
          <span className="pon-off-text">{lower ? "off" : "OFF"}</span>
        </span>
      )}
      <span className="sr-only">Profile-ON</span>
    </span>
  );
}
