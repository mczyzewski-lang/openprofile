"use client";
import { ArrowRight, Check, ChevronDown, CircleHelp, Minus, Plus, SlidersHorizontal, WifiOff, X } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { useAutoGrow } from "@/lib/useAutoGrow";
import { searchStore, useSearchStore } from "@/client/search-store";
import { Portrait } from "@/components/Portrait";
import { MatchDots } from "./MatchDots";
import type { SearchOutput } from "@/domain/search/service";
import type { Criterion, CriterionView, Question, SearchResult, SortKey } from "@/domain/search/types";
import { formatPrice, formatSlotRelative, modeLabel, pluralPl, reviewsLabel } from "@/lib/format";

type Status = "idle" | "loading" | "done" | "offline" | "timeout" | "error";
const tz = () => Intl.DateTimeFormat().resolvedOptions().timeZone || "Europe/Warsaw";

export function SearchView() {
  const st = useSearchStore();
  const [status, setStatus] = useState<Status>(st.output ? "done" : "idle");
  const [draft, setDraft] = useState(st.query);
  const [detail, setDetail] = useState("");
  const [questions, setQuestions] = useState<Question[]>([]);
  const [extra, setExtra] = useState<SearchResult[]>([]);
  const [loadingMore, setLoadingMore] = useState(false);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const abort = useRef<AbortController | null>(null);
  const out = st.output;

  const run = useCallback(async (body: Record<string, unknown>, opts: { append?: boolean } = {}) => {
    abort.current?.abort();
    const ac = new AbortController();
    abort.current = ac;
    let timedOut = false;
    const timer = setTimeout(() => { timedOut = true; ac.abort(); }, 12_000);
    if (opts.append) setLoadingMore(true);
    else setStatus("loading");
    try {
      // POST: opis sprawy nie trafia do adresu ani referrera.
      const r = await fetch("/api/search", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ ...body, timezone: tz() }), signal: ac.signal, referrerPolicy: "no-referrer" });
      if (!r.ok) throw new Error(`http ${r.status}`);
      const data = (await r.json()) as SearchOutput;
      if (opts.append) setExtra((e) => [...e, ...data.results]);
      else {
        setExtra([]);
        setQuestions(data.questions);
        searchStore.set({ output: data, criteria: data.criteria, pending: false });
      }
      if (!opts.append) setStatus("done");
      return data;
    } catch {
      if (ac.signal.aborted && !timedOut) return null;
      searchStore.set({ pending: false });
      setStatus(timedOut ? "timeout" : typeof navigator !== "undefined" && !navigator.onLine ? "offline" : "error");
      return null;
    } finally {
      clearTimeout(timer);
      setLoadingMore(false);
    }
  }, []);

  useEffect(() => {
    const s = searchStore.get();
    if (s.pending) void run({ query: s.query, explicit: s.explicit, sort: s.sort });
  }, [run]);

  const strip = (list: CriterionView[]): Criterion[] => list.map(({ label: _l, ...c }) => { void _l; return c as Criterion; });
  const rerun = (criteria: Criterion[], more: Record<string, unknown> = {}) => run({ query: st.query, criteria, sort: st.sort, ...more });
  const criteria = st.criteria ?? [];
  const update = (next: Criterion[]) => rerun(next);
  const setCriterion = (c: Criterion) => update([...strip(criteria).filter((x) => x.id !== c.id), c]);
  const removeCriterion = (id: string) => update(strip(criteria).filter((x) => x.id !== id));

  function submitQuery(e: React.FormEvent) {
    e.preventDefault();
    const qy = draft.trim();
    if (!qy) return;
    searchStore.set({ query: qy, explicit: {}, criteria: null, output: null });
    void run({ query: qy, sort: st.sort });
  }
  function submitDetail(e: React.FormEvent) {
    e.preventDefault();
    if (!detail.trim()) return;
    void rerun(strip(criteria), { detail: detail.trim() }).then((d) => d && setDetail(""));
  }
  function changeSort(sort: SortKey) {
    searchStore.set({ sort });
    void run({ query: st.query, criteria: strip(criteria), sort });
  }
  async function more() {
    if (!out) return;
    await run({ query: st.query, criteria: strip(criteria), sort: st.sort, offset: out.results.length + extra.length }, { append: true });
  }

  const results = out ? [...out.results, ...extra] : [];
  const hasMore = out ? results.length < out.total : false;
  const activeFilters = criteria.filter((c) => ["location", "price", "when", "hours"].includes(c.type)).length;
  const must = criteria.filter((c) => c.strength === "must");
  const prefer = criteria.filter((c) => c.strength === "prefer");
  const blank = status === "idle" && !out;
  const qRef = useRef<HTMLTextAreaElement>(null);
  useAutoGrow(qRef, draft, 220);

  return (
    <div>
      <form onSubmit={submitQuery} role="search" aria-label="Zmień opis" className="card flex flex-col gap-2 p-2 shadow-card md:flex-row md:items-end">
        <label htmlFor="q" className="sr-only">Twój opis sytuacji</label>
        <textarea id="q" ref={qRef} rows={2} maxLength={2000} value={draft} onChange={(e) => setDraft(e.target.value)} placeholder="Opisz swoją sytuację własnymi słowami…"
          onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing && e.keyCode !== 229) { e.preventDefault(); (e.currentTarget.form as HTMLFormElement).requestSubmit(); } }}
          className="min-h-[52px] w-full shrink-0 resize-none rounded-md md:flex-1 md:shrink bg-transparent px-3 py-2 text-[16px] leading-relaxed focus:outline-none" />
        <button type="submit" className="btn btn-primary w-full md:w-auto">Szukaj <ArrowRight size={17} aria-hidden="true" /></button>
      </form>

      {blank && (
        <div className="mx-auto max-w-xl py-16 text-center">
          <h1 className="text-[26px] font-bold">Opisz, w czym potrzebujesz pomocy</h1>
          <p className="mt-3 text-muted">Wpisz kilka zdań powyżej. Ze względu na prywatność nie zapisujemy opisu w adresie strony, dlatego po odświeżeniu trzeba wpisać go ponownie.</p>
          <Link href="/#branze" className="btn btn-secondary mt-6">Przeglądaj branże</Link>
        </div>
      )}

      {!blank && (
        <>
          <section aria-labelledby="rozumiem-h" className="mt-6">
            <h1 id="rozumiem-h" className="text-[20px] font-bold md:text-[22px]">Tak rozumiem Twoje potrzeby</h1>
            {status === "loading" && !criteria.length ? (
              <div className="mt-4 flex flex-wrap gap-2" aria-hidden="true">{[120, 160, 140, 200, 110].map((w, i) => <span key={i} className="skeleton h-10 rounded-full" style={{ width: w }} />)}</div>
            ) : criteria.length === 0 && status !== "done" ? (
              <p className="mt-2 text-muted">Warunki pokażemy, gdy uda się pobrać wyniki.</p>
            ) : criteria.length === 0 ? (
              <p className="mt-2 text-muted">Nie rozpoznałem konkretnych warunków — szukam po treści opisu. Możesz dodać szczegół poniżej.</p>
            ) : (
              <div className="mt-3 grid gap-3 md:grid-cols-[auto_1fr] md:gap-x-5">
                <CriteriaRow title="Konieczne" items={must} onChange={setCriterion} onRemove={removeCriterion} />
                {prefer.length > 0 && <CriteriaRow title="Mile widziane" items={prefer} onChange={setCriterion} onRemove={removeCriterion} />}
              </div>
            )}
            <form onSubmit={submitDetail} className="mt-4 flex max-w-xl gap-2">
              <label htmlFor="detail" className="sr-only">Dodaj szczegół</label>
              <input id="detail" value={detail} onChange={(e) => setDetail(e.target.value)} maxLength={300} placeholder="Dodaj szczegół, np. „tylko po 17 i do 500 zł”" className="field !min-h-11 !rounded-full !py-2 text-[15px]" />
              <button type="submit" className="btn btn-secondary shrink-0" disabled={!detail.trim() || status === "loading"}><Plus size={16} aria-hidden="true" /> Dodaj</button>
            </form>
            <p className="mt-2 text-[13px] text-faint">Kliknij warunek, aby zmienić jego wagę, poprawić wartość lub go usunąć. Dopisek nie usuwa pozostałych warunków.</p>
          </section>

          {questions.length > 0 && (
            <section aria-label="Pytania doprecyzowujące" className="mt-5 rounded-lg border border-line bg-soft/60 p-4">
              {questions.map((qn) => (
                <div key={qn.id} className="mb-3 last:mb-0">
                  <p className="flex items-center gap-2 font-semibold"><CircleHelp size={18} className="text-accent" aria-hidden="true" />{qn.text}</p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {qn.options.map((o) => (
                      <button key={o.label} type="button" className="btn btn-secondary !min-h-11" onClick={() => { const ids = new Set(o.apply.map((a) => a.id)); void update([...strip(criteria).filter((c) => !ids.has(c.id)), ...o.apply]); }}>{o.label}</button>
                    ))}
                  </div>
                </div>
              ))}
              <button type="button" className="btn btn-quiet -ml-3 mt-1" onClick={() => setQuestions([])}>Pomiń pytania i pokaż wyniki</button>
            </section>
          )}

          <div className="mt-8 grid gap-8 lg:grid-cols-[240px_1fr]">
            <aside className="hidden lg:block" aria-label="Filtry">
              <Filters criteria={criteria} onSet={setCriterion} onRemove={removeCriterion} />
            </aside>

            <section aria-labelledby="wyniki-h" className="min-w-0">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 id="wyniki-h" className="text-[18px] font-bold" aria-live="polite" data-testid="results-count">
                  {status === "loading" ? "Szukam specjalistów…" : status === "done" && out ? (out.total ? `${out.total} ${pluralPl(out.total, "specjalista", "specjalistów", "specjalistów")} ${pluralPl(out.total, "spełnia", "spełnia", "spełnia")} warunki konieczne` : "Brak potwierdzonego dopasowania") : "Wyniki"}
                </h2>
                <div className="flex items-center gap-2">
                  <button type="button" className="btn btn-secondary !min-h-11 lg:hidden" onClick={() => setFiltersOpen(true)} data-testid="filters-open"><SlidersHorizontal size={16} aria-hidden="true" /> Filtry ({activeFilters})</button>
                  <label className="flex items-center gap-2 text-sm text-muted"><span className="hidden sm:inline">Sortuj:</span>
                    <select aria-label="Sortowanie" value={st.sort} onChange={(e) => changeSort(e.target.value as SortKey)} className="h-11 rounded-full border border-line-strong bg-surface px-4 text-[14.5px] font-semibold text-ink" data-testid="sort">
                      <option value="match">Dopasowanie</option><option value="soonest">Najbliższy termin</option><option value="price">Cena rosnąco</option>
                    </select>
                  </label>
                </div>
              </div>

              {(status === "loading" || (status === "done" && out && out.total > 0)) && <MatchDots key={status === "loading" ? "l" : out?.generatedAt} loading={status === "loading"} results={out?.results ?? []} />}
              {status === "loading" && <ul className="mt-4 space-y-4" aria-hidden="true">{[0, 1, 2].map((i) => <li key={i} className="card h-[268px] p-6"><div className="flex gap-4"><div className="skeleton h-[72px] w-[72px] !rounded-full" /><div className="flex-1 space-y-3"><div className="skeleton h-5 w-1/3" /><div className="skeleton h-4 w-1/2" /><div className="skeleton h-4 w-4/5" /><div className="skeleton h-4 w-3/5" /></div></div></li>)}</ul>}

              {(status === "offline" || status === "timeout" || status === "error") && (
                <div role="alert" className="card mt-4 flex flex-col items-start gap-3 p-6">
                  <p className="flex items-center gap-2 text-[17px] font-bold"><WifiOff size={20} aria-hidden="true" />
                    {status === "offline" ? "Brak połączenia z internetem" : status === "timeout" ? "Wyszukiwanie trwa zbyt długo" : "Nie udało się pobrać wyników"}</p>
                  <p className="text-muted">{status === "offline" ? "Sprawdź połączenie i spróbuj ponownie. Twój opis został zachowany." : "Twój opis i warunki zostały zachowane. Spróbuj ponownie za chwilę."}</p>
                  <button type="button" className="btn btn-primary" onClick={() => (criteria.length ? rerun(strip(criteria)) : run({ query: st.query, explicit: st.explicit, sort: st.sort }))}>Spróbuj ponownie</button>
                </div>
              )}

              {status === "done" && out && out.total === 0 && (
                <div className="card mt-4 p-6" data-testid="no-results">
                  <p className="text-[17px] font-bold">Nikt nie potwierdza wszystkich warunków koniecznych.</p>
                  <p className="mt-1 text-muted">Nie pokazujemy osób, które ich nie spełniają. Możesz zmienić jeden z warunków — nic nie zmienimy bez Twojego kliknięcia.</p>
                  {out.relaxations.length > 0 ? (
                    <ul className="mt-4 space-y-2">
                      {out.relaxations.map((r) => (
                        <li key={r.id + r.label}>
                          <button type="button" data-testid="relaxation" className="flex min-h-12 w-full items-center justify-between gap-3 rounded-md border border-line-strong px-4 py-2 text-left font-semibold hover:border-accent" onClick={() => update(r.criteria)}>
                            <span>{r.label} znajdziesz {r.count} {pluralPl(r.count, "osobę", "osoby", "osób")}</span><ArrowRight size={18} className="shrink-0 text-accent" aria-hidden="true" />
                          </button>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="mt-4 text-muted">Spróbuj opisać sytuację inaczej albo <Link href="/#branze" className="link">przejrzyj branże</Link>.</p>
                  )}
                </div>
              )}

              {status === "done" && results.length > 0 && (
                <>
                  {results.length > 1 && criteria.length > 0 && <Compare results={results.slice(0, 3)} criteria={criteria} now={out!.generatedAt} />}
                  <ul className="mt-4 space-y-4" data-testid="results">
                    {results.map((r) => <li key={r.expertId}><ResultCard r={r} now={out!.generatedAt} /></li>)}
                  </ul>
                  {hasMore && <div className="mt-6 text-center"><button type="button" className="btn btn-secondary btn-lg" onClick={more} disabled={loadingMore} data-testid="more">{loadingMore ? "Wczytuję…" : "Pokaż więcej"}</button></div>}
                  <p className="mt-6 text-[13px] text-faint">Kolejność zależy od zgodności z opisem, potwierdzonego doświadczenia, Twoich preferencji, dostępności i opinii. Płatny plan specjalisty nie ma na nią wpływu. <Link href="/zasady-rankingu" className="underline">Zasady rankingu</Link></p>
                </>
              )}
            </section>
          </div>

          <FilterSheet open={filtersOpen} onClose={() => setFiltersOpen(false)}>
            <Filters criteria={criteria} onSet={setCriterion} onRemove={removeCriterion} />
          </FilterSheet>
        </>
      )}
    </div>
  );
}

function CriteriaRow({ title, items, onChange, onRemove }: { title: string; items: CriterionView[]; onChange: (c: Criterion) => void; onRemove: (id: string) => void }) {
  return (
    <>
      <p className="pt-2 text-[13px] font-bold uppercase tracking-wider text-muted">{title}</p>
      <ul className="flex flex-wrap gap-2" data-testid={`criteria-${title === "Konieczne" ? "must" : "prefer"}`}>
        {items.map((c) => <li key={c.id}><CriterionChip c={c} onChange={onChange} onRemove={onRemove} /></li>)}
      </ul>
    </>
  );
}

function CriterionChip({ c, onChange, onRemove }: { c: CriterionView; onChange: (c: Criterion) => void; onRemove: (id: string) => void }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent | KeyboardEvent) => {
      if (e instanceof KeyboardEvent ? e.key === "Escape" : !ref.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", close);
    return () => { document.removeEventListener("mousedown", close); document.removeEventListener("keydown", close); };
  }, [open]);
  const { label, ...raw } = c;
  const base = raw as Criterion;
  const must = c.strength === "must";
  const canToggle = c.type !== "profession" && !(c.type === "tag" && c.negated);
  return (
    <div ref={ref} className="relative">
      <button type="button" aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen((v) => !v)} data-testid="criterion" data-id={c.id} data-strength={c.strength}
        className={`inline-flex min-h-11 items-center gap-1.5 rounded-full border px-3.5 text-[14.5px] font-semibold ${must ? "border-accent/30 bg-soft text-accent-strong" : "border-line-strong bg-surface text-ink"}`}>
        {label}<ChevronDown size={15} aria-hidden="true" className="opacity-60" />
      </button>
      {open && (
        <div role="menu" aria-label={`Warunek: ${label}`} className="absolute left-0 top-[calc(100%+6px)] z-30 w-[270px] rounded-lg border border-line bg-surface p-2 shadow-search">
          {canToggle && (
            <button role="menuitem" type="button" data-testid="criterion-toggle" className="flex min-h-11 w-full items-center gap-2 rounded-md px-3 text-left text-[14.5px] font-semibold hover:bg-soft" onClick={() => { setOpen(false); onChange({ ...base, strength: must ? "prefer" : "must" } as Criterion); }}>
              {must ? "Zmień na „mile widziane”" : "Zmień na „konieczne”"}
            </button>
          )}
          <ValueEditor c={base} onChange={(n) => { setOpen(false); onChange(n); }} />
          <button role="menuitem" type="button" data-testid="criterion-remove" className="flex min-h-11 w-full items-center gap-2 rounded-md px-3 text-left text-[14.5px] font-semibold text-danger hover:bg-danger-soft" onClick={() => { setOpen(false); onRemove(c.id); }}>
            <X size={15} aria-hidden="true" /> Usuń warunek
          </button>
        </div>
      )}
    </div>
  );
}

