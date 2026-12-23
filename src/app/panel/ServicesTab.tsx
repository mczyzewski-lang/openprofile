"use client";
import { Plus } from "lucide-react";
import { useId, useState } from "react";
import type { OwnService } from "@/domain/profiles/owner";
import { formatPrice } from "@/lib/format";
import { Check, ConfirmDialog, FeedbackLine, MODE_LABEL, Section, useAction, usePanel } from "./shared";

type Draft = {
  name: string; description: string; includes: string; priceNote: string; durationMin: string; price: string; individual: boolean;
  mode: "online" | "in_person" | "both"; bookable: boolean; isConsultation: boolean;
};

const EMPTY: Draft = { name: "", description: "", includes: "", priceNote: "", durationMin: "50", price: "", individual: false, mode: "both", bookable: true, isConsultation: true };
const toDraft = (s: OwnService): Draft => ({
  name: s.name, description: s.description, includes: s.includes, priceNote: s.priceNote, durationMin: String(s.durationMin),
  price: s.priceMinor == null ? "" : String(s.priceMinor / 100).replace(".", ","), individual: s.priceMinor == null, mode: s.mode, bookable: s.bookable, isConsultation: s.isConsultation,
});

function ServiceForm({ initial, serviceId, onDone }: { initial: Draft; serviceId: string | null; onDone: (saved: boolean) => void }) {
  const { call } = usePanel();
  const [d, setD] = useState<Draft>(initial);
  const [localErr, setLocalErr] = useState("");
  const act = useAction();
  const id = useId();
  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => setD((p) => ({ ...p, [k]: v }));

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setLocalErr("");
    const durationMin = Number(d.durationMin);
    const pricePLN = d.individual ? null : Number(d.price.replace(/\s/g, "").replace(",", "."));
    if (d.name.trim().length < 2) return setLocalErr("Podaj nazwę usługi (co najmniej 2 znaki).");
    if (!Number.isInteger(durationMin) || durationMin < 10 || durationMin > 480) return setLocalErr("Czas trwania podaj w minutach, od 10 do 480.");
    if (pricePLN != null && (d.price.trim() === "" || !Number.isFinite(pricePLN) || pricePLN < 0)) return setLocalErr("Podaj cenę w złotych albo zaznacz „Wycena indywidualna”.");
    const r = await act.run(() => call("service.save", {
      serviceId,
      service: { name: d.name, description: d.description, includes: d.includes, priceNote: d.priceNote, durationMin, pricePLN, mode: d.mode, bookable: d.bookable, isConsultation: d.isConsultation },
    }), "Zapisano usługę.");
    if (r.ok) onDone(true);
  }

  return (
    <form onSubmit={(e) => void submit(e)} noValidate className="rounded-[18px] border border-line-strong bg-bg p-5 sm:p-6">
      <h3 className="text-[17px] font-bold">{serviceId ? "Edytuj usługę" : "Nowa usługa"}</h3>
      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <label className="label" htmlFor={`${id}-name`}>Nazwa</label>
          <input id={`${id}-name`} className="field" value={d.name} maxLength={80} required onChange={(e) => set("name", e.target.value)} placeholder="np. Konsultacja wstępna" />
        </div>
        <div className="sm:col-span-2">
          <label className="label" htmlFor={`${id}-desc`}>Opis</label>
          <textarea id={`${id}-desc`} className="field" rows={2} maxLength={400} value={d.description} onChange={(e) => set("description", e.target.value)} />
        </div>
        <div className="sm:col-span-2">
          <label className="label" htmlFor={`${id}-inc`}>Co obejmuje</label>
          <textarea id={`${id}-inc`} className="field" rows={2} maxLength={300} value={d.includes} onChange={(e) => set("includes", e.target.value)} aria-describedby={`${id}-inc-h`} />
          <p id={`${id}-inc-h`} className="hint mt-1.5">Napisz wprost, co klient dostaje w tej cenie, a co wyceniasz osobno.</p>
        </div>
        <div>
          <label className="label" htmlFor={`${id}-dur`}>Czas trwania (min)</label>
          <input id={`${id}-dur`} className="field" type="number" inputMode="numeric" min={10} max={480} step={5} value={d.durationMin} onChange={(e) => set("durationMin", e.target.value)} />
        </div>
        <div>
          <label className="label" htmlFor={`${id}-mode`}>Tryb</label>
          <select id={`${id}-mode`} className="field" value={d.mode} onChange={(e) => set("mode", e.target.value as Draft["mode"])}>
            <option value="both">Online i na miejscu</option>
            <option value="online">Online</option>
            <option value="in_person">Na miejscu</option>
          </select>
        </div>
        <div>
          <label className="label" htmlFor={`${id}-price`}>Cena (zł)</label>
          <input id={`${id}-price`} className="field disabled:bg-bg disabled:text-faint" inputMode="decimal" value={d.individual ? "" : d.price} disabled={d.individual} onChange={(e) => set("price", e.target.value)} placeholder={d.individual ? "Wycena indywidualna" : "np. 250"} />
        </div>
        <div className="sm:pt-[26px]">
          <Check checked={d.individual} onChange={(v) => set("individual", v)} label="Wycena indywidualna" hint="Zamiast kwoty pokażemy „Wycena indywidualna”." />
        </div>
        <div className="sm:col-span-2">
          <label className="label" htmlFor={`${id}-note`}>Uwaga o cenie dalszych usług <span className="font-normal text-muted">(opcjonalnie)</span></label>
          <input id={`${id}-note`} className="field" maxLength={160} value={d.priceNote} onChange={(e) => set("priceNote", e.target.value)} placeholder="np. Cena reprezentacji ustalana osobno." />
        </div>
        <div className="sm:col-span-2">
          <Check checked={d.bookable} onChange={(v) => set("bookable", v)} label="Można rezerwować online" hint="Klient wybiera termin z Twoich wolnych godzin." />
          <Check checked={d.isConsultation} onChange={(v) => set("isConsultation", v)} label="Pokazuj jako konsultację w wynikach" hint="Cena i czas tej usługi mogą pojawić się przy Twoim profilu w wyszukiwarce." />
        </div>
      </div>
      {localErr && <p role="alert" className="mt-4 rounded-[14px] bg-danger-soft px-4 py-3 text-[14.5px] font-semibold text-danger">{localErr}</p>}
      <FeedbackLine fb={act.fb?.kind === "err" ? act.fb : null} className="mt-4" />
      <div className="mt-5 flex flex-wrap gap-2.5">
        <button type="submit" className="btn btn-primary" disabled={act.busy}>{act.busy ? "Zapisywanie…" : "Zapisz usługę"}</button>
        <button type="button" className="btn btn-secondary" onClick={() => onDone(false)}>Anuluj</button>
      </div>
    </form>
  );
}

