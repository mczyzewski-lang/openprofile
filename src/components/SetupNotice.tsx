import { dbProblem } from "@/lib/setupHelp";

/** Widoczna instrukcja naprawy, gdy wdrożenie pokazowe nie ma bazy. */
export function SetupNotice() {
  const p = dbProblem();
  return (
    <div role="alert" data-testid="setup-notice" className="container-page pt-6">
      <div className="rounded-[18px] border border-warn/40 bg-warn-soft p-5 text-[15px] leading-relaxed">
        <p className="text-[17px] font-bold text-ink">Do dokończenia: baza danych</p>
        <p className="mt-1 text-ink">{p.title} Dlatego wyszukiwanie, profile i kategorie jeszcze nie działają.</p>
        <ol className="mt-3 list-decimal space-y-1.5 pl-5 text-ink">{p.steps.map((s) => <li key={s}>{s}</li>)}</ol>
        <p className="mt-3 text-[13.5px] text-muted">Stan instalacji: <span className="font-semibold">/api/health</span>. Ten komunikat widać tylko na wersji demonstracyjnej.</p>
      </div>
    </div>
  );
}
