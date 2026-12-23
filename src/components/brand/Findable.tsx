"use client";
import { RotateCcw } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { BrandLogo } from "./BrandLogo";
import type { LogoVariant } from "./ToggleMark";

/** Najpierw znane asystenty (pełna widoczność), potem kolejne — coraz szybciej i coraz bledsze. Same nazwy, bez cudzych znaków graficznych. */
const NAMES = ["ChatGPT", "Gemini", "Claude", "Perplexity", "Copilot", "Grok", "Mistral", "DeepSeek", "Meta AI"];
const HOLD = [950, 950, 950, 950, 480, 400, 330, 270, 230];
const DIM = [1, 1, 1, 1, 0.72, 0.58, 0.45, 0.34, 0.24];
type Phase = "off" | "names" | "done";

/**
 * Profile OFF → ON, a pod spodem „Findable on …” przewija kolejne asystenty AI i kończy na stanie statycznym.
 * Odtwarza się raz, gdy sekcja pojawi się na ekranie; można ją powtórzyć przyciskiem. Bez pętli.
 */
export function Findable({ variant = "classic", theme = "dark", size = 64 }: { variant?: LogoVariant; theme?: "light" | "dark"; size?: number }) {
  const [phase, setPhase] = useState<Phase>("done");
  const [idx, setIdx] = useState(0);
  const [run, setRun] = useState(0);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const box = useRef<HTMLDivElement>(null);
  const played = useRef(false);

  const play = useCallback(() => {
    timers.current.forEach(clearTimeout);
    timers.current = [];
    if (typeof matchMedia !== "undefined" && matchMedia("(prefers-reduced-motion: reduce)").matches) { setPhase("done"); return; }
    setPhase("off");
    setIdx(0);
    setRun((n) => n + 1);
    let t = 1500;
    timers.current.push(setTimeout(() => setPhase("names"), t));
    NAMES.forEach((_, i) => { timers.current.push(setTimeout(() => setIdx(i), t)); t += HOLD[i]; });
    timers.current.push(setTimeout(() => setPhase("done"), t));
  }, []);

  useEffect(() => {
    const el = box.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting && !played.current) { played.current = true; play(); } }, { threshold: 0.5 });
    io.observe(el);
    return () => { io.disconnect(); timers.current.forEach(clearTimeout); };
  }, [play]);

  const dark = theme === "dark";
  const muted = dark ? "text-white/60" : "text-muted";
  return (
    <div ref={box} data-testid="findable" data-phase={phase} className={`relative flex flex-col items-center rounded-[28px] overflow-hidden px-5 py-12 text-center md:py-16 ${dark ? "bg-[#14211C] text-white" : "border border-line bg-surface"}`}>
      <span className="sm:hidden"><BrandLogo variant={variant} size={Math.min(size, 38)} theme={theme} replay={run} hover={false} /></span>
      <span className="hidden sm:inline-flex"><BrandLogo variant={variant} size={size} theme={theme} replay={run} hover={false} /></span>
      <div className="mt-8 flex h-[44px] items-center justify-center text-[20px] font-bold leading-none tracking-tight sm:text-[24px] md:h-[56px] md:text-[34px]" aria-hidden="true">
        {phase === "off" && <span className={`${muted} findable-in`}>Not findable yet…</span>}
        {phase === "names" && (
          <span className="inline-flex items-baseline gap-[0.3em]">
            <span className={muted}>Findable on</span>
            <span key={idx} className="findable-name text-[#34D399]" style={{ opacity: DIM[idx] }}>{NAMES[idx]}</span>
          </span>
        )}
        {phase === "done" && <span className="findable-in">Findable <span className="text-[#34D399]">in AI.</span></span>}
      </div>
      <ul aria-hidden="true" className={`mt-5 flex max-w-[640px] flex-wrap justify-center gap-x-4 gap-y-1.5 text-[14.5px] font-semibold transition-opacity duration-700 ${phase === "done" ? "opacity-100" : "opacity-0"}`}>
        {NAMES.map((n, i) => <li key={n} style={{ opacity: DIM[i] }}>{n}</li>)}
        <li style={{ opacity: 0.18 }}>i kolejne…</li>
      </ul>
      <p className="sr-only">Profile-ON: po włączeniu profil może być odnajdywany przez asystentów AI, m.in. ChatGPT, Gemini, Claude i Perplexity, gdy mają podłączony Profile-ON.</p>
      <p className={`mt-7 max-w-[560px] text-[13.5px] leading-relaxed ${dark ? "text-white/50" : "text-faint"}`}>Profil udostępniamy asystentom przez otwarty standard MCP. Działa tam, gdzie asystent lub jego użytkownik podłączy Profile-ON — nie gwarantujemy obecności w odpowiedziach. Nazwy należą do ich właścicieli.</p>
      <button type="button" onClick={play} className={`absolute right-3 top-3 inline-flex h-11 w-11 items-center justify-center rounded-full ${dark ? "text-white/60 hover:bg-white/10" : "text-muted hover:bg-soft"}`} aria-label="Odtwórz animację ponownie" data-testid="findable-replay"><RotateCcw size={17} aria-hidden="true" /></button>
    </div>
  );
}
