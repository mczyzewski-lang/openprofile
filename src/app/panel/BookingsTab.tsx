"use client";
import { Check as CheckIcon, Copy, ExternalLink } from "lucide-react";
import { useState } from "react";
import { Portrait } from "@/components/Portrait";
import { formatLong, formatPrice } from "@/lib/format";
import { ConfirmDialog, FeedbackLine, MODE_LABEL, type PanelBooking, Section, capitalize, useAction, usePanel } from "./shared";

export const SOURCE_LABEL: Record<string, string> = {
  catalog: "Katalog Open Profile", direct_link: "Twój link", mcp: "Asystent AI (MCP)", unknown: "Nieznane źródło",
};
const STATUS_LABEL: Record<string, string> = { confirmed: "Potwierdzona", cancelled: "Odwołana", completed: "Odbyła się", no_show: "Klient nie przyszedł" };
export const PROFILE_STATUS: Record<string, { label: string; note: string; cls: string }> = {
  draft: { label: "Szkic", note: "Profil nie jest jeszcze widoczny publicznie.", cls: "bg-warn-soft text-warn" },
  published: { label: "Opublikowany", note: "Profil jest widoczny publicznie.", cls: "bg-soft text-accent-strong" },
  withdrawn: { label: "Wycofany", note: "Profil nie jest widoczny w wyszukiwarce ani pod publicznym adresem.", cls: "bg-danger-soft text-danger" },
};