const HOURS = [["Rano (6–12)", 360, 720], ["Po południu (12–17)", 720, 1020], ["Wieczorem (17–22)", 1020, 1320], ["Po 17:00", 1020, 1440]] as const;

/** Poprawianie wartości warunku (cena, termin, godziny, miejsce). */
function ValueEditor({ c, onChange }: { c: Criterion; onChange: (c: Criterion) => void }) {
  const cls = "field !min-h-11 !py-1.5 text-[14.5px]";
  if (c.type === "price") {
    return (
      <form className="flex items-center gap-2 px-3 py-2" onSubmit={(e) => { e.preventDefault(); const v = Number(new FormData(e.currentTarget).get("v")); if (v > 0) onChange({ ...c, maxPLN: Math.round(v) }); }}>
        <label className="text-[14px] font-semibold" htmlFor={`pe-${c.id}`}>Do</label>
        <input id={`pe-${c.id}`} name="v" type="number" min={1} max={20000} defaultValue={c.maxPLN} className={cls} /><span className="text-sm">zł</span>
        <button className="btn btn-secondary !min-h-11 !px-3" aria-label="Zapisz kwotę"><Check size={16} aria-hidden="true" /></button>
      </form>
    );
  }
  if (c.type === "when") {
    const val = c.window.kind === "days" ? `days_${c.window.days}` : c.window.kind;
    return (
      <div className="px-3 py-2"><label className="sr-only" htmlFor={`we-${c.id}`}>Termin</label>
        <select id={`we-${c.id}`} className={cls} value={val} onChange={(e) => { const v = e.target.value; onChange({ ...c, window: v.startsWith("days_") ? { kind: "days", days: Number(v.slice(5)) } : { kind: v as "today" } }); }}>
          <option value="today">Dzisiaj</option><option value="tomorrow">Jutro</option><option value="this_week">W tym tygodniu</option><option value="next_week">W przyszłym tygodniu</option>
          {[3, 7, 14, 21].map((d) => <option key={d} value={`days_${d}`}>W ciągu {d} dni</option>)}
          {c.window.kind === "days" && ![3, 7, 14, 21].includes(c.window.days) && <option value={val}>W ciągu {c.window.days} dni</option>}
        </select>
      </div>
    );
  }
  if (c.type === "hours") {
    const val = `${c.fromMin}-${c.toMin}`;
    return (
      <div className="px-3 py-2"><label className="sr-only" htmlFor={`he-${c.id}`}>Godziny</label>
        <select id={`he-${c.id}`} className={cls} value={val} onChange={(e) => { const [a, b] = e.target.value.split("-").map(Number); onChange({ ...c, fromMin: a, toMin: b }); }}>
          {!HOURS.some(([, a, b]) => `${a}-${b}` === val) && <option value={val}>Bez zmian</option>}
          {HOURS.map(([l, a, b]) => <option key={l} value={`${a}-${b}`}>{l}</option>)}
        </select>
      </div>
    );
  }
  return null;
}

