"use client";
import { Plus, Trash2 } from "lucide-react";
import { useId, useRef, useState } from "react";
import { Portrait } from "@/components/Portrait";
import type { OwnExpert, OwnFact } from "@/domain/profiles/owner";
import { CATEGORIES, CITIES, LANGUAGES, PROFESSIONS, TAGS } from "@/domain/search/lexicon";
import { Check, ConfirmDialog, FeedbackLine, Section, Toggle, capitalize, readResult, useAction, usePanel } from "./shared";

type Form = {
  firstName: string; lastName: string; title: string; professionKey: string; headline: string; about: string; helps: string[]; notDoing: string[];
  city: string; languages: string[]; offersOnline: boolean; offersInPerson: boolean; years: string; cancellationPolicy: string; slug: string;
  contactEmail: string; contactPhone: string;
};

const toForm = (e: OwnExpert): Form => ({
  firstName: e.firstName, lastName: e.lastName, title: e.title, professionKey: e.professionKey ?? "", headline: e.headline, about: e.about,
  helps: e.helps.length >= 3 ? e.helps : [...e.helps, ...Array<string>(3 - e.helps.length).fill("")], notDoing: e.notDoing,
  city: e.city, languages: e.languages, offersOnline: e.offersOnline, offersInPerson: e.offersInPerson, years: e.yearsExperience == null ? "" : String(e.yearsExperience),
  cancellationPolicy: e.cancellationPolicy, slug: e.slug, contactEmail: e.contactEmail ?? "", contactPhone: e.contactPhone ?? "",
});

function ListEditor({ legend, hint, items, onChange, min, max, placeholder, addLabel }: {
  legend: string; hint: string; items: string[]; onChange: (v: string[]) => void; min: number; max: number; placeholder: string; addLabel: string;
}) {
  return (
    <fieldset>
      <legend className="label !mb-1">{legend}</legend>
      <p className="hint mb-2.5">{hint}</p>
      <ul className="space-y-2">
        {items.map((v, i) => (
          <li key={i} className="flex items-center gap-1.5">
            <input className="field" aria-label={`${legend} — pozycja ${i + 1}`} value={v} maxLength={200} placeholder={placeholder} onChange={(e) => onChange(items.map((x, j) => (j === i ? e.target.value : x)))} />
            <button type="button" disabled={items.length <= min} aria-label={`Usuń pozycję ${i + 1}: ${legend}`} onClick={() => onChange(items.filter((_, j) => j !== i))}
              className="flex h-11 w-11 flex-none items-center justify-center !rounded-full text-muted hover:bg-danger-soft hover:text-danger disabled:opacity-35 disabled:hover:bg-transparent disabled:hover:text-muted">
              <Trash2 size={18} aria-hidden />
            </button>
          </li>
        ))}
      </ul>
      {items.length < max && (
        <button type="button" className="btn btn-quiet -ml-3 mt-1.5 text-[14.5px]" onClick={() => onChange([...items, ""])}><Plus size={16} aria-hidden /> {addLabel}</button>
      )}
    </fieldset>
  );
}

