"use client";
import { RotateCcw } from "lucide-react";
import { useState } from "react";
import { BrandLogo } from "@/components/brand/BrandLogo";
import { LOGO_VARIANTS, type LogoVariant, ToggleMark, toggleRatio } from "@/components/brand/ToggleMark";

export function BrandBoard({ current }: { current: LogoVariant }) {
  const [all, setAll] = useState(0);
  return (
    <>
      <div className="mt-6 flex flex-wrap items-center gap-3">
        <button type="button" className="btn btn-primary" onClick={() => setAll((n) => n + 1)}><RotateCcw size={16} aria-hidden="true" /> Odtwórz wszystkie animacje</button>
        <nav aria-label="Warianty" className="flex flex-wrap gap-2">{LOGO_VARIANTS.map((v) => <a key={v.key} href={`#wariant-${v.key}`} className="inline-flex min-h-11 items-center rounded-full border border-line-strong bg-surface px-4 text-[14.5px] font-semibold hover:border-ink">{v.name}</a>)}</nav>
      </div>
      <div className="mt-8 space-y-10">
        {LOGO_VARIANTS.map((v) => <Variant key={v.key} variant={v.key} name={v.name} note={v.note} all={all} current={v.key === current} />)}
      </div>
    </>
  );
}

function Variant({ variant, name, note, all, current }: { variant: LogoVariant; name: string; note: string; all: number; current: boolean }) {
  const [own, setOwn] = useState(0);
  const replay = all + own;
  return (
    <section id={`wariant-${variant}`} aria-labelledby={`h-${variant}`} className="card scroll-mt-20 p-5 md:p-7" data-testid="brand-variant">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div><h2 id={`h-${variant}`} className="text-[22px] font-bold">{name}{current && <span className="chip ml-3 align-middle">używany teraz</span>}</h2><p className="mt-1 max-w-[640px] text-muted">{note}</p></div>
        <button type="button" className="btn btn-secondary" onClick={() => setOwn((n) => n + 1)} data-testid="brand-replay"><RotateCcw size={16} aria-hidden="true" /> Odtwórz OFF → ON</button>
      </div>

      <div className="mt-5 grid gap-4 md:grid-cols-2">
        <Tile label="Jasne tło" className="bg-[#FAFAF7]"><BrandLogo variant={variant} size={52} replay={replay} /></Tile>
        <Tile label="Ciemne tło" className="bg-[#14211C]" dark><BrandLogo variant={variant} size={52} theme="dark" replay={replay} /></Tile>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-[1fr_1fr]">
        <div className="rounded-lg border border-line p-4">
          <p className="text-[13px] font-bold uppercase tracking-wider text-muted">Favicon i ikona aplikacji</p>
          <div className="mt-4 flex flex-wrap items-end gap-6">
            <Fav variant={variant} px={16} /><Fav variant={variant} px={32} /><Fav variant={variant} px={48} />
            <AppIcon variant={variant} bg="#FAFAF7" /><AppIcon variant={variant} bg="#14211C" />
            <div className="text-center"><div className="flex h-[30px] items-center gap-2 rounded-t-lg border border-b-0 border-line bg-surface px-3 text-[12px] text-muted"><ToggleMark variant={variant} height={11} /> Profile-ON — Kto może Ci…</div><p className="mt-1.5 text-[12px] text-faint">karta przeglądarki</p></div>
          </div>
          <div className="mt-5 flex items-center gap-5 border-t border-line pt-4">
            <ToggleMark variant={variant} height={40} on={false} title="Stan OFF" /><span className="text-muted">→</span><ToggleMark variant={variant} height={40} title="Stan ON" />
            <span className="text-[13px] text-faint">sam znak: OFF i ON</span>
          </div>
        </div>

        <div className="rounded-lg border border-line p-4">
          <p className="text-[13px] font-bold uppercase tracking-wider text-muted">W nagłówku strony</p>
          <div className="mt-4 overflow-hidden rounded-lg border border-line">
            <div className="flex h-14 items-center justify-between gap-3 bg-[#FAFAF7] px-4"><BrandLogo variant={variant} size={24} replay={replay} hover={false} /><span className="hidden items-center gap-4 whitespace-nowrap text-[12.5px] font-semibold text-ink/75 xl:flex"><span>Znajdź eksperta</span><span>Dla profesjonalistów</span><span className="rounded-full border border-line-strong px-3 py-1.5">Dodaj profil</span></span></div>
            <div className="flex h-12 items-center justify-between bg-[#14211C] px-4"><BrandLogo variant={variant} size={20} theme="dark" hover={false} /><span className="text-[12px] text-white/60">wersja mobilna, ciemna</span></div>
          </div>
        </div>
      </div>

      <div className="mt-4 rounded-lg border border-line p-4">
        <p className="text-[13px] font-bold uppercase tracking-wider text-muted">Na przykładowej reklamie</p>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <div className="flex aspect-[4/5] max-h-[440px] flex-col justify-between rounded-xl bg-[#14211C] p-6 text-white">
            <BrandLogo variant={variant} size={26} theme="dark" hover={false} />
            <div><p className="text-[30px] font-extrabold leading-[1.1] tracking-tight">Klienci już pytają AI o specjalistę.</p><p className="mt-3 text-[16px] text-white/75">Włącz swój profil — niech znajdą właśnie Ciebie.</p></div>
            <div className="flex items-center justify-between"><span className="rounded-full bg-[#10B981] px-4 py-2.5 text-[14px] font-bold text-[#06281E]">Włącz widoczność</span><span className="text-[12px] text-white/50">profile-on.com</span></div>
          </div>
          <div className="flex aspect-[4/5] max-h-[440px] flex-col justify-between rounded-xl border border-line bg-[#EAF4EF] p-6">
            <BrandLogo variant={variant} size={26} hover={false} />
            <div className="flex flex-col items-center gap-4 text-center"><ToggleMark variant={variant} height={84} /><p className="text-[26px] font-extrabold leading-[1.15] tracking-tight">You&apos;re ON.<br />Twój profil jest aktywny.</p></div>
            <p className="text-center text-[13px] text-muted">Bezpłatny profil specjalisty · profile-on.com</p>
          </div>
        </div>
      </div>
    </section>
  );
}

function Tile({ label, className, dark = false, children }: { label: string; className: string; dark?: boolean; children: React.ReactNode }) {
  return <div className={`relative flex h-44 items-center justify-center overflow-hidden rounded-lg border border-line ${className}`}><span className={`absolute left-3 top-2.5 text-[12px] font-semibold ${dark ? "text-white/55" : "text-faint"}`}>{label}</span>{children}</div>;
}

function Fav({ variant, px }: { variant: LogoVariant; px: number }) {
  return <div className="text-center"><div className="mx-auto flex items-center justify-center rounded-[3px] border border-line bg-surface" style={{ width: px + 8, height: px + 8 }}><ToggleMark variant={variant} height={px / toggleRatio(variant)} /></div><p className="mt-1.5 text-[12px] text-faint">{px} px</p></div>;
}

function AppIcon({ variant, bg }: { variant: LogoVariant; bg: string }) {
  return <div className="text-center"><div className="flex h-[76px] w-[76px] items-center justify-center rounded-[18px] border border-line" style={{ background: bg }}><ToggleMark variant={variant} height={56 / toggleRatio(variant)} /></div><p className="mt-1.5 text-[12px] text-faint">ikona aplikacji</p></div>;
}