function Filters({ criteria, onSet, onRemove }: { criteria: CriterionView[]; onSet: (c: Criterion) => void; onRemove: (id: string) => void }) {
  const loc = criteria.find((c) => c.type === "location");
  const price = criteria.find((c) => c.type === "price");
  const when = criteria.find((c) => c.type === "when");
  const hours = criteria.find((c) => c.type === "hours");
  const city = loc?.type === "location" ? loc.anyOf.find((o) => o.mode === "in_person")?.city ?? "" : "";
  const online = loc?.type === "location" && loc.anyOf.some((o) => o.mode === "online");
  const inPerson = loc?.type === "location" && loc.anyOf.some((o) => o.mode === "in_person");
  const modeVal = !loc ? "any" : online && inPerson ? "both" : online ? "online" : "in_person";
  const [cityDraft, setCityDraft] = useState(city ?? "");
  useEffect(() => setCityDraft(city ?? ""), [city]);
  const sel = "field !min-h-11 !py-2 text-[14.5px]";
  const setLoc = (mode: string, cty: string) => {
    if (mode === "any") return onRemove("location");
    const anyOf = [...(mode !== "online" ? [{ mode: "in_person" as const, city: cty.trim() || null }] : []), ...(mode !== "in_person" ? [{ mode: "online" as const }] : [])];
    onSet({ id: "location", type: "location", anyOf, strength: "must" });
  };
  return (
    <div className="space-y-6" data-testid="filters">
      <div><label className="label" htmlFor="f-mode">Forma spotkania</label>
        <select id="f-mode" className={sel} value={modeVal} onChange={(e) => setLoc(e.target.value, cityDraft)}>
          <option value="any">Dowolna</option><option value="online">Tylko online</option><option value="in_person">Tylko na miejscu</option><option value="both">Na miejscu albo online</option>
        </select>
        {(modeVal === "in_person" || modeVal === "both") && (
          <form className="mt-2 flex gap-2" onSubmit={(e) => { e.preventDefault(); setLoc(modeVal, cityDraft); }}>
            <label className="sr-only" htmlFor="f-city">Miasto</label>
            <input id="f-city" className={sel} value={cityDraft} onChange={(e) => setCityDraft(e.target.value)} placeholder="Miasto" maxLength={60} />
            <button className="btn btn-secondary !min-h-11 !px-3" aria-label="Zastosuj miasto"><Check size={16} aria-hidden="true" /></button>
          </form>
        )}
      </div>
      <div><label className="label" htmlFor="f-when">Termin</label>
        <select id="f-when" className={sel} value={when?.type === "when" ? (when.window.kind === "days" ? `days_${when.window.days}` : when.window.kind) : "any"}
          onChange={(e) => { const v = e.target.value; if (v === "any") return onRemove("when"); onSet({ id: "when", type: "when", strength: "must", window: v.startsWith("days_") ? { kind: "days", days: Number(v.slice(5)) } : { kind: v as "today" } }); }}>
          <option value="any">Dowolny</option><option value="today">Dzisiaj</option><option value="tomorrow">Jutro</option><option value="this_week">W tym tygodniu</option><option value="next_week">W przyszłym tygodniu</option><option value="days_3">W ciągu 3 dni</option><option value="days_7">W ciągu 7 dni</option><option value="days_14">W ciągu 14 dni</option><option value="days_21">W ciągu 21 dni</option>
        </select>
      </div>
      <div><label className="label" htmlFor="f-hours">Godziny</label>
        <select id="f-hours" className={sel} value={hours?.type === "hours" ? `${hours.fromMin}-${hours.toMin}` : "any"}
          onChange={(e) => { if (e.target.value === "any") return onRemove("hours"); const [a, b] = e.target.value.split("-").map(Number); onSet({ id: "hours", type: "hours", fromMin: a, toMin: b, strength: "must" }); }}>
          <option value="any">Dowolne</option>
          {hours?.type === "hours" && !HOURS.some(([, a, b]) => a === hours.fromMin && b === hours.toMin) && <option value={`${hours.fromMin}-${hours.toMin}`}>{hours.label}</option>}
          {HOURS.map(([l, a, b]) => <option key={l} value={`${a}-${b}`}>{l}</option>)}
        </select>
      </div>
      <div><label className="label" htmlFor="f-price">Cena konsultacji</label>
        <select id="f-price" className={sel} value={price?.type === "price" ? String(price.maxPLN) : "any"}
          onChange={(e) => (e.target.value === "any" ? onRemove("price") : onSet({ id: "price", type: "price", maxPLN: Number(e.target.value), strength: "must" }))}>
          <option value="any">Dowolna</option>
          {price?.type === "price" && ![200, 300, 400, 500, 700].includes(price.maxPLN) && <option value={price.maxPLN}>do {price.maxPLN} zł</option>}
          {[200, 300, 400, 500, 700].map((v) => <option key={v} value={v}>do {v} zł</option>)}
        </select>
        <p className="hint mt-1.5">Dotyczy porównywanej konsultacji, nie całej usługi.</p>
      </div>
    </div>
  );
}

