"use client";
import { ArrowLeft, CalendarPlus, Check, MapPin, Video } from "lucide-react";
import { DateTime } from "luxon";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { searchStore } from "@/client/search-store";
import { Portrait } from "@/components/Portrait";
import { SlotPicker, type SlotDto } from "@/components/SlotPicker";
import type { PublicService } from "@/domain/profiles/public";
import { formatPrice } from "@/lib/format";

type Expert = { id: string; slug: string; name: string; title: string; city: string; portrait: Record<string, unknown>; photoUrl: string | null; cancellationPolicy: string; offersOnline: boolean; offersInPerson: boolean; address: string };
type Mode = "online" | "in_person";
type Done = { code: string; startsAt: string; endsAt: string; mode: Mode; serviceName: string; priceMinor: number | null; currency: string; manageToken: string | null };
type Source = "catalog" | "direct_link" | "mcp" | "unknown";

const newKey = () => (typeof crypto !== "undefined" && crypto.randomUUID ? crypto.randomUUID() : `k${Date.now()}${Math.random().toString(36).slice(2)}`);
const modesOf = (s: PublicService, e: Expert): Mode[] => (s.mode === "both" ? (["online", "in_person"] as Mode[]) : [s.mode]).filter((m) => (m === "online" ? e.offersOnline : e.offersInPerson));