export function BookingsTab() {
  const { data, expert, call } = usePanel();
  const [copied, setCopied] = useState("");
  const [cancel, setCancel] = useState<PanelBooking | null>(null);
  const act = useAction();
  const cancelAct = useAction();

  const nowMs = Date.parse(data.now);
  const upcoming = data.bookings.filter((b) => b.status === "confirmed" && Date.parse(b.startsAt) > nowMs).sort((a, b) => a.startsAt.localeCompare(b.startsAt));
  const earlier = data.bookings.filter((b) => !upcoming.includes(b)).sort((a, b) => b.startsAt.localeCompare(a.startsAt));
  const st = PROFILE_STATUS[expert.status] ?? PROFILE_STATUS.draft;
  const shownUrl = expert.url.replace(/^https?:\/\//, "");
  const fullName = `${expert.firstName} ${expert.lastName}`.trim();

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(expert.url);
    } catch {
      // Starsze przeglądarki lub brak uprawnień — kopiowanie przez tymczasowe pole.
      const ta = document.createElement("textarea");
      ta.value = expert.url;
      ta.setAttribute("readonly", "");
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand("copy");
      ta.remove();
      if (!ok) {
        setCopied("Nie udało się skopiować — zaznacz adres i skopiuj ręcznie.");
        return;
      }
    }
    setCopied("Skopiowano");
    window.setTimeout(() => setCopied(""), 4000);
    void fetch("/api/events", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ name: "profile_link_copied", expert: expert.publicId }) }).catch(() => undefined);
  }

  const setStatus = (b: PanelBooking, status: string, okText: string) => act.run(() => call("booking.status", { bookingId: b.id, status }), okText);

  async function confirmCancel() {
    if (!cancel) return;
    const r = await cancelAct.run(() => call("booking.status", { bookingId: cancel.id, status: "cancelled" }), "Wizyta została odwołana.");
    if (r.ok) {
      setCancel(null);
      act.setFb({ kind: "ok", text: "Wizyta została odwołana." });
    }
  }

  const item = (b: PanelBooking, isUpcoming: boolean) => {
    const minutes = Math.round((Date.parse(b.endsAt) - Date.parse(b.startsAt)) / 60000);
    const pastConfirmed = !isUpcoming && b.status === "confirmed";
    return (
      <li key={b.id} data-testid="panel-booking" data-code={b.code} data-source={b.source} className="py-5 first:pt-0 last:pb-0">
        <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-3">
          <div className="min-w-0 flex-1 basis-[280px]">
            <p className="text-[16.5px] font-bold leading-snug">{capitalize(formatLong(b.startsAt, expert.timezone))}</p>
            <p className="mt-1 text-[15px] text-muted">{b.serviceName} · {minutes} min · {MODE_LABEL[b.mode] ?? b.mode}</p>
            <p className="mt-2.5 text-[15px]">
              <span className="font-semibold">{b.clientName}</span>{" "}
              <a href={`mailto:${b.clientEmail}`} className="link inline-block max-w-full font-medium [overflow-wrap:anywhere]">{b.clientEmail}</a>
            </p>
            {b.clientNote && <p className="mt-2 max-w-[60ch] rounded-[14px] bg-bg px-3.5 py-2.5 text-[14.5px] text-muted"><span className="font-semibold text-ink">Notatka klienta: </span>{b.clientNote}</p>}
          </div>
          <div className="flex flex-none flex-col items-start gap-1.5 sm:items-end">
            <p className="text-[15.5px] font-bold">{formatPrice(b.priceMinor, b.currency)}</p>
            <span className="chip !min-h-7 !text-[13px]">{SOURCE_LABEL[b.source] ?? SOURCE_LABEL.unknown}</span>
            <p className="text-[13.5px] text-faint">Nr rezerwacji: <span className="font-semibold text-muted">{b.code}</span></p>
          </div>
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          {!isUpcoming && !pastConfirmed && (
            <span className={`inline-flex min-h-7 items-center rounded-full px-3 text-[13px] font-semibold ${b.status === "cancelled" || b.status === "no_show" ? "bg-bg text-muted ring-1 ring-line" : "bg-soft text-accent-strong"}`}>
              {STATUS_LABEL[b.status] ?? b.status}
            </span>
          )}
          {isUpcoming && <button type="button" className="btn btn-secondary !min-h-11 !px-4 text-[14.5px]" onClick={() => { cancelAct.setFb(null); setCancel(b); }}>Odwołaj</button>}
          {pastConfirmed && (
            <>
              <span className="mr-1 text-[14px] text-muted">Jak przebiegła?</span>
              <button type="button" disabled={act.busy} className="btn btn-secondary !px-4 text-[14.5px]" onClick={() => void setStatus(b, "completed", "Zapisano: wizyta się odbyła.")}>Odbyła się</button>
              <button type="button" disabled={act.busy} className="btn btn-secondary !px-4 text-[14.5px]" onClick={() => void setStatus(b, "no_show", "Zapisano: klient nie przyszedł.")}>Klient nie przyszedł</button>
            </>
          )}
        </div>
      </li>
    );
  };

  return (
    <>
      <section aria-label="Stan profilu" className="card p-5 sm:p-7">
        <div className="flex flex-wrap items-center gap-x-5 gap-y-4">
          <Portrait name={fullName || "Profil"} portrait={expert.portrait} photoUrl={expert.photoUrl} size={64} />
          <div className="min-w-0 flex-1 basis-[240px]">
            <div className="flex flex-wrap items-center gap-2.5">
              <p className="text-[18px] font-bold">{fullName || "Twój profil"}</p>
              <span data-testid="panel-status" className={`inline-flex min-h-7 items-center rounded-full px-3 text-[13px] font-bold ${st.cls}`}>{st.label}</span>
            </div>
            <p className="mt-1 text-[14.5px] text-muted">{st.note}</p>
            {expert.status === "published" ? (
              <a href={expert.url} target="_blank" rel="noreferrer" className="link mt-1.5 inline-flex min-h-8 max-w-full items-center gap-1.5 text-[15px]">
                <span className="truncate">{shownUrl}</span><ExternalLink size={15} aria-hidden className="flex-none" /><span className="sr-only">(otwiera się w nowej karcie)</span>
              </a>
            ) : (
              <p className="mt-1.5 truncate text-[15px] font-semibold text-muted">{shownUrl}</p>
            )}
          </div>
          <div className="flex flex-col items-start gap-1 sm:items-end">
            <button type="button" data-testid="panel-copy-link" className="btn btn-secondary" onClick={() => void copyLink()}>
              {copied === "Skopiowano" ? <CheckIcon size={17} aria-hidden /> : <Copy size={17} aria-hidden />} Kopiuj link
            </button>
            <p aria-live="polite" className="min-h-5 text-[13.5px] font-semibold text-accent">{copied}</p>
          </div>
        </div>
      </section>

      <FeedbackLine fb={act.fb} />

      <Section id="wizyty-nadchodzace" title="Nadchodzące" intro={upcoming.length ? `Godziny w Twojej strefie czasowej (${expert.timezone}).` : undefined}>
        {upcoming.length ? (
          <ul data-testid="panel-upcoming" className="divide-y divide-line">{upcoming.map((b) => item(b, true))}</ul>
        ) : (
          <div data-testid="panel-upcoming">
            <p className="text-[15.5px] text-muted">
              Nie masz zaplanowanych wizyt.{" "}
              {expert.status === "published" ? "Gdy klient zarezerwuje termin, zobaczysz go tutaj i dostaniesz wiadomość e-mail." : "Rezerwacje będą możliwe po opublikowaniu profilu i dodaniu godzin dostępności."}
            </p>
          </div>
        )}
      </Section>

      <Section id="wizyty-wczesniejsze" title="Wcześniejsze">
        {earlier.length ? <ul className="divide-y divide-line">{earlier.map((b) => item(b, false))}</ul> : <p className="text-[15.5px] text-muted">Nie ma jeszcze wcześniejszych wizyt.</p>}
      </Section>

      <ConfirmDialog
        open={!!cancel} title="Odwołać wizytę?" confirmLabel="Odwołaj wizytę" danger busy={cancelAct.busy}
        error={cancelAct.fb?.kind === "err" ? cancelAct.fb.text : null} onConfirm={() => void confirmCancel()} onClose={() => setCancel(null)}
      >
        {cancel && (
          <p>
            {capitalize(formatLong(cancel.startsAt, expert.timezone))} — {cancel.clientName}, {cancel.serviceName}. Klient dostanie wiadomość o odwołaniu, a termin wróci do puli wolnych.
          </p>
        )}
      </ConfirmDialog>
    </>
  );
}