function ProfileForm() {
  const { expert, call } = usePanel();
  const [f, setF] = useState<Form>(() => toForm(expert));
  const [slugMsg, setSlugMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const act = useAction();
  const id = useId();
  const set = <K extends keyof Form>(k: K, v: Form[K]) => { setF((p) => ({ ...p, [k]: v })); act.setFb(null); };
  const host = expert.url.replace(/^https?:\/\//, "").replace(/\/[^/]*$/, "/");

  async function checkSlug() {
    const raw = f.slug.trim();
    if (!raw || raw === expert.slug) return setSlugMsg(null);
    const r = await call<{ slug: string; free: boolean; suggestion: string }>("slug.check", { slug: raw }, { refresh: false });
    if (!r.ok) return setSlugMsg({ ok: false, text: r.error.message });
    if (r.data.slug !== raw) setF((p) => ({ ...p, slug: r.data.slug }));
    setSlugMsg(r.data.free
      ? { ok: true, text: `Adres „${r.data.slug}” jest wolny.` }
      : { ok: false, text: `Ten adres jest zajęty lub niedostępny. Propozycja: ${r.data.suggestion}` });
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const helps = f.helps.map((x) => x.trim()).filter(Boolean);
    const notDoing = f.notDoing.map((x) => x.trim()).filter(Boolean);
    const years = f.years.trim() === "" ? null : Number(f.years);
    const fail = (text: string) => act.setFb({ kind: "err", text });
    if (!f.firstName.trim() || !f.lastName.trim()) return fail("Uzupełnij imię i nazwisko.");
    if (helps.some((x) => x.length < 2) || notDoing.some((x) => x.length < 2)) return fail("Pozycje na listach muszą mieć co najmniej 2 znaki.");
    if (helps.length > 0 && helps.length < 3) return fail("Na liście „W czym pomagam” podaj od 3 do 6 sytuacji.");
    if (!f.languages.length) return fail("Wybierz co najmniej jeden język.");
    if (!f.offersOnline && !f.offersInPerson) return fail("Wybierz co najmniej jedną formę spotkań.");
    if (years != null && (!Number.isInteger(years) || years < 0 || years > 70)) return fail("Lata doświadczenia podaj jako liczbę od 0 do 70.");
    const patch: Record<string, unknown> = {
      firstName: f.firstName, lastName: f.lastName, title: f.title, professionKey: f.professionKey || null, headline: f.headline, about: f.about, helps, notDoing,
      city: f.city, languages: f.languages, offersOnline: f.offersOnline, offersInPerson: f.offersInPerson, yearsExperience: years,
      cancellationPolicy: f.cancellationPolicy, contactEmail: f.contactEmail.trim(), contactPhone: f.contactPhone.trim(),
    };
    if (f.slug.trim() && f.slug.trim() !== expert.slug) patch.slug = f.slug.trim();
    const r = await act.run(() => call("profile.update", { patch }), "Zapisano profil.");
    if (r.ok) setSlugMsg(null);
  }

  return (
    <Section id="profil-dane" title="Dane profilu" intro="To, co tu wpiszesz, widzą klienci na Twoim profilu — poza danymi kontaktowymi na dole.">
      <form onSubmit={(e) => void submit(e)} noValidate className="grid gap-x-4 gap-y-5 sm:grid-cols-2">
        <div>
          <label className="label" htmlFor={`${id}-fn`}>Imię</label>
          <input id={`${id}-fn`} className="field" autoComplete="given-name" maxLength={60} value={f.firstName} onChange={(e) => set("firstName", e.target.value)} />
        </div>
        <div>
          <label className="label" htmlFor={`${id}-ln`}>Nazwisko</label>
          <input id={`${id}-ln`} className="field" autoComplete="family-name" maxLength={80} value={f.lastName} onChange={(e) => set("lastName", e.target.value)} />
        </div>
        <div>
          <label className="label" htmlFor={`${id}-title`}>Tytuł zawodowy</label>
          <input id={`${id}-title`} className="field" maxLength={80} value={f.title} onChange={(e) => set("title", e.target.value)} placeholder="np. radczyni prawna" />
        </div>
        <div>
          <label className="label" htmlFor={`${id}-prof`}>Zawód</label>
          <select id={`${id}-prof`} className="field" value={f.professionKey} onChange={(e) => set("professionKey", e.target.value)}>
            <option value="">Wybierz zawód</option>
            {CATEGORIES.map((c) => {
              const list = PROFESSIONS.filter((p) => p.category === c.key);
              return list.length ? (
                <optgroup key={c.key} label={c.name}>
                  {list.map((p) => <option key={p.key} value={p.key}>{capitalize(p.name)}</option>)}
                </optgroup>
              ) : null;
            })}
          </select>
        </div>
        <div className="sm:col-span-2">
          <label className="label" htmlFor={`${id}-hl`}>Jedno zdanie: „Pomagam…”</label>
          <input id={`${id}-hl`} className="field" maxLength={180} value={f.headline} onChange={(e) => set("headline", e.target.value)} placeholder="Pomagam…" aria-describedby={`${id}-hl-h`} />
          <p id={`${id}-hl-h`} className="hint mt-1.5">Komu i w czym pomagasz — tak, jak powiedziałbyś to klientowi. {f.headline.length}/180</p>
        </div>
        <div className="sm:col-span-2">
          <label className="label" htmlFor={`${id}-about`}>O mnie</label>
          <textarea id={`${id}-about`} className="field" rows={5} maxLength={1500} value={f.about} onChange={(e) => set("about", e.target.value)} />
        </div>
        <div className="sm:col-span-2">
          <ListEditor legend="W czym pomagam" hint="Od 3 do 6 konkretnych sytuacji, z którymi przychodzą klienci." items={f.helps} onChange={(v) => set("helps", v)} min={3} max={6} placeholder="np. Wspólnik podejmuje decyzje bez Ciebie" addLabel="Dodaj sytuację" />
        </div>
        <div className="sm:col-span-2">
          <ListEditor legend="Czego nie prowadzę" hint="Uczciwa informacja oszczędza czas Tobie i klientom. Maksymalnie 6 pozycji." items={f.notDoing} onChange={(v) => set("notDoing", v)} min={0} max={6} placeholder="np. Sprawy karne" addLabel="Dodaj pozycję" />
        </div>
        <div>
          <label className="label" htmlFor={`${id}-city`}>Miasto</label>
          <input id={`${id}-city`} className="field" list={`${id}-cities`} maxLength={60} value={f.city} onChange={(e) => set("city", e.target.value)} autoComplete="address-level2" />
          <datalist id={`${id}-cities`}>{CITIES.map((c) => <option key={c.norm} value={c.name} />)}</datalist>
        </div>
        <div>
          <label className="label" htmlFor={`${id}-years`}>Lata doświadczenia</label>
          <input id={`${id}-years`} className="field" type="number" inputMode="numeric" min={0} max={70} value={f.years} onChange={(e) => set("years", e.target.value)} />
        </div>
        <fieldset>
          <legend className="label">Formy pracy</legend>
          <Check checked={f.offersOnline} onChange={(v) => set("offersOnline", v)} label="Online" />
          <Check checked={f.offersInPerson} onChange={(v) => set("offersInPerson", v)} label="Na miejscu" />
        </fieldset>
        <fieldset>
          <legend className="label">Języki</legend>
          <div className="grid grid-cols-2 gap-x-4">
            {LANGUAGES.map((l) => (
              <Check key={l.code} checked={f.languages.includes(l.code)} label={capitalize(l.name)}
                onChange={(v) => set("languages", v ? [...f.languages, l.code] : f.languages.filter((x) => x !== l.code))} />
            ))}
          </div>
        </fieldset>
        <div className="sm:col-span-2">
          <label className="label" htmlFor={`${id}-cancel`}>Zasady odwołania</label>
          <textarea id={`${id}-cancel`} className="field" rows={3} maxLength={600} value={f.cancellationPolicy} onChange={(e) => set("cancellationPolicy", e.target.value)} />
        </div>
        <div className="sm:col-span-2">
          <label className="label" htmlFor={`${id}-slug`}>Adres profilu</label>
          <div className="flex min-h-12 items-center rounded-[14px] border border-line-strong bg-white focus-within:outline focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-accent">
            <span className="hidden flex-none pl-3.5 text-[15px] text-muted sm:inline">{host}</span>
            <span aria-hidden className="flex-none pl-3.5 text-[15px] text-muted sm:hidden">/</span>
            <input id={`${id}-slug`} className="min-h-11 min-w-0 flex-1 bg-transparent py-2 pl-0.5 pr-3.5 text-[16px] font-semibold !outline-none" maxLength={60} value={f.slug} spellCheck={false} autoCapitalize="none"
              onChange={(e) => { set("slug", e.target.value); setSlugMsg(null); }} onBlur={() => void checkSlug()} aria-describedby={`${id}-slug-h`} />
          </div>
          <p id={`${id}-slug-h`} className="hint mt-1.5">Małe litery, cyfry i myślniki. Po zmianie stary adres przestanie działać.</p>
          <p aria-live="polite" className={`text-[14px] font-semibold ${slugMsg ? "mt-1" : "sr-only"} ${slugMsg?.ok ? "text-accent" : "text-danger"}`}>{slugMsg?.text ?? ""}</p>
        </div>

        <div className="rounded-[18px] bg-bg p-5 sm:col-span-2">
          <h3 className="text-[16px] font-bold">Kontakt do Ciebie <span className="ml-1 inline-flex min-h-6 items-center rounded-full bg-surface px-2.5 align-middle text-[12.5px] font-semibold text-muted ring-1 ring-line">Niewidoczne publicznie</span></h3>
          <p className="hint mt-1">Na ten adres wysyłamy powiadomienia o rezerwacjach. Nie pokazujemy go na profilu ani w MCP.</p>
          <div className="mt-3 grid gap-4 sm:grid-cols-2">
            <div>
              <label className="label" htmlFor={`${id}-ce`}>Prywatny e-mail</label>
              <input id={`${id}-ce`} className="field" type="email" autoComplete="email" maxLength={254} value={f.contactEmail} onChange={(e) => set("contactEmail", e.target.value)} />
            </div>
            <div>
              <label className="label" htmlFor={`${id}-cp`}>Telefon kontaktowy</label>
              <input id={`${id}-cp`} className="field" type="tel" autoComplete="tel" maxLength={40} value={f.contactPhone} onChange={(e) => set("contactPhone", e.target.value)} />
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 sm:col-span-2">
          <button type="submit" className="btn btn-primary" disabled={act.busy}>{act.busy ? "Zapisywanie…" : "Zapisz profil"}</button>
          <FeedbackLine fb={act.fb} />
        </div>
      </form>
    </Section>
  );
}

function Photo() {
  const { expert, reload } = usePanel();
  const act = useAction();
  const input = useRef<HTMLInputElement>(null);
  const name = `${expert.firstName} ${expert.lastName}`.trim() || "Profil";

  async function upload(file: File) {
    if (file.size > 2 * 1024 * 1024) return act.setFb({ kind: "err", text: "Zdjęcie może mieć maksymalnie 2 MB." });
    const body = new FormData();
    body.set("expertId", expert.id);
    body.set("photo", file);
    const r = await act.run(async () => readResult(await fetch("/api/owner/photo", { method: "POST", body })), "Zapisano zdjęcie.");
    if (r.ok) await reload();
  }
  async function remove() {
    const r = await act.run(async () => readResult(await fetch(`/api/owner/photo?expertId=${encodeURIComponent(expert.id)}`, { method: "DELETE" })), "Usunięto zdjęcie.");
    if (r.ok) await reload();
  }

  return (
    <Section id="profil-zdjecie" title="Zdjęcie" intro="JPG, PNG lub WebP, do 2 MB. Bez zdjęcia pokazujemy neutralną ilustrację.">
      <div className="flex flex-wrap items-center gap-5">
        <Portrait name={name} portrait={expert.portrait} photoUrl={expert.photoUrl} size={96} />
        <div className="flex flex-wrap gap-2.5">
          <input ref={input} id="panel-photo-input" type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" tabIndex={-1} aria-label="Plik ze zdjęciem"
            onChange={(e) => { const file = e.target.files?.[0]; e.target.value = ""; if (file) void upload(file); }} />
          <button type="button" className="btn btn-secondary" disabled={act.busy} onClick={() => input.current?.click()}>{act.busy ? "Chwileczkę…" : expert.photoUrl ? "Zmień zdjęcie" : "Dodaj zdjęcie"}</button>
          {expert.photoUrl && <button type="button" className="btn px-3 text-danger hover:bg-danger-soft" disabled={act.busy} onClick={() => void remove()}>Usuń zdjęcie</button>}
        </div>
      </div>
      <FeedbackLine fb={act.fb} className="mt-4" />
    </Section>
  );
}

const KIND_LABEL: Record<string, string> = { declaration: "Deklaracja", verified: "Zweryfikowane", review: "Z opinii" };
const SECTIONS = [
  { value: "experience", label: "Doświadczenie" },
  { value: "credential", label: "Kwalifikacje" },
  { value: "collaboration", label: "Współpraca z innymi specjalistami" },
  { value: "scope", label: "Zakres pracy" },
  { value: "exclusion", label: "Czego nie prowadzę" },
];

function FactRow({ fact, busy, onToggle, onSave, onDelete }: { fact: OwnFact; busy: boolean; onToggle: (v: boolean) => void; onSave: (text: string) => Promise<boolean>; onDelete: () => void }) {
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState(fact.text);
  const own = fact.kind === "declaration";
  return (
    <li data-testid="panel-fact" className="py-4 first:pt-0 last:pb-0">
      {editing ? (
        <div>
          <label className="block">
            <span className="sr-only">Treść faktu</span>
            <textarea className="field" rows={2} maxLength={240} value={text} onChange={(e) => setText(e.target.value)} />
          </label>
          <div className="mt-2 flex gap-2">
            <button type="button" className="btn btn-primary" disabled={busy || text.trim().length < 4} onClick={() => void onSave(text).then((ok) => { if (ok) setEditing(false); })}>Zapisz</button>
            <button type="button" className="btn btn-secondary" onClick={() => { setText(fact.text); setEditing(false); }}>Anuluj</button>
          </div>
        </div>
      ) : own ? (
        <Toggle
          checked={fact.approved} disabled={busy} onChange={onToggle} label={fact.text}
          description={<FactMeta fact={fact} actions={
            <span className="-ml-3 flex">
              <button type="button" className="btn btn-quiet text-[14.5px]" onClick={() => setEditing(true)}>Edytuj<span className="sr-only">: {fact.text}</span></button>
              <button type="button" className="btn px-3 text-[14.5px] text-danger hover:bg-danger-soft" disabled={busy} onClick={onDelete}>Usuń<span className="sr-only">: {fact.text}</span></button>
            </span>
          } />}
        />
      ) : (
        <div>
          <p className="text-[15.5px] font-semibold">{fact.text}</p>
          <div className="mt-1 text-[14.5px] text-muted"><FactMeta fact={fact} /></div>
          <p className="hint mt-1.5">Ten wpis pochodzi z weryfikacji lub opinii — nie można go edytować.</p>
        </div>
      )}
    </li>
  );
}

function FactMeta({ fact, actions }: { fact: OwnFact; actions?: React.ReactNode }) {
  return (
    <span className="block">
      <span className="mt-1 flex flex-wrap items-center gap-1.5">
        <span className={`inline-flex min-h-6 items-center rounded-full px-2.5 text-[12.5px] font-semibold ${fact.kind === "declaration" ? "bg-bg text-muted ring-1 ring-line" : "bg-soft text-accent-strong"}`}>{KIND_LABEL[fact.kind] ?? fact.kind}</span>
        {fact.tagLabel && <span className="inline-flex min-h-6 items-center rounded-full bg-soft px-2.5 text-[12.5px] font-semibold text-accent-strong">{fact.status === "no" ? "Nie: " : ""}{fact.tagLabel}</span>}
      </span>
      {actions && <span className="mt-1 block">{actions}</span>}
    </span>
  );
}

function Facts() {
  const { expert, call } = usePanel();
  const act = useAction();
  const addAct = useAction();
  const [del, setDel] = useState<OwnFact | null>(null);
  const [text, setText] = useState("");
  const [section, setSection] = useState("experience");
  const [tag, setTag] = useState("");
  const id = useId();

  const approved = expert.facts.filter((f) => f.approved);
  const proposed = expert.facts.filter((f) => !f.approved);
  const category = PROFESSIONS.find((p) => p.key === expert.professionKey)?.category;
  const tags = category ? TAGS.filter((t) => t.area === category) : [];

  const row = (f: OwnFact) => (
    <FactRow
      key={f.id} fact={f} busy={act.busy}
      onToggle={(v) => void act.run(() => call("facts.update", { factId: f.id, approved: v }), v ? "Fakt zatwierdzony — jest widoczny na profilu." : "Cofnięto zatwierdzenie — fakt nie jest już widoczny.")}
      onSave={async (t) => (await act.run(() => call("facts.update", { factId: f.id, text: t }), "Zapisano treść faktu.")).ok}
      onDelete={() => setDel(f)}
    />
  );

  async function add(e: React.FormEvent) {
    e.preventDefault();
    if (text.trim().length < 4) return addAct.setFb({ kind: "err", text: "Wpisz treść faktu (co najmniej 4 znaki)." });
    const r = await addAct.run(() => call("facts.add", { fact: { text, section, tag: tag || null, status: section === "exclusion" ? "no" : "yes" } }), "Dodano fakt jako Twoją deklarację.");
    if (r.ok) {
      setText("");
      setTag("");
    }
  }
  async function confirmDelete() {
    if (!del) return;
    await act.run(() => call("facts.delete", { factId: del.id }), "Usunięto fakt.");
    setDel(null);
  }

  return (
    <Section id="profil-fakty" title="Fakty o Twojej pracy" intro="Na podstawie zatwierdzonych faktów dopasowujemy Cię do spraw opisywanych przez klientów. Nic nie trafia na profil bez Twojej zgody.">
      <FeedbackLine fb={act.fb} className="mb-4" />
      <h3 className="text-[15.5px] font-bold">Zatwierdzone <span className="font-semibold text-muted">({approved.length})</span></h3>
      {approved.length ? <ul className="mt-3 divide-y divide-line">{approved.map(row)}</ul> : <p className="mt-2 text-[15px] text-muted">Nie masz jeszcze zatwierdzonych faktów — profil będzie trudniej znaleźć po opisie sprawy.</p>}

      <h3 className="mt-7 border-t border-line pt-6 text-[15.5px] font-bold">Propozycje do zatwierdzenia <span className="font-semibold text-muted">({proposed.length})</span></h3>
      {proposed.length ? <ul className="mt-3 divide-y divide-line">{proposed.map(row)}</ul> : <p className="mt-2 text-[15px] text-muted">Brak propozycji czekających na Twoją decyzję.</p>}

      <form onSubmit={(e) => void add(e)} noValidate className="mt-7 rounded-[18px] bg-bg p-5">
        <h3 className="text-[16px] font-bold">Dodaj własny fakt</h3>
        <p className="hint mt-1">Zostanie oznaczony jako Twoja deklaracja. Pisz konkretnie i zgodnie z prawdą.</p>
        <div className="mt-3 grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label className="label" htmlFor={`${id}-text`}>Treść</label>
            <textarea id={`${id}-text`} className="field" rows={2} maxLength={240} value={text} onChange={(e) => setText(e.target.value)} placeholder="np. Od 2015 r. prowadzę spory między wspólnikami spółek z o.o." />
          </div>
          <div>
            <label className="label" htmlFor={`${id}-sec`}>Sekcja</label>
            <select id={`${id}-sec`} className="field" value={section} onChange={(e) => setSection(e.target.value)}>
              {SECTIONS.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
            </select>
          </div>
          <div>
            <label className="label" htmlFor={`${id}-tag`}>Cecha <span className="font-normal text-muted">(opcjonalnie)</span></label>
            <select id={`${id}-tag`} className="field" value={tag} onChange={(e) => setTag(e.target.value)} disabled={!tags.length} aria-describedby={`${id}-tag-h`}>
              <option value="">Bez cechy</option>
              {tags.map((t) => <option key={t.key} value={t.key}>{t.label}</option>)}
            </select>
            <p id={`${id}-tag-h`} className="hint mt-1.5">{tags.length ? "Cecha łączy fakt z kryterium, którego szukają klienci." : "Wybierz zawód w danych profilu, aby zobaczyć cechy dla swojej branży."}</p>
          </div>
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2">
          <button type="submit" className="btn btn-secondary" disabled={addAct.busy}>Dodaj fakt</button>
          <FeedbackLine fb={addAct.fb} />
        </div>
      </form>

      <ConfirmDialog open={!!del} title="Usunąć fakt?" confirmLabel="Usuń fakt" danger busy={act.busy} onConfirm={() => void confirmDelete()} onClose={() => setDel(null)}>
        {del && <p>„{del.text}” zniknie z profilu i nie będzie brany pod uwagę w wyszukiwaniu.</p>}
      </ConfirmDialog>
    </Section>
  );
}

export function ProfileTab() {
  return (
    <>
      <Photo />
      <ProfileForm />
      <Facts />
    </>
  );
}