export function ServicesTab() {
  const { expert, call } = usePanel();
  const [editing, setEditing] = useState<string | "new" | null>(null);
  const [del, setDel] = useState<OwnService | null>(null);
  const [msg, setMsg] = useState("");
  const delAct = useAction();

  async function confirmDelete() {
    if (!del) return;
    const r = await delAct.run(() => call("service.delete", { serviceId: del.id }), "Usunięto usługę.");
    if (r.ok) {
      setDel(null);
      setMsg("Usunięto usługę.");
    }
  }
  const done = (saved: boolean) => {
    setEditing(null);
    if (saved) setMsg("Zapisano usługę.");
  };

  return (
    <Section
      id="uslugi-naglowek" title="Usługi i cennik"
      intro="Jasna cena i zakres pomagają klientowi zdecydować. Usługi z rezerwacją online korzystają z godzin w zakładce Dostępność."
      action={editing !== "new" && (
        <button type="button" data-testid="panel-add-service" className="btn btn-primary" onClick={() => { setMsg(""); setEditing("new"); }}>
          <Plus size={18} aria-hidden /> Dodaj usługę
        </button>
      )}
    >
      <p aria-live="polite" className={msg ? "mb-4 text-[14.5px] font-semibold text-accent" : "sr-only"}>{msg}</p>
      {editing === "new" && <div className="mb-5"><ServiceForm initial={EMPTY} serviceId={null} onDone={done} /></div>}
      {expert.services.length === 0 && editing !== "new" && (
        <p className="text-[15.5px] text-muted">Nie masz jeszcze żadnej usługi. Dodaj pierwszą — np. konsultację wstępną z ceną i czasem trwania.</p>
      )}
      <ul className="divide-y divide-line">
        {expert.services.map((s) => (
          <li key={s.id} data-testid="panel-service" className="py-5 first:pt-0 last:pb-0">
            {editing === s.id ? (
              <ServiceForm initial={toDraft(s)} serviceId={s.id} onDone={done} />
            ) : (
              <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-3">
                <div className="min-w-0 flex-1 basis-[260px]">
                  <h3 className="text-[16.5px] font-bold leading-snug">{s.name}</h3>
                  <p className="mt-1 text-[15px] text-muted">{s.durationMin} min · {MODE_LABEL[s.mode]}</p>
                  {s.description && <p className="mt-2 max-w-[62ch] text-[15px]">{s.description}</p>}
                  {s.includes && <p className="mt-1 max-w-[62ch] text-[14.5px] text-muted"><span className="font-semibold">Obejmuje:</span> {s.includes}</p>}
                  <div className="mt-3 flex flex-wrap gap-2">
                    <span className={`inline-flex min-h-7 items-center rounded-full px-3 text-[13px] font-semibold ${s.bookable ? "bg-soft text-accent-strong" : "bg-bg text-muted ring-1 ring-line"}`}>
                      {s.bookable ? "Rezerwacja online" : "Bez rezerwacji"}
                    </span>
                    {s.isConsultation && <span className="inline-flex min-h-7 items-center rounded-full bg-bg px-3 text-[13px] font-semibold text-muted ring-1 ring-line">Konsultacja w wynikach</span>}
                  </div>
                </div>
                <div className="flex flex-none flex-col items-start gap-2 sm:items-end">
                  <div className="sm:text-right">
                    <p className="text-[17px] font-bold">{formatPrice(s.priceMinor)}</p>
                    {s.priceNote && <p className="max-w-[30ch] text-[13.5px] text-muted">{s.priceNote}</p>}
                  </div>
                  <div className="-ml-3 flex gap-1 sm:ml-0">
                    <button type="button" className="btn btn-quiet" onClick={() => { setMsg(""); setEditing(s.id); }}>Edytuj<span className="sr-only">: {s.name}</span></button>
                    <button type="button" className="btn px-3 text-danger hover:bg-danger-soft" onClick={() => { delAct.setFb(null); setDel(s); }}>Usuń<span className="sr-only">: {s.name}</span></button>
                  </div>
                </div>
              </div>
            )}
          </li>
        ))}
      </ul>
      <ConfirmDialog
        open={!!del} title="Usunąć usługę?" confirmLabel="Usuń usługę" danger busy={delAct.busy}
        error={delAct.fb?.kind === "err" ? delAct.fb.text : null} onConfirm={() => void confirmDelete()} onClose={() => setDel(null)}
      >
        {del && <p>„{del.name}” zniknie z profilu i nie będzie można jej rezerwować. Wizyty umówione wcześniej pozostają bez zmian.</p>}
      </ConfirmDialog>
    </Section>
  );
}
