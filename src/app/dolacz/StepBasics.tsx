"use client";

import { useEffect, useRef, useState } from "react";
import { Portrait } from "@/components/Portrait";
import { CATEGORIES, CITIES, LANGUAGES, PROFESSIONS, PROFESSION_BY_KEY } from "@/domain/search/lexicon";
import { ApiError, errorText, ownerAction, slugifyClient } from "./api";
import { ErrorBox, FieldError, StepNav } from "./ui";
import type { StepProps } from "./Wizard";

type SlugState = { state: "idle" | "checking" | "free" | "taken" | "invalid"; suggestion?: string };
const GROUPS = CATEGORIES.map((c) => ({ ...c, professions: PROFESSIONS.filter((p) => p.category === c.key) })).filter((g) => g.professions.length);

export function StepBasics({ expert, baseUrl, saveStep, refresh }: StepProps) {
  const [firstName, setFirstName] = useState(expert.firstName);
  const [lastName, setLastName] = useState(expert.lastName);
  const [professionKey, setProfessionKey] = useState(expert.professionKey ?? "");
  const [title, setTitle] = useState(expert.title);
  const [city, setCity] = useState(expert.city);
  const [languages, setLanguages] = useState<string[]>(expert.languages?.length ? expert.languages : ["pl"]);
  const [online, setOnline] = useState(expert.offersOnline);
  const [inPerson, setInPerson] = useState(expert.offersInPerson);
  const [slug, setSlug] = useState(expert.slug);
  const [slugState, setSlugState] = useState<SlugState>({ state: "idle" });
  const [photoUrl, setPhotoUrl] = useState(expert.photoUrl);
  const [photoBusy, setPhotoBusy] = useState(false);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [errs, setErrs] = useState<Record<string, string>>({});
  const [error, setError] = useState<unknown>(null);
  const [busy, setBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const autoTitle = useRef<string | null>(expert.title ? null : "");

  // Sprawdzanie adresu z opóźnieniem ~400 ms; odpowiedzi na nieaktualne zapytania są pomijane.
  useEffect(() => {
    if (slug === expert.slug) { setSlugState({ state: "free" }); return; }
    if (slug.replace(/-+$/, "").length < 3) { setSlugState({ state: "invalid" }); return; }
    setSlugState({ state: "checking" });
    let live = true;
    const t = setTimeout(async () => {
      try {
        const r = await ownerAction<{ slug: string; free: boolean; suggestion: string }>("slug.check", expert.id, { slug });
        if (live) setSlugState(r.free ? { state: "free" } : { state: "taken", suggestion: r.suggestion });
      } catch {
        if (live) setSlugState({ state: "idle" });
      }
    }, 400);
    return () => { live = false; clearTimeout(t); };
  }, [slug, expert.slug, expert.id]);

  function pickProfession(key: string) {
    setProfessionKey(key);
    const name = PROFESSION_BY_KEY.get(key)?.name ?? "";
    // Tytuł podpowiadamy tylko wtedy, gdy pole jest puste albo zawiera naszą wcześniejszą podpowiedź.
    if (name && (title.trim() === "" || title === autoTitle.current)) { setTitle(name); autoTitle.current = name; }
  }

  async function onPhoto(file: File | undefined) {
    if (!file) return;
    setPhotoError(null);
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) { setPhotoError("Dozwolone formaty: JPG, PNG lub WebP."); return; }
    if (file.size > 2 * 1024 * 1024) { setPhotoError("Zdjęcie może mieć maksymalnie 2 MB."); return; }
    setPhotoBusy(true);
    try {
      const fd = new FormData();
      fd.set("expertId", expert.id);
      fd.set("photo", file);
      const res = await fetch("/api/owner/photo", { method: "POST", body: fd, credentials: "same-origin" });
      const data = (await res.json().catch(() => null)) as { photoUrl?: string; error?: { message?: string } } | null;
      if (!res.ok || !data?.photoUrl) throw new ApiError(data?.error?.message ?? "Nie udało się wgrać zdjęcia.", "photo");
      setPhotoUrl(data.photoUrl);
      void refresh();
    } catch (e) {
      setPhotoError(errorText(e));
    } finally {
      setPhotoBusy(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  async function removePhoto() {
    setPhotoBusy(true);
    setPhotoError(null);
    try {
      const res = await fetch(`/api/owner/photo?expertId=${encodeURIComponent(expert.id)}`, { method: "DELETE", credentials: "same-origin" });
      if (!res.ok) throw new Error();
      setPhotoUrl(null);
      void refresh();
    } catch {
      setPhotoError("Nie udało się usunąć zdjęcia.");
    } finally {
      setPhotoBusy(false);
    }
  }

  async function next() {
    const v: Record<string, string> = {};
    const cleanSlug = slug.replace(/-+$/, "");
    if (!firstName.trim()) v.firstName = "Podaj imię.";
    if (!lastName.trim()) v.lastName = "Podaj nazwisko.";
    if (!professionKey) v.profession = "Wybierz zawód.";
    if (!title.trim()) v.title = "Podaj tytuł zawodowy.";
    if (!online && !inPerson) v.mode = "Wybierz co najmniej jedną formę pracy.";
    if (inPerson && !city.trim()) v.city = "Podaj miasto, w którym przyjmujesz na miejscu.";
    if (!languages.length) v.languages = "Wybierz co najmniej jeden język.";
    if (cleanSlug.length < 3) v.slug = "Adres musi mieć co najmniej 3 znaki: litery, cyfry i myślniki.";
    else if (slugState.state === "taken") v.slug = "Ten adres jest zajęty. Wybierz inny lub użyj propozycji.";
    setErrs(v);
    setError(null);
    const firstKey = Object.keys(v)[0];
    if (firstKey) {
      document.getElementById(`b-${firstKey}`)?.focus();
      return;
    }
    setBusy(true);
    try {
      await saveStep({
        firstName: firstName.trim(), lastName: lastName.trim(), professionKey, title: title.trim(), city: city.trim(), languages,
        offersOnline: online, offersInPerson: inPerson, ...(cleanSlug !== expert.slug ? { slug: cleanSlug } : {}),
      }, 2);
    } catch (e) {
      setError(e);
      if (e instanceof ApiError && e.code === "conflict") setSlugState({ state: "taken" });
      setBusy(false);
    }
  }

  const fullName = `${firstName} ${lastName}`.trim() || "Twój profil";
  const host = baseUrl.replace(/^https?:\/\//, "");

  return (
    <>
      <p className="mt-3 text-[17px] text-muted">Te informacje klient zobaczy na samej górze profilu.</p>
      <div className="mt-8 space-y-7">
        <div className="grid gap-5 sm:grid-cols-2">
          <div>
            <label className="label" htmlFor="b-firstName">Imię</label>
            <input id="b-firstName" data-testid="wizard-first-name" className="field" autoComplete="given-name" maxLength={60} value={firstName} onChange={(e) => setFirstName(e.target.value)} aria-invalid={!!errs.firstName} />
            <FieldError>{errs.firstName}</FieldError>
          </div>
          <div>
            <label className="label" htmlFor="b-lastName">Nazwisko</label>
            <input id="b-lastName" data-testid="wizard-last-name" className="field" autoComplete="family-name" maxLength={80} value={lastName} onChange={(e) => setLastName(e.target.value)} aria-invalid={!!errs.lastName} />
            <FieldError>{errs.lastName}</FieldError>
          </div>
        </div>

        <div className="grid gap-5 sm:grid-cols-2">
          <div>
            <label className="label" htmlFor="b-profession">Zawód</label>
            <select id="b-profession" data-testid="wizard-profession" className="field" value={professionKey} onChange={(e) => pickProfession(e.target.value)} aria-invalid={!!errs.profession}>
              <option value="">Wybierz z listy…</option>
              {GROUPS.map((g) => (
                <optgroup key={g.key} label={g.name}>
                  {g.professions.map((p) => <option key={p.key} value={p.key}>{p.name}</option>)}
                </optgroup>
              ))}
            </select>
            <FieldError>{errs.profession}</FieldError>
          </div>
          <div>
            <label className="label" htmlFor="b-title">Tytuł zawodowy</label>
            <input id="b-title" data-testid="wizard-title" className="field" maxLength={80} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="np. radczyni prawna" aria-invalid={!!errs.title} aria-describedby="b-title-hint" />
            <FieldError>{errs.title}</FieldError>
            <p id="b-title-hint" className="hint mt-1.5">Tak, jak się przedstawiasz — w swojej formie, np. „radczyni prawna”.</p>
          </div>
        </div>

        <fieldset>
          <legend className="label">Forma pracy</legend>
          <div className="flex flex-wrap gap-2.5">
            {[{ id: "online", label: "Online", on: online, set: setOnline }, { id: "inperson", label: "Na miejscu", on: inPerson, set: setInPerson }].map((o, i) => (
              <label key={o.id} className={`flex min-h-12 cursor-pointer items-center gap-2.5 rounded-[14px] border px-4 text-[15px] font-semibold ${o.on ? "border-accent bg-soft text-accent-strong" : "border-line-strong bg-surface"}`}>
                <input id={i === 0 ? "b-mode" : undefined} type="checkbox" className="h-[18px] w-[18px] accent-accent" checked={o.on} onChange={(e) => o.set(e.target.checked)} />
                {o.label}
              </label>
            ))}
          </div>
          <FieldError>{errs.mode}</FieldError>
        </fieldset>

        <div className="grid gap-5 sm:grid-cols-2">
          <div>
            <label className="label" htmlFor="b-city">Miasto {!inPerson && <span className="font-normal text-muted">(opcjonalnie)</span>}</label>
            <input id="b-city" data-testid="wizard-city" className="field" list="b-cities" autoComplete="address-level2" maxLength={60} value={city} onChange={(e) => setCity(e.target.value)} aria-invalid={!!errs.city} />
            <datalist id="b-cities">{CITIES.map((c) => <option key={c.norm} value={c.name} />)}</datalist>
            <FieldError>{errs.city}</FieldError>
          </div>
          <fieldset>
            <legend className="label">Języki, w których pracujesz</legend>
            <div className="flex flex-wrap gap-x-5 gap-y-1">
              {LANGUAGES.map((l, i) => (
                <label key={l.code} className="flex min-h-11 cursor-pointer items-center gap-2 text-[15px]">
                  <input
                    id={i === 0 ? "b-languages" : undefined} type="checkbox" className="h-[18px] w-[18px] accent-accent" checked={languages.includes(l.code)}
                    onChange={(e) => setLanguages((cur) => (e.target.checked ? [...cur, l.code] : cur.filter((c) => c !== l.code)))}
                  />
                  {l.name}
                </label>
              ))}
            </div>
            <FieldError>{errs.languages}</FieldError>
          </fieldset>
        </div>

        <div className="border-t border-line pt-7">
          <p className="label" id="b-photo-label">Zdjęcie <span className="font-normal text-muted">(opcjonalnie)</span></p>
          <div className="flex items-center gap-5">
            <Portrait name={fullName} portrait={expert.portrait} photoUrl={photoUrl} size={84} />
            <div className="min-w-0">
              <div className="flex flex-wrap gap-2.5">
                <label className={`btn btn-secondary cursor-pointer focus-within:outline focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-accent ${photoBusy ? "opacity-60" : ""}`}>
                  <input ref={fileRef} type="file" className="sr-only" accept="image/jpeg,image/png,image/webp" aria-labelledby="b-photo-label" disabled={photoBusy} onChange={(e) => void onPhoto(e.target.files?.[0])} />
                  {photoBusy ? "Wgrywanie…" : photoUrl ? "Zmień zdjęcie" : "Dodaj zdjęcie"}
                </label>
                {photoUrl && <button type="button" className="btn btn-quiet" onClick={() => void removePhoto()} disabled={photoBusy}>Usuń</button>}
              </div>
              <p className="hint mt-2">JPG, PNG lub WebP, do 2 MB. Bez zdjęcia pokażemy monogram z inicjałami.</p>
              {photoError && <p role="alert" className="mt-1.5 text-[13.5px] font-medium text-danger">{photoError}</p>}
            </div>
          </div>
        </div>

        <div className="border-t border-line pt-7">
          <label className="label" htmlFor="b-slug">Adres profilu</label>
          <div className={`flex min-h-12 items-stretch overflow-hidden rounded-[14px] border bg-surface focus-within:outline focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-accent ${errs.slug || slugState.state === "taken" ? "border-danger" : "border-line-strong"}`}>
            <span className="hidden items-center border-r border-line bg-bg px-3.5 text-[15px] text-muted sm:flex">{host}/</span>
            <input
              id="b-slug" data-testid="wizard-slug" className="min-w-0 flex-1 bg-transparent px-3.5 text-[16px] font-semibold outline-none" autoComplete="off" autoCapitalize="none" spellCheck={false} maxLength={60}
              value={slug} onChange={(e) => setSlug(slugifyClient(e.target.value))} aria-describedby="b-slug-status b-slug-preview" aria-invalid={!!errs.slug || slugState.state === "taken"}
            />
          </div>
          <p id="b-slug-preview" className="mt-2 break-all text-[14.5px] text-muted">Pełny adres: <span className="font-semibold text-ink">{baseUrl}/{slug.replace(/-+$/, "") || "…"}</span></p>
          <div id="b-slug-status" aria-live="polite" className="mt-1 min-h-6 text-[14px]">
            {slugState.state === "checking" && <span className="text-muted">Sprawdzam dostępność…</span>}
            {slugState.state === "free" && <span className="font-semibold text-accent">Ten adres jest wolny.</span>}
            {slugState.state === "invalid" && <span className="text-muted">Co najmniej 3 znaki: litery, cyfry i myślniki.</span>}
            {slugState.state === "taken" && (
              <span className="text-danger">
                Ten adres jest zajęty lub zastrzeżony.
                {slugState.suggestion && <> Wolny: <button type="button" className="link min-h-11 underline" onClick={() => setSlug(slugState.suggestion!)}>{slugState.suggestion}</button></>}
              </span>
            )}
          </div>
          {errs.slug && slugState.state !== "taken" && <FieldError>{errs.slug}</FieldError>}
        </div>

        <ErrorBox error={error} />
      </div>
      <StepNav next={() => void next()} busy={busy} />
    </>
  );
}