function FilterSheet({ open, onClose, children }: { open: boolean; onClose: () => void; children: React.ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);
  return (
    <dialog ref={ref} onClose={onClose} aria-label="Filtry" className="fixed inset-x-0 bottom-0 top-auto m-0 max-h-[85dvh] w-full max-w-none rounded-t-xl bg-surface p-5 pb-[calc(20px+env(safe-area-inset-bottom))] backdrop:bg-ink/30 lg:hidden">
      <div className="mb-4 flex items-center justify-between"><h2 className="text-[18px] font-bold">Filtry</h2>
        <button type="button" onClick={onClose} aria-label="Zamknij filtry" className="inline-flex h-11 w-11 items-center justify-center rounded-full hover:bg-soft"><X size={20} aria-hidden="true" /></button></div>
      {open && children}
      <button type="button" className="btn btn-primary btn-lg mt-6 w-full" onClick={onClose}>Pokaż wyniki</button>
    </dialog>
  );
}

const BASIS: Record<string, string> = { declaration: "deklaracja specjalisty", verified: "zweryfikowane", review: "z opinii po spotkaniu", calendar: "z kalendarza", price: "z cennika" };

function ResultCard({ r, now }: { r: SearchResult; now: string }) {
  const zone = tz();
  const book = (start?: string) => `/rezerwuj/${r.slug}?${new URLSearchParams({ ...(r.service ? { usluga: r.service.id } : {}), ...(start ? { termin: `t${Math.floor(new Date(start).getTime() / 1000)}` } : {}), src: "catalog" })}`;
  return (
    <article className="card p-5 md:p-6" data-testid="result" data-expert={r.slug}>
      <div className="flex gap-4">
        <Link href={`/${r.slug}`} tabIndex={-1} aria-hidden="true"><Portrait name={r.name} portrait={r.portrait} photoUrl={r.photoUrl} size={72} /></Link>
        <div className="min-w-0 flex-1">
          <h3 className="text-[19px] font-bold leading-tight"><Link href={`/${r.slug}`} className="hover:text-accent">{r.name}</Link></h3>
          <p className="mt-0.5 text-[15px] text-muted">{r.title} · {modeLabel(r.offersOnline, r.offersInPerson, r.city)}</p>
          <p className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[13.5px]">
            {r.verification.status === "verified" && <span className="inline-flex items-center gap-1 font-semibold text-accent"><Check size={14} aria-hidden="true" />{r.verification.label}</span>}
            {r.rating.count > 0 ? <span className="text-muted"><span className="font-bold text-ink">{r.rating.average?.toFixed(1).replace(".", ",")}</span> · {reviewsLabel(r.rating.count)}</span> : <span className="rounded-full bg-soft px-2 py-0.5 font-semibold text-accent-strong">Nowy profil</span>}
          </p>
        </div>
      </div>

      <div className="mt-4">
        <p className="text-[13px] font-bold uppercase tracking-wider text-muted">Dlaczego ta osoba?</p>
        <ul className="mt-2 space-y-1.5">
          {r.reasons.map((x, i) => (
            <li key={i} className="flex gap-2 text-[15px]"><Check size={17} className="mt-1 shrink-0 text-accent" aria-hidden="true" />
              <span>{x.anchor ? <Link href={`/${r.slug}#${x.anchor}`} className="underline decoration-line-strong underline-offset-4 hover:decoration-accent">{x.text}</Link> : x.text}
                {x.basis && <span className="ml-1.5 whitespace-nowrap text-[12.5px] text-faint">({BASIS[x.basis]})</span>}</span></li>
          ))}
          {r.gaps.map((x, i) => (
            <li key={`g${i}`} className="flex gap-2 text-[15px] text-warn" data-testid="gap"><Minus size={17} className="mt-1 shrink-0" aria-hidden="true" /><span>{x.text}</span></li>
          ))}
        </ul>
      </div>

      <div className="mt-5 flex flex-col gap-4 border-t border-line pt-4 md:flex-row md:items-end md:justify-between">
        <div className="min-w-0">
          {r.service ? (
            <>
              <p className="text-[15px]"><span className="font-bold">{r.service.name}</span> · {r.service.durationMin} min · <span className="font-bold">{formatPrice(r.service.priceMinor, r.service.currency)}</span></p>
              {r.service.note && <p className="text-[13.5px] text-muted">{r.service.note}</p>}
            </>
          ) : <p className="text-[15px] text-muted">Ten profil nie ma jeszcze usługi z rezerwacją online.</p>}
          {r.slots.length > 0 ? (
            <div className="mt-2.5 flex flex-wrap gap-2">
              {r.slots.map((s) => <Link key={s.start} href={book(s.start)} data-testid="slot" className="inline-flex min-h-11 items-center rounded-full border border-accent/40 px-3.5 text-[14.5px] font-semibold text-accent-strong hover:bg-soft">{formatSlotRelative(s.start, zone, now)}</Link>)}
            </div>
          ) : r.service ? <p className="mt-2 text-[14px] font-semibold text-warn">{r.hasAnySlot ? "Brak terminów spełniających wybrane warunki." : "Brak wolnych terminów w najbliższych 3 tygodniach."}</p> : null}
        </div>
        <div className="flex shrink-0 gap-2">
          <Link href={`/${r.slug}`} className="btn btn-secondary flex-1 md:flex-none">Zobacz profil</Link>
          {r.service && r.hasAnySlot && <Link href={book()} className="btn btn-primary flex-1 md:flex-none">Wybierz termin</Link>}
        </div>
      </div>
    </article>
  );
}

