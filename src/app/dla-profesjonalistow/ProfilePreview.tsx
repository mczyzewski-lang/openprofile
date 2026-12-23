"use client";

import Link from "next/link";
import { useId, useState, type ReactNode } from "react";

export type PreviewService = { id: string; name: string; description: string; duration: string; price: string; mode: string };

/**
 * Kompaktowy podgląd prawdziwego profilu w „ramce telefonu”. Usługi działają jak zakładki:
 * wybór zmienia opis, czas i cenę. Portret przychodzi z serwera jako gotowy element.
 */
export function ProfilePreview({ portrait, name, title, place, headline, services, slug, address }: {
  portrait: ReactNode; name: string; title: string; place: string; headline: string; services: PreviewService[]; slug: string; address: string;
}) {
  const [active, setActive] = useState(0);
  const uid = useId();
  const s = services[active] ?? null;

  function onKey(e: React.KeyboardEvent<HTMLButtonElement>, i: number) {
    const dir = e.key === "ArrowDown" || e.key === "ArrowRight" ? 1 : e.key === "ArrowUp" || e.key === "ArrowLeft" ? -1 : 0;
    if (!dir) return;
    e.preventDefault();
    const n = (i + dir + services.length) % services.length;
    setActive(n);
    document.getElementById(`${uid}-tab-${n}`)?.focus();
  }

  return (
    <figure className="mx-auto w-full max-w-[372px]">
      <div className="rounded-[36px] border border-line-strong bg-surface p-2.5 shadow-search">
        <div className="overflow-hidden rounded-[27px] border border-line bg-bg">
          <div className="flex items-center gap-2 border-b border-line bg-surface px-4 py-2.5">
            <span aria-hidden="true" className="h-2 w-2 flex-none rounded-full bg-accent" />
            <span className="truncate text-[12.5px] font-medium text-muted">{address}</span>
          </div>
          <div className="px-5 pb-5 pt-6">
            <div className="flex items-center gap-4">
              {portrait}
              <div className="min-w-0">
                <p className="text-[19px] font-extrabold leading-tight tracking-tight">{name}</p>
                <p className="mt-0.5 text-[14px] text-muted">{title}</p>
                <p className="text-[13px] text-faint">{place}</p>
              </div>
            </div>
            <p className="mt-4 text-[15.5px] font-medium leading-snug">{headline}</p>

            {services.length > 0 && s && (
              <>
                <p id={`${uid}-label`} className="mt-5 text-[12px] font-bold uppercase tracking-[0.08em] text-faint">Usługi</p>
                <div role="tablist" aria-labelledby={`${uid}-label`} aria-orientation="vertical" className="mt-2 space-y-1.5">
                  {services.map((x, i) => (
                    <button
                      key={x.id}
                      id={`${uid}-tab-${i}`}
                      role="tab"
                      type="button"
                      aria-selected={i === active}
                      aria-controls={`${uid}-panel`}
                      tabIndex={i === active ? 0 : -1}
                      onClick={() => setActive(i)}
                      onKeyDown={(e) => onKey(e, i)}
                      className={`flex min-h-11 w-full items-center justify-between gap-3 rounded-[14px] border px-3.5 py-2 text-left text-[14px] transition-colors ${i === active ? "border-accent bg-soft font-semibold text-accent-strong" : "border-line bg-surface font-medium hover:border-line-strong"}`}
                    >
                      <span className="min-w-0 truncate">{x.name}</span>
                      <span className="flex-none text-[13.5px] font-semibold">{x.price}</span>
                    </button>
                  ))}
                </div>
                <div id={`${uid}-panel`} role="tabpanel" aria-labelledby={`${uid}-tab-${active}`} tabIndex={0} className="mt-3 rounded-[14px] bg-surface p-4 ring-1 ring-line">
                  <p className="text-[14.5px] font-bold">{s.name}</p>
                  <p className="mt-0.5 text-[13px] text-muted">{s.duration} · {s.mode} · <span className="font-semibold text-ink">{s.price}</span></p>
                  {s.description && <p className="mt-2 text-[13.5px] leading-relaxed text-muted">{s.description}</p>}
                </div>
              </>
            )}
            <Link href={`/${slug}`} className="btn btn-primary mt-4 w-full">Otwórz pełny profil</Link>
          </div>
        </div>
      </div>
      <figcaption className="mt-3 text-center text-[13px] text-faint">Podgląd rzeczywistego profilu z katalogu — kliknij usługę.</figcaption>
    </figure>
  );
}