export function BookingFlow({ expert, services }: { expert: Expert; services: PublicService[] }) {
  const sp = useSearchParams();
  const zone = useMemo(() => Intl.DateTimeFormat().resolvedOptions().timeZone || "Europe/Warsaw", []);
  const wanted = sp.get("usluga");
  const [serviceId, setServiceId] = useState(() => (services.find((s) => s.id === wanted) ?? services.find((s) => s.isConsultation) ?? services[0])?.id ?? "");
  const service = services.find((s) => s.id === serviceId);
  const modes = service ? modesOf(service, expert) : [];
  const [mode, setMode] = useState<Mode | null>(null);
  const activeMode: Mode | null = modes.length === 1 ? modes[0] : mode;
  const [slotId, setSlotId] = useState<string | null>(() => (/^t\d{9,11}$/.test(sp.get("termin") ?? "") ? sp.get("termin") : null));
  const [slot, setSlot] = useState<SlotDto | null>(null);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [note, setNote] = useState("");
  const [accept, setAccept] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<{ message: string; field?: string; alternatives?: { start: string }[] } | null>(null);
  const [done, setDone] = useState<Done | null>(null);
  const [reload, setReload] = useState(0);
  const key = useRef(newKey());
  const source = useRef<Source>("direct_link");
  const errRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const src = sp.get("src");
    const fromSearch = searchStore.get().output?.results.some((r) => r.slug === expert.slug);
    source.current = src === "mcp" ? "mcp" : src === "catalog" || fromSearch ? "catalog" : "direct_link";
  }, [sp, expert.slug]);

  // Termin wybrany w wynikach może dotyczyć tylko jednej formy spotkania.
  useEffect(() => {
    if (slot && modes.length > 1 && !mode && slot.modes.length === 1) setMode(slot.modes[0]);
  }, [slot, modes.length, mode]);

  function pick(s: SlotDto | null) {
    setSlot(s);
    setSlotId(s?.id ?? null);
    if (s) {
      setError(null);
      void fetch("/api/events", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ name: "slot_selected", expert: expert.id, source: source.current }), keepalive: true }).catch(() => {});
    }
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    // Błąd pola pokazujemy przy samym polu i tam przenosimy fokus; komunikat przy przycisku zostaje dla czytników i błędów ogólnych.
    const fail = (message: string, field?: string) => {
      setError({ message, field });
      requestAnimationFrame(() => {
        const el = field ? document.getElementById(`b-${field}`) : null;
        if (el) { el.scrollIntoView({ block: "center", behavior: "smooth" }); el.focus({ preventScroll: true }); }
        else errRef.current?.focus();
      });
    };
    if (!service) return fail("Wybierz usługę.");
    if (!activeMode) return fail("Wybierz formę spotkania.", "mode");
    if (!slot) return fail("Wybierz dzień i godzinę.", "slot");
    if (name.trim().length < 2) return fail("Podaj imię.", "name");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim())) return fail("Podaj poprawny adres e-mail.", "email");
    if (!accept) return fail("Zaznacz zgodę na warunki rezerwacji.", "accept");
    setBusy(true);
    setError(null);
    try {
      // Dane klienta wyłącznie w treści żądania POST — nigdy w adresie.
      const r = await fetch("/api/bookings", { method: "POST", headers: { "content-type": "application/json" }, referrerPolicy: "no-referrer",
        body: JSON.stringify({ expert: expert.id, service: service.id, slot: slot.id, mode: activeMode, name: name.trim(), email: email.trim(), note: note.trim() || undefined, timezone: zone, source: source.current, idempotencyKey: key.current, accept: true }) });
      const data = await r.json().catch(() => ({}));
      if (r.ok) { setDone(data as Done); window.scrollTo({ top: 0 }); return; }
      const er = data?.error ?? {};
      if (er.code === "slot_taken") { key.current = newKey(); setSlot(null); setSlotId(null); setReload((n) => n + 1); }
      fail(er.message ?? "Nie udało się zapisać rezerwacji. Spróbuj ponownie.", er.field);
      if (er.alternatives?.length) setError({ message: er.message, alternatives: er.alternatives });
    } catch {
      fail(typeof navigator !== "undefined" && !navigator.onLine ? "Brak połączenia z internetem. Twoje dane zostały w formularzu — spróbuj ponownie." : "Nie udało się połączyć z serwerem. Spróbuj ponownie.");
    } finally {
      setBusy(false);
    }
  }

  const fmt = (iso: string) => DateTime.fromISO(iso, { zone }).setLocale("pl").toFormat("cccc, d MMMM yyyy, HH:mm");

  if (!services.length) {
    return (
      <div className="mx-auto max-w-xl py-12 text-center">
        <h1 className="text-[26px] font-bold">Ten profil nie przyjmuje teraz rezerwacji online</h1>
        <p className="mt-3 text-muted">Specjalista nie udostępnił jeszcze usługi z kalendarzem.</p>
        <Link href={`/${expert.slug}`} className="btn btn-secondary mt-6">Wróć do profilu</Link>
      </div>
    );
  }

  if (done) {
    return (
      <div className="mx-auto max-w-[640px]" data-testid="booking-done">
        <div className="card p-6 md:p-8">
          <span className="inline-flex h-12 w-12 items-center justify-center rounded-full bg-soft text-accent"><Check size={26} aria-hidden="true" /></span>
          <h1 className="mt-4 text-[28px] font-bold leading-tight" tabIndex={-1}>Termin zarezerwowany</h1>
          <p className="mt-2 text-muted">Potwierdzenie i link do zmiany terminu wysłaliśmy na podany adres e-mail.</p>
          <dl className="mt-6 divide-y divide-line border-y border-line text-[15.5px]">
            <Row k="Specjalista" v={`${expert.name}, ${expert.title}`} />
            <Row k="Usługa" v={done.serviceName} />
            <Row k="Termin" v={`${fmt(done.startsAt)} (${zone})`} testid="done-when" />
            <Row k="Forma" v={done.mode === "online" ? "Online — link do rozmowy prześle specjalista" : `Na miejscu — ${expert.address || expert.city}`} />
            <Row k="Cena" v={formatPrice(done.priceMinor, done.currency)} />
            <Row k="Numer rezerwacji" v={done.code} testid="done-code" />
          </dl>
          <p className="mt-4 text-[14px] text-muted">Płatność odbywa się bezpośrednio u specjalisty. {expert.cancellationPolicy}</p>
          <div className="mt-6 flex flex-wrap gap-3">
            {done.manageToken && <a className="btn btn-primary" href={`/api/manage/${done.manageToken}/ics`}><CalendarPlus size={17} aria-hidden="true" /> Dodaj do kalendarza</a>}
            {done.manageToken && <Link className="btn btn-secondary" href={`/rezerwacja/${done.manageToken}`} data-testid="manage-link">Zmień lub odwołaj</Link>}
            <Link className="btn btn-quiet" href={`/${expert.slug}`}>Wróć do profilu</Link>
          </div>
        </div>
        <p className="mt-4 rounded-lg bg-soft p-4 text-[14px] text-accent-strong">Wersja demonstracyjna: wiadomości nie są wysyłane naprawdę. Ich treść zobaczysz w <Link href="/demo/skrzynka" className="font-semibold underline">lokalnej skrzynce demo</Link>.</p>
      </div>
    );
  }

  const invalid = (f: string) => (error?.field === f ? { "aria-invalid": true as const, "aria-describedby": `b-${f}-err` } : {});
  const fieldError = (f: string) => (error?.field === f ? <p id={`b-${f}-err`} className="mt-1.5 text-[14px] font-semibold text-danger">{error.message}</p> : null);
  return (
    <div>
      <Link href={`/${expert.slug}`} className="inline-flex min-h-11 items-center gap-1.5 text-[15px] font-semibold text-accent hover:underline"><ArrowLeft size={17} aria-hidden="true" /> Profil: {expert.name}</Link>
      <h1 className="mt-2 text-[28px] font-bold leading-tight md:text-[34px]">Zarezerwuj termin</h1>
      <form onSubmit={submit} noValidate className="mt-6 grid gap-8 lg:grid-cols-[1fr_360px]">
        <div className="min-w-0 space-y-8">
          <fieldset>
            <legend className="text-[18px] font-bold">1. Usługa</legend>
            <div className="mt-3 space-y-2">
              {services.map((s) => {
                const on = s.id === serviceId;
                return (
                  <label key={s.id} className={`flex cursor-pointer gap-3 rounded-lg border p-4 ${on ? "border-accent bg-soft/50" : "border-line-strong bg-surface hover:border-ink"}`}>
                    <input type="radio" name="service" className="mt-1 h-5 w-5 accent-[#12634F]" checked={on} onChange={() => { setServiceId(s.id); setMode(null); pick(null); }} />
                    <span className="min-w-0 flex-1">
                      <span className="flex flex-wrap items-baseline justify-between gap-x-3"><span className="font-bold">{s.name}</span><span className="font-bold">{formatPrice(s.priceMinor, s.currency)}</span></span>
                      <span className="block text-[14px] text-muted">{s.durationMin} min · {s.mode === "both" ? "online lub na miejscu" : s.mode === "online" ? "online" : "na miejscu"}</span>
                      {on && s.description && <span className="mt-1 block text-[14.5px]">{s.description}</span>}
                      {on && s.priceNote && <span className="mt-1 block text-[13.5px] text-muted">{s.priceNote}</span>}
                    </span>
                  </label>
                );
              })}
            </div>
          </fieldset>

          {modes.length > 1 && (
            <fieldset>
              <legend className="text-[18px] font-bold">2. Forma spotkania</legend>
              <div className="mt-3 grid gap-2 sm:grid-cols-2" {...invalid("mode")}>
                {modes.map((m) => (
                  <label key={m} className={`flex min-h-[56px] cursor-pointer items-center gap-3 rounded-lg border px-4 ${activeMode === m ? "border-accent bg-soft/50" : "border-line-strong bg-surface hover:border-ink"}`}>
                    <input type="radio" name="mode" className="h-5 w-5 accent-[#12634F]" checked={activeMode === m} onChange={() => { setMode(m); if (slot && !slot.modes.includes(m)) pick(null); }} data-testid={`mode-${m}`} />
                    {m === "online" ? <Video size={18} aria-hidden="true" /> : <MapPin size={18} aria-hidden="true" />}
                    <span className="font-semibold">{m === "online" ? "Online" : `Na miejscu — ${expert.city}`}</span>
                  </label>
                ))}
              </div>
            </fieldset>
          )}

          <section aria-labelledby="termin-h">
            <h2 id="termin-h" className="text-[18px] font-bold">{modes.length > 1 ? "3" : "2"}. Dzień i godzina</h2>
            <div className="mt-3">{service && <SlotPicker expert={expert.id} service={service.id} mode={activeMode} value={slotId} onChange={pick} reloadKey={reload} />}</div>
          </section>

          <fieldset>
            <legend className="text-[18px] font-bold">{modes.length > 1 ? "4" : "3"}. Twoje dane</legend>
            <div className="mt-3 grid gap-4 sm:grid-cols-2">
              <div><label className="label" htmlFor="b-name">Imię</label><input id="b-name" className="field" autoComplete="given-name" maxLength={120} value={name} onChange={(e) => setName(e.target.value)} {...invalid("name")} />{fieldError("name")}</div>
              <div><label className="label" htmlFor="b-email">E-mail</label><input id="b-email" type="email" inputMode="email" className="field" autoComplete="email" maxLength={254} value={email} onChange={(e) => setEmail(e.target.value)} {...invalid("email")} />{fieldError("email")}</div>
              <div className="sm:col-span-2"><label className="label" htmlFor="b-note">Krótka informacja dla specjalisty <span className="font-normal text-muted">(opcjonalnie)</span></label>
                <textarea id="b-note" className="field min-h-[88px]" maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} aria-describedby="b-note-h" />
                <p id="b-note-h" className="hint mt-1.5">Zobaczy ją tylko ten specjalista. Nie wpisuj numerów dokumentów ani danych innych osób.</p></div>
            </div>
          </fieldset>
        </div>

        <aside className="lg:sticky lg:top-6 lg:self-start">
          <div className="card p-5">
            <div className="flex items-center gap-3"><Portrait name={expert.name} portrait={expert.portrait} photoUrl={expert.photoUrl} size={52} />
              <div className="min-w-0"><p className="font-bold leading-tight">{expert.name}</p><p className="text-[14px] text-muted">{expert.title}</p></div></div>
            <h2 className="mt-5 text-[13px] font-bold uppercase tracking-wider text-muted">Podsumowanie</h2>
            <dl className="mt-2 divide-y divide-line text-[15px]">
              <Row k="Usługa" v={service ? `${service.name} · ${service.durationMin} min` : "—"} />
              <Row k="Termin" v={slot ? fmt(slot.start) : "Wybierz termin"} testid="summary-when" />
              <Row k="Forma" v={activeMode ? (activeMode === "online" ? "Online" : `Na miejscu — ${expert.city}`) : "Wybierz formę"} />
              <Row k="Cena" v={service ? formatPrice(service.priceMinor, service.currency) : "—"} />
            </dl>
            <label className="mt-4 flex cursor-pointer gap-3 text-[14px]">
              <input type="checkbox" className="mt-0.5 h-5 w-5 shrink-0 accent-[#12634F]" checked={accept} onChange={(e) => setAccept(e.target.checked)} id="b-accept" data-testid="accept" {...invalid("accept")} />
              <span>Akceptuję <Link href="/warunki" target="_blank" className="link">warunki korzystania</Link> i zasady odwołania wizyty. Moje dane otrzyma wybrany specjalista — <Link href="/prywatnosc" target="_blank" className="link">prywatność</Link>.</span>
            </label>
            <div ref={errRef} tabIndex={-1} role="alert" className={`mt-4 rounded-md bg-danger-soft p-3 text-[14.5px] font-semibold text-danger ${error ? "" : "hidden"}`} data-testid="booking-error">
              {error?.message}
              {error?.alternatives?.length ? <span className="mt-1 block font-normal text-ink">Najbliższe wolne terminy: {error.alternatives.map((a) => DateTime.fromISO(a.start, { zone }).setLocale("pl").toFormat("ccc d MMM, HH:mm")).join(" · ")}. Wybierz jeden z listy powyżej.</span> : null}
            </div>
            <button type="submit" className="btn btn-primary btn-lg mt-4 w-full" disabled={busy} data-testid="confirm">{busy ? "Zapisuję…" : "Potwierdzam rezerwację"}</button>
            <p className="mt-3 text-[13px] text-faint">Nic teraz nie płacisz. {expert.cancellationPolicy}</p>
          </div>
        </aside>
      </form>
    </div>
  );
}

function Row({ k, v, testid }: { k: string; v: string; testid?: string }) {
  return <div className="flex justify-between gap-4 py-2.5"><dt className="shrink-0 text-muted">{k}</dt><dd className="text-right font-semibold" data-testid={testid}>{v}</dd></div>;
}
