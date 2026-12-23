"use client";
import { CalendarPlus } from "lucide-react";
import { DateTime } from "luxon";
import Link from "next/link";
import { useMemo, useState } from "react";
import { SlotPicker, type SlotDto } from "@/components/SlotPicker";

type Booking = { code: string; status: "confirmed" | "cancelled" | "completed" | "no_show"; startsAt: string; mode: "online" | "in_person"; serviceName: string; price: string };
type Expert = { id: string; slug: string; name: string; title: string; city: string; policy: string; serviceId: string };
const STATUS = { confirmed: ["Potwierdzona", "bg-soft text-accent-strong"], cancelled: ["Odwołana", "bg-danger-soft text-danger"], completed: ["Odbyta", "bg-soft text-accent-strong"], no_show: ["Nieobecność", "bg-warn-soft text-warn"] } as const;

export function ManageBooking({ token, expired, booking, expert }: { token: string; expired: boolean; booking: Booking; expert: Expert }) {
  const zone = useMemo(() => Intl.DateTimeFormat().resolvedOptions().timeZone || "Europe/Warsaw", []);
  const [b, setB] = useState(booking);
  const [view, setView] = useState<"main" | "reschedule" | "cancel">("main");
  const [slot, setSlot] = useState<SlotDto | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [reload, setReload] = useState(0);
  const editable = b.status === "confirmed" && !expired;

  async function act(body: Record<string, unknown>, okText: string) {
    setBusy(true);
    setMsg(null);
    try {
      const r = await fetch(`/api/manage/${token}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body), referrerPolicy: "no-referrer" });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) { setMsg({ ok: false, text: d?.error?.message ?? "Nie udało się zapisać zmiany." }); if (d?.error?.code === "slot_taken") { setSlot(null); setReload((n) => n + 1); } return; }
      setB((x) => ({ ...x, status: d.status, startsAt: d.startsAt }));
      setView("main");
      setSlot(null);
      setMsg({ ok: true, text: okText });
    } catch {
      setMsg({ ok: false, text: "Brak połączenia. Spróbuj ponownie." });
    } finally {
      setBusy(false);
    }
  }

  const st = STATUS[b.status];
  return (
    <div className="card p-6 md:p-8" data-testid="manage">
      <p className={`inline-flex min-h-8 items-center rounded-full px-3 text-[13.5px] font-bold ${st[1]}`} data-testid="manage-status">{st[0]}</p>
      <h1 className="mt-3 text-[28px] font-bold leading-tight">Twoja rezerwacja</h1>
      <dl className="mt-5 divide-y divide-line border-y border-line text-[15.5px]">
        {[["Specjalista", `${expert.name}, ${expert.title}`], ["Usługa", b.serviceName], ["Termin", `${DateTime.fromISO(b.startsAt, { zone }).setLocale("pl").toFormat("cccc, d MMMM yyyy, HH:mm")} (${zone})`], ["Forma", b.mode === "online" ? "Online" : `Na miejscu — ${expert.city}`], ["Cena", b.price], ["Numer", b.code]].map(([k, v]) => (
          <div key={k} className="flex justify-between gap-4 py-2.5"><dt className="shrink-0 text-muted">{k}</dt><dd className="text-right font-semibold" data-testid={k === "Termin" ? "manage-when" : undefined}>{v}</dd></div>))}
      </dl>
      {msg && <p role={msg.ok ? "status" : "alert"} className={`mt-4 rounded-md p-3 text-[14.5px] font-semibold ${msg.ok ? "bg-soft text-accent-strong" : "bg-danger-soft text-danger"}`}>{msg.text}</p>}
      {expired && b.status === "confirmed" && <p className="mt-4 text-muted">Spotkanie już się rozpoczęło — zmiana terminu przez ten link nie jest możliwa.</p>}

      {view === "main" && (
        <div className="mt-6 flex flex-wrap gap-3">
          {b.status === "confirmed" && <a className="btn btn-secondary" href={`/api/manage/${token}/ics`}><CalendarPlus size={17} aria-hidden="true" /> Dodaj do kalendarza</a>}
          {editable && <button type="button" className="btn btn-secondary" onClick={() => { setView("reschedule"); setMsg(null); }} data-testid="manage-reschedule">Zmień termin</button>}
          {editable && <button type="button" className="btn btn-quiet !text-danger" onClick={() => { setView("cancel"); setMsg(null); }} data-testid="manage-cancel">Odwołaj</button>}
          {b.status === "cancelled" && <Link href={`/${expert.slug}`} className="btn btn-primary">Wybierz nowy termin</Link>}
        </div>
      )}
      {view === "reschedule" && (
        <div className="mt-6">
          <h2 className="mb-3 text-[18px] font-bold">Wybierz nowy termin</h2>
          <SlotPicker expert={expert.id} service={expert.serviceId} mode={b.mode} value={slot?.id ?? null} onChange={setSlot} reloadKey={reload} />
          <div className="mt-5 flex flex-wrap gap-3">
            <button type="button" className="btn btn-primary" disabled={!slot || busy} onClick={() => slot && act({ action: "reschedule", slot: slot.id }, "Termin został zmieniony. Wysłaliśmy nowe potwierdzenie.")} data-testid="manage-save">{busy ? "Zapisuję…" : "Zapisz nowy termin"}</button>
            <button type="button" className="btn btn-quiet" onClick={() => setView("main")}>Zostaw obecny</button>
          </div>
        </div>
      )}
      {view === "cancel" && (
        <div className="mt-6 rounded-lg bg-danger-soft p-4">
          <p className="font-bold">Odwołać tę rezerwację?</p>
          <p className="mt-1 text-[14.5px]">{expert.policy} Termin wróci do kalendarza specjalisty.</p>
          <div className="mt-4 flex flex-wrap gap-3">
            <button type="button" className="btn bg-danger text-white" disabled={busy} onClick={() => act({ action: "cancel" }, "Rezerwacja została odwołana.")} data-testid="manage-cancel-confirm">{busy ? "Odwołuję…" : "Tak, odwołaj"}</button>
            <button type="button" className="btn btn-secondary" onClick={() => setView("main")}>Nie, zostaw</button>
          </div>
        </div>
      )}
    </div>
  );
}