const STATE = { yes: ["Tak", "text-accent-strong"], no: ["Nie", "text-danger"], unknown: ["Do potwierdzenia", "text-warn"] } as const;

function Compare({ results, criteria, now }: { results: SearchResult[]; criteria: CriterionView[]; now: string }) {
  const zone = tz();
  const rows = criteria.filter((c) => !(c.type === "tag" && c.negated));
  return (
    <details className="card mt-4 overflow-hidden" open data-testid="compare">
      <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between px-5 text-[16px] font-bold">Porównaj {results.length === 3 ? "trzy" : "dwie"} pierwsze osoby<ChevronDown size={18} aria-hidden="true" /></summary>
      <div className="overflow-x-auto border-t border-line">
        <table className="w-full min-w-[560px] border-collapse text-left text-[14.5px]">
          <thead><tr><th className="w-[30%] px-5 py-3 text-[13px] font-bold uppercase tracking-wider text-muted">Kryterium</th>
            {results.map((r) => <th key={r.expertId} className="px-3 py-3 font-bold"><Link href={`/${r.slug}`} className="hover:text-accent">{r.name}</Link></th>)}</tr></thead>
          <tbody>
            {rows.map((c) => (
              <tr key={c.id} className="border-t border-line"><th scope="row" className="px-5 py-2.5 font-semibold">{c.label}<span className="block text-[12px] font-normal text-faint">{c.strength === "must" ? "konieczne" : "mile widziane"}</span></th>
                {results.map((r) => { const s = STATE[r.criteria[c.id] ?? "unknown"]; return <td key={r.expertId} className={`px-3 py-2.5 font-semibold ${s[1]}`}>{s[0]}</td>; })}</tr>
            ))}
            <tr className="border-t border-line"><th scope="row" className="px-5 py-2.5 font-semibold">Konsultacja</th>{results.map((r) => <td key={r.expertId} className="px-3 py-2.5">{r.service ? `${formatPrice(r.service.priceMinor)} · ${r.service.durationMin} min` : "—"}</td>)}</tr>
            <tr className="border-t border-line"><th scope="row" className="px-5 py-2.5 font-semibold">Najbliższy termin</th>{results.map((r) => <td key={r.expertId} className="px-3 py-2.5">{r.slots[0] ? formatSlotRelative(r.slots[0].start, zone, now) : "brak"}</td>)}</tr>
            <tr className="border-t border-line"><th scope="row" className="px-5 py-2.5 font-semibold">Opinie</th>{results.map((r) => <td key={r.expertId} className="px-3 py-2.5">{r.rating.count ? `${r.rating.average?.toFixed(1).replace(".", ",")} (${r.rating.count})` : "Nowy profil"}</td>)}</tr>
          </tbody>
        </table>
      </div>
    </details>
  );
}
