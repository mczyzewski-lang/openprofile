"use client";
import { ArrowLeft, Check, Link2, Minus } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useSearchStore } from "@/client/search-store";

const send = (name: string, expert: string, source?: string) =>
  fetch("/api/events", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ name, expert, source }), keepalive: true }).catch(() => {});

export function ProfileViewed({ expert }: { expert: string }) {
  const st = useSearchStore();
  useEffect(() => {
    void send("profile_viewed", expert, st.output ? "catalog" : "direct_link");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [expert]);
  return null;
}

/** „Wróć do wyników” istnieje tylko wtedy, gdy wyniki są w pamięci tej karty. */
export function BackToResults({ slug, fallback }: { slug: string; fallback: { href: string; label: string } | null }) {
  const st = useSearchStore();
  const [ready, setReady] = useState(false);
  useEffect(() => setReady(true), []);
  const cls = "inline-flex min-h-11 items-center gap-1.5 text-[15px] font-semibold text-accent hover:underline";
  if (ready && st.output?.results.some((r) => r.slug === slug)) return <Link href="/szukaj" className={cls} data-testid="back-to-results"><ArrowLeft size={17} aria-hidden="true" /> Wróć do wyników</Link>;
  return fallback ? <Link href={fallback.href} className={cls}><ArrowLeft size={17} aria-hidden="true" /> {fallback.label}</Link> : <span />;
}

export function WhyMatch({ slug }: { slug: string }) {
  const st = useSearchStore();
  const [ready, setReady] = useState(false);
  useEffect(() => setReady(true), []);
  const r = ready ? st.output?.results.find((x) => x.slug === slug) : null;
  if (!r || (!r.reasons.length && !r.gaps.length)) return null;
  return (
    <section aria-labelledby="why-h" className="mt-5 rounded-lg border border-line bg-surface p-4" data-testid="why-match">
      <h2 id="why-h" className="text-[13px] font-bold uppercase tracking-wider text-muted">Dlaczego pasuje do Twojego zapytania</h2>
      <ul className="mt-2 space-y-1.5 text-[15px]">
        {r.reasons.map((x, i) => <li key={i} className="flex gap-2"><Check size={17} className="mt-1 shrink-0 text-accent" aria-hidden="true" />{x.anchor ? <a href={`#${x.anchor}`} className="underline decoration-line-strong underline-offset-4">{x.text}</a> : x.text}</li>)}
        {r.gaps.map((x, i) => <li key={`g${i}`} className="flex gap-2 text-warn"><Minus size={17} className="mt-1 shrink-0" aria-hidden="true" />{x.text}</li>)}
      </ul>
    </section>
  );
}

export function ShareButton({ url, expert }: { url: string; expert: string }) {
  const [copied, setCopied] = useState(false);
  async function share() {
    try {
      if (navigator.share && matchMedia("(pointer: coarse)").matches) await navigator.share({ url });
      else { await navigator.clipboard.writeText(url); setCopied(true); setTimeout(() => setCopied(false), 2500); }
      void send("profile_link_copied", expert);
    } catch { /* anulowano */ }
  }
  return <button type="button" onClick={share} className="btn btn-quiet" aria-live="polite">{copied ? <Check size={16} aria-hidden="true" /> : <Link2 size={16} aria-hidden="true" />}{copied ? "Skopiowano link" : "Udostępnij"}</button>;
}
