"use client";

import { Check, ChevronDown, Copy, Download, Link2, Search } from "lucide-react";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import {
  AD_AUDIENCES, AD_NOTES_MAX, AD_STATUSES, AD_STATUS_LABELS, ALL, type AdRow, type AdStatus, adCopyText, distinctValues, filterAds,
} from "@/domain/ads/repo";

export type AdView = AdRow & { link: string };
type Preview = "feed" | "stories";
type SaveState = { kind: "idle" } | { kind: "saving" } | { kind: "saved" } | { kind: "error"; message: string };

const STATUS_DOT: Record<AdStatus, string> = {
  idea: "bg-line-strong", to_test: "bg-[#c79a3a]", testing: "bg-[#3b7dbf]", winner: "bg-accent", rejected: "bg-danger",
};

async function copyToClipboard(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    /* próbujemy starszej metody */
  }
  try {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.setAttribute("readonly", "");
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand("copy");
    ta.remove();
    return ok;
  } catch {
    return false;
  }
}

export function AdsWorkspace({ initialAds }: { initialAds: AdView[] }) {
  const [ads, setAds] = useState(initialAds);
  const [audience, setAudience] = useState<string>(ALL);
  const [benefit, setBenefit] = useState<string>(ALL);
  const [format, setFormat] = useState<string>(ALL);
  const [query, setQuery] = useState("");
  const [preview, setPreview] = useState<Preview>("feed");
  const uid = useId();

  const benefits = useMemo(() => distinctValues(ads, "benefit"), [ads]);
  const formats = useMemo(() => distinctValues(ads, "format"), [ads]);
  const visible = useMemo(() => filterAds(ads, { audience, benefit, format, q: query }), [ads, audience, benefit, format, query]);

  const exportHref = useMemo(() => {
    const p = new URLSearchParams();
    if (audience !== ALL) p.set("audience", audience);
    if (benefit !== ALL) p.set("benefit", benefit);
    if (format !== ALL) p.set("format", format);
    if (query.trim()) p.set("q", query.trim());
    const s = p.toString();
    return `/api/ads/export${s ? `?${s}` : ""}`;
  }, [audience, benefit, format, query]);

  const filtered = audience !== ALL || benefit !== ALL || format !== ALL || query.trim() !== "";
  const reset = () => { setAudience(ALL); setBenefit(ALL); setFormat(ALL); setQuery(""); };
  const onSaved = (ad: AdRow) => setAds((prev) => prev.map((a) => (a.id === ad.id ? { ...a, status: ad.status, notes: ad.notes } : a)));

  return (
    <div className="mt-8">
      <section aria-label="Filtry kreacji" className="card p-4 md:p-5">
        <div role="group" aria-label="Odbiorca" className="flex flex-wrap gap-2">
          {[ALL, ...AD_AUDIENCES].map((a) => {
            const on = audience === a;
            return (
              <button key={a} type="button" aria-pressed={on} data-testid={`ads-audience-${a}`} onClick={() => setAudience(a)}
                className={`inline-flex min-h-11 items-center rounded-full border px-4 text-[15px] font-semibold transition-colors ${on ? "border-accent bg-accent text-white" : "border-line-strong bg-surface text-ink hover:border-ink"}`}>
                {a}
              </button>
            );
          })}
        </div>

        <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_1.4fr]">
          <div>
            <label className="label" htmlFor={`${uid}-benefit`}>Rodzaj korzyści</label>
            <select id={`${uid}-benefit`} className="field" value={benefit} onChange={(e) => setBenefit(e.target.value)} data-testid="ads-benefit">
              <option value={ALL}>{ALL}</option>
              {benefits.map((b) => <option key={b} value={b}>{b}</option>)}
            </select>
          </div>
          <div>
            <label className="label" htmlFor={`${uid}-format`}>Format</label>
            <select id={`${uid}-format`} className="field" value={format} onChange={(e) => setFormat(e.target.value)} data-testid="ads-format">
              <option value={ALL}>{ALL}</option>
              {formats.map((f) => <option key={f} value={f}>{f}</option>)}
            </select>
          </div>
          <div className="sm:col-span-2 lg:col-span-1">
            <label className="label" htmlFor={`${uid}-q`}>Szukaj w kreacjach</label>
            <div className="relative">
              <Search aria-hidden="true" size={18} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-faint" />
              <input id={`${uid}-q`} type="search" className="field !pl-10" value={query} onChange={(e) => setQuery(e.target.value)} maxLength={200}
                placeholder="ID, hook, tekst, nagłówek, pomysł wizualny" autoComplete="off" data-testid="ads-search" />
            </div>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-x-6 gap-y-3 border-t border-line pt-4">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
            <p className="text-[15px] font-semibold" data-testid="ads-count" role="status" aria-live="polite">
              Wyświetlono {visible.length} z {ads.length}
            </p>
            {filtered && <button type="button" className="btn btn-quiet" onClick={reset}>Wyczyść filtry</button>}
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <div role="group" aria-label="Podgląd reklamy" className="inline-flex rounded-full border border-line-strong bg-surface p-1">
              {([["feed", "Feed 4:5"], ["stories", "Stories i Reels 9:16"]] as const).map(([v, label]) => (
                <button key={v} type="button" aria-pressed={preview === v} data-testid={`ads-preview-${v}`} onClick={() => setPreview(v)}
                  className={`inline-flex min-h-11 items-center rounded-full px-3.5 text-[14px] font-semibold transition-colors sm:px-4 ${preview === v ? "bg-ink text-white" : "text-ink hover:bg-soft"}`}>
                  {label}
                </button>
              ))}
            </div>
            {visible.length > 0 ? (
              <a href={exportHref} className="btn btn-secondary" data-testid="ads-export" download="open-profile-ads.csv">
                <Download aria-hidden="true" size={17} />Eksportuj CSV ({visible.length})
              </a>
            ) : (
              <span className="btn btn-secondary opacity-50" data-testid="ads-export" aria-disabled="true">
                <Download aria-hidden="true" size={17} />Eksportuj CSV (0)
              </span>
            )}
          </div>
        </div>
      </section>

      {visible.length === 0 ? (
        <div className="card mt-6 px-6 py-12 text-center">
          <p className="text-[18px] font-bold">Żadna kreacja nie pasuje do tych filtrów</p>
          <p className="mt-1 text-muted">Zmień odbiorcę, rodzaj korzyści albo skróć wyszukiwaną frazę.</p>
          <button type="button" className="btn btn-primary mt-5" onClick={reset}>Wyczyść filtry</button>
        </div>
      ) : (
        <ul className="mt-6 grid gap-5 lg:grid-cols-2">
          {visible.map((ad) => <li key={ad.id} className="min-w-0"><AdCard ad={ad} preview={preview} onSaved={onSaved} /></li>)}
        </ul>
      )}
    </div>
  );
}

