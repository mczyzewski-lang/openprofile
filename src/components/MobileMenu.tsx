"use client";
import { Menu, X } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { m } from "@/i18n";

export function MobileMenu({ links }: { links: { href: string; label: string }[] }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);
  return (
    <div className="md:hidden">
      <button type="button" aria-label={m.nav.menu} aria-expanded={open} onClick={() => setOpen(true)} className="-ml-2 inline-flex h-11 w-11 items-center justify-center rounded-full hover:bg-soft">
        <Menu size={22} aria-hidden="true" />
      </button>
      <dialog ref={ref} onClose={() => setOpen(false)} aria-label={m.nav.menu} className="m-0 h-dvh max-h-none w-[min(86vw,340px)] max-w-none bg-surface p-5 backdrop:bg-ink/30">
        <div className="flex items-center justify-between">
          <span className="text-sm font-bold uppercase tracking-wider text-muted">{m.nav.menu}</span>
          <button type="button" aria-label={m.nav.close} onClick={() => setOpen(false)} className="inline-flex h-11 w-11 items-center justify-center rounded-full hover:bg-soft"><X size={22} aria-hidden="true" /></button>
        </div>
        <nav aria-label="Menu mobilne" className="mt-4 flex flex-col">
          {links.map((l) => (
            <Link key={l.href} href={l.href} onClick={() => setOpen(false)} className="flex min-h-12 items-center border-b border-line text-[17px] font-semibold">{l.label}</Link>
          ))}
        </nav>
      </dialog>
    </div>
  );
}