function Field({ label, children, strong = false }: { label: string; children: React.ReactNode; strong?: boolean }) {
  return (
    <div>
      <dt className="text-[12.5px] font-bold uppercase tracking-[0.06em] text-faint">{label}</dt>
      <dd className={`mt-0.5 break-words ${strong ? "text-[19px] font-bold leading-snug" : "text-[15px] leading-relaxed"}`}>{children}</dd>
    </div>
  );
}

function AdCard({ ad, preview, onSaved }: { ad: AdView; preview: Preview; onSaved: (ad: AdRow) => void }) {
  const uid = useId();
  const [status, setStatus] = useState<AdStatus>(ad.status);
  const [notes, setNotes] = useState(ad.notes);
  const [savedNotes, setSavedNotes] = useState(ad.notes);
  const [save, setSave] = useState<SaveState>({ kind: "idle" });
  const [copied, setCopied] = useState<"" | "all" | "link" | "error">("");
  const copyTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const inFlight = useRef(0);

  useEffect(() => () => {
    if (copyTimer.current) clearTimeout(copyTimer.current);
    if (saveTimer.current) clearTimeout(saveTimer.current);
  }, []);

  async function patch(body: { status?: AdStatus; notes?: string }, rollback: () => void) {
    const seq = ++inFlight.current;
    if (saveTimer.current) clearTimeout(saveTimer.current);
    setSave({ kind: "saving" });
    try {
      const res = await fetch(`/api/ads/${ad.id}`, { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
      const data = (await res.json().catch(() => null)) as { ad?: AdRow; error?: { message?: string } } | null;
      if (!res.ok || !data?.ad) throw new Error(data?.error?.message || "Nie udało się zapisać zmian.");
      if (body.notes !== undefined) setSavedNotes(data.ad.notes);
      onSaved(data.ad);
      if (seq === inFlight.current) {
        setSave({ kind: "saved" });
        saveTimer.current = setTimeout(() => setSave({ kind: "idle" }), 2500);
      }
    } catch (e) {
      rollback();
      if (seq === inFlight.current) {
        const msg = e instanceof Error && e.message && !/fetch/i.test(e.message) ? e.message : "Brak połączenia. Spróbuj ponownie.";
        setSave({ kind: "error", message: msg });
      }
    }
  }

  function changeStatus(next: AdStatus) {
    const prev = status;
    setStatus(next);
    void patch({ status: next }, () => setStatus(prev));
  }

  function saveNotes() {
    if (notes === savedNotes || notes.length > AD_NOTES_MAX) return;
    void patch({ notes }, () => {});
  }

  async function copy(kind: "all" | "link") {
    const ok = await copyToClipboard(kind === "all" ? adCopyText(ad, ad.link) : ad.link);
    setCopied(ok ? kind : "error");
    if (copyTimer.current) clearTimeout(copyTimer.current);
    copyTimer.current = setTimeout(() => setCopied(""), 2500);
  }

  const notesDirty = notes !== savedNotes;
  const tooLong = notes.length > AD_NOTES_MAX;

  return (
    <article className="card @container h-full p-4 sm:p-5" data-testid="ad-card" data-ad-id={ad.id} aria-labelledby={`${uid}-h`}>
      <header className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <span className="inline-flex min-h-8 items-center rounded-md bg-ink px-2.5 text-[14px] font-bold tracking-wide text-white">{ad.id}</span>
          <span className="chip">{ad.audience}</span>
          <span className="inline-flex min-h-8 items-center rounded-full border border-line-strong px-3 text-[14px] font-semibold">{ad.benefit}</span>
          <span className="text-[14px] text-muted">{ad.format}</span>
        </div>
        <span className="inline-flex items-center gap-2 text-[14px] font-semibold">
          <span aria-hidden="true" className={`size-2.5 rounded-full ${STATUS_DOT[status]}`} />
          <span className="sr-only">Status: </span>{AD_STATUS_LABELS[status]}
        </span>
      </header>

      <div className="mt-4 grid gap-5 @[600px]:grid-cols-[minmax(0,1fr)_minmax(0,270px)] @[600px]:gap-6">
        <div className="min-w-0">
          <dl className="space-y-3.5">
            <div>
              <dt className="text-[12.5px] font-bold uppercase tracking-[0.06em] text-faint">Hook — pierwszy wiersz</dt>
              <dd className="mt-0.5 break-words text-[19px] font-bold leading-snug"><h2 id={`${uid}-h`} className="text-[19px] leading-snug tracking-normal">{ad.hook}</h2></dd>
            </div>
            <Field label="Alternatywny hook">{ad.altHook}</Field>
            <Field label="Tekst główny">{ad.body}</Field>
            <div className="grid gap-3.5 @[420px]:grid-cols-2">
              <Field label="Nagłówek"><span className="font-semibold">{ad.headline}</span></Field>
              <Field label="Opis">{ad.description}</Field>
            </div>
            <div className="grid gap-3.5 @[420px]:grid-cols-2">
              <Field label="CTA">{ad.cta}</Field>
              <Field label="Pomysł wizualny">{ad.visual}</Field>
            </div>
          </dl>

          {ad.video && (
            <details className="group mt-4 rounded-md border border-line">
              <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 px-3.5 text-[15px] font-semibold marker:hidden [&::-webkit-details-marker]:hidden">
                Scenopis wideo 15 s
                <ChevronDown aria-hidden="true" size={18} className="shrink-0 text-accent transition-transform group-open:rotate-180" />
              </summary>
              <ol className="space-y-2.5 border-t border-line px-3.5 py-3">
                {ad.video.map((s) => (
                  <li key={s.t} className="grid grid-cols-[64px_minmax(0,1fr)] gap-2 text-[14.5px] leading-relaxed">
                    <span className="font-bold tabular-nums text-accent">{s.t}</span>
                    <span>{s.text}</span>
                  </li>
                ))}
              </ol>
            </details>
          )}

          <div className="mt-4">
            <p className="text-[12.5px] font-bold uppercase tracking-[0.06em] text-faint">Link z UTM</p>
            <div className="mt-1 flex items-start gap-2">
              <p className="min-w-0 flex-1 break-all rounded-md bg-bg px-3 py-2.5 font-mono text-[12.5px] leading-relaxed text-ink" data-testid="ad-link">{ad.link}</p>
              <button type="button" onClick={() => copy("link")} data-testid="ad-copy-link" aria-label={`Kopiuj link kreacji ${ad.id}`}
                className="inline-flex size-11 shrink-0 items-center justify-center rounded-md border border-line-strong bg-surface text-ink hover:border-ink">
                {copied === "link" ? <Check aria-hidden="true" size={18} className="text-accent" /> : <Link2 aria-hidden="true" size={18} />}
              </button>
            </div>
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-1">
            <button type="button" className="btn btn-primary" onClick={() => copy("all")} data-testid="ad-copy" aria-label={`Kopiuj teksty kreacji ${ad.id}`}>
              {copied === "all" ? <Check aria-hidden="true" size={17} /> : <Copy aria-hidden="true" size={17} />}Kopiuj
            </button>
            <p aria-live="polite" data-testid="ad-copy-status" className={`text-[14.5px] font-semibold ${copied === "error" ? "text-danger" : "text-accent"}`}>
              {copied === "all" && "Skopiowano"}
              {copied === "link" && "Skopiowano link"}
              {copied === "error" && "Nie udało się skopiować. Zaznacz tekst ręcznie."}
            </p>
          </div>
        </div>

        <AdPreview ad={ad} preview={preview} />
      </div>

      <div className="mt-5 grid gap-4 border-t border-line pt-4 @[600px]:grid-cols-[200px_minmax(0,1fr)]">
        <div>
          <label className="label" htmlFor={`${uid}-status`}>Status</label>
          <select id={`${uid}-status`} className="field" value={status} onChange={(e) => changeStatus(e.target.value as AdStatus)} data-testid="ad-status">
            {AD_STATUSES.map((s) => <option key={s} value={s}>{AD_STATUS_LABELS[s]}</option>)}
          </select>
        </div>
        <div className="min-w-0">
          <label className="label" htmlFor={`${uid}-notes`}>Notatki zespołu</label>
          <textarea id={`${uid}-notes`} className="field min-h-[88px] resize-y" rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} onBlur={saveNotes}
            aria-describedby={`${uid}-notes-hint`} aria-invalid={tooLong || undefined} data-testid="ad-notes" placeholder="Np. ustalenia z przeglądu kreacji" />
          <div className="mt-2 flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
            <p id={`${uid}-notes-hint`} className={`hint tabular-nums ${tooLong ? "!text-danger font-semibold" : ""}`}>
              {tooLong ? `Notatka jest za długa: ${notes.length} z ${AD_NOTES_MAX} znaków.` : `${notes.length} / ${AD_NOTES_MAX} znaków`}
            </p>
            <div className="flex flex-wrap items-center gap-3">
              <p aria-live="polite" data-testid="ad-save-status" className={`text-[14.5px] font-semibold ${save.kind === "error" ? "text-danger" : "text-accent"}`}>
                {save.kind === "saving" && <span className="text-muted">Zapisywanie…</span>}
                {save.kind === "saved" && "Zapisano"}
                {save.kind === "error" && save.message}
              </p>
              <button type="button" className="btn btn-secondary" onClick={saveNotes} disabled={!notesDirty || tooLong || save.kind === "saving"} data-testid="ad-notes-save">
                Zapisz notatkę
              </button>
            </div>
          </div>
        </div>
      </div>
    </article>
  );
}

function Avatar() {
  return (
    <span aria-hidden="true" className="inline-flex size-7 shrink-0 items-center justify-center rounded-full bg-accent text-[11px] font-extrabold text-white">OP</span>
  );
}

/** Makieta posta w proporcjach Meta. To szkic układu tekstów, nie gotowa grafika. */
function AdPreview({ ad, preview }: { ad: AdView; preview: Preview }) {
  const label = preview === "feed" ? "Podgląd: Feed 4:5" : "Podgląd: Stories i Reels 9:16";
  return (
    <figure className="mx-auto w-full max-w-[290px] @[600px]:mx-0" data-testid="ad-preview" data-preview={preview}>
      <figcaption className="mb-2 text-[12.5px] font-bold uppercase tracking-[0.06em] text-faint">{label}</figcaption>
      {preview === "feed" ? (
        <div className="flex flex-col overflow-hidden rounded-[14px] border border-line-strong bg-surface text-ink" style={{ aspectRatio: "4 / 5" }}>
          <div className="flex items-center gap-2 px-3 pt-2.5">
            <Avatar />
            <div className="min-w-0 leading-tight">
              <p className="text-[12.5px] font-bold">Open Profile</p>
              <p className="text-[11px] text-muted">Sponsorowane</p>
            </div>
          </div>
          <div className="shrink-0 px-3 pb-2.5 pt-2">
            <p className="line-clamp-3 text-[12.5px] leading-[1.4]">
              <span className="font-bold">{ad.hook}</span> <span className="text-muted">{ad.body}</span>
            </p>
          </div>
          <div className="flex min-h-0 flex-1 items-center justify-center bg-soft px-4 py-2 text-center">
            <p className="line-clamp-4 text-[12.5px] leading-[1.4] text-accent-strong"><span className="font-bold">Pomysł wizualny:</span> {ad.visual}</p>
          </div>
          <div className="flex shrink-0 items-center gap-2 border-t border-line bg-bg px-3 py-2">
            <div className="min-w-0 flex-1">
              <p className="line-clamp-2 text-[12.5px] font-bold leading-tight">{ad.headline}</p>
              <p className="mt-0.5 truncate text-[11px] text-muted">{ad.description}</p>
            </div>
            <span className="shrink-0 rounded-md bg-accent px-2.5 py-2 text-[11.5px] font-bold leading-none text-white">{ad.cta}</span>
          </div>
        </div>
      ) : (
        <div className="relative overflow-hidden rounded-[18px] border border-line-strong bg-soft text-ink" style={{ aspectRatio: "9 / 16" }}>
          <div className="absolute inset-x-0 top-[14%] flex items-center gap-2 px-3.5">
            <Avatar />
            <div className="min-w-0 leading-tight">
              <p className="text-[12.5px] font-bold">Open Profile</p>
              <p className="text-[11px] text-muted">Sponsorowane</p>
            </div>
          </div>
          <div className="absolute inset-x-0 top-[24%] px-5 text-center">
            <p className="line-clamp-4 text-[12.5px] leading-[1.4] text-accent-strong"><span className="font-bold">Pomysł wizualny:</span> {ad.visual}</p>
          </div>
          <div className="absolute inset-x-0 bottom-[14%] px-3.5">
            <div className="rounded-[12px] border border-line bg-surface p-3">
              <p className="line-clamp-3 text-[13px] font-bold leading-[1.35]">{ad.hook}</p>
              <p className="mt-1 line-clamp-2 text-[12px] leading-[1.4] text-muted">{ad.body}</p>
              <div className="mt-2 border-t border-line pt-2">
                <p className="line-clamp-2 text-[12.5px] font-bold leading-tight">{ad.headline}</p>
                <p className="mt-0.5 truncate text-[11px] text-muted">{ad.description}</p>
              </div>
              <span className="mt-2.5 flex min-h-8 items-center justify-center rounded-full bg-accent px-3 text-[12px] font-bold text-white">{ad.cta}</span>
            </div>
          </div>
        </div>
      )}
      <p className="mt-2 text-[12.5px] leading-snug text-faint">Makieta układu tekstów, nie gotowa grafika.</p>
    </figure>
  );
}
