"use client";
import { LogOut } from "lucide-react";
import Link from "next/link";
import { signOut } from "next-auth/react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AvailabilityTab } from "./AvailabilityTab";
import { BookingsTab } from "./BookingsTab";
import { ProTab } from "./ProTab";
import { ProfileTab } from "./ProfileTab";
import { ServicesTab } from "./ServicesTab";
import { StatsTab } from "./StatsTab";
import { VisibilityTab } from "./VisibilityTab";
import { type ApiResult, PanelCtx, type PanelContext, type PanelData, ownerPost } from "./shared";

const TABS = [
  { id: "wizyty", label: "Wizyty" },
  { id: "uslugi", label: "Usługi i cennik" },
  { id: "dostepnosc", label: "Dostępność" },
  { id: "profil", label: "Profil" },
  { id: "widocznosc", label: "Widoczność" },
  { id: "statystyki", label: "Statystyki" },
  { id: "pro", label: "Plan Pro" },
] as const;
type TabId = (typeof TABS)[number]["id"];
const isTab = (s: string): s is TabId => TABS.some((t) => t.id === s);

type Load = { state: "loading" } | { state: "error"; message: string } | { state: "no_expert" } | { state: "ready"; data: PanelData };

export function PanelApp({ userName }: { userName: string }) {
  const [load, setLoad] = useState<Load>({ state: "loading" });
  const [tab, setTab] = useState<TabId>("wizyty");
  const tabRefs = useRef<Record<string, HTMLButtonElement | null>>({});

  const reload = useCallback(async () => {
    try {
      const res = await fetch("/api/owner/me", { cache: "no-store" });
      if (res.status === 401) {
        window.location.assign("/logowanie?next=/panel");
        return;
      }
      const json = (await res.json().catch(() => null)) as (PanelData & { error?: { message?: string } }) | null;
      if (!res.ok || !json) {
        setLoad((prev) => (prev.state === "ready" ? prev : { state: "error", message: json?.error?.message ?? "Nie udało się wczytać panelu." }));
        return;
      }
      setLoad(json.expert ? { state: "ready", data: json } : { state: "no_expert" });
    } catch {
      setLoad((prev) => (prev.state === "ready" ? prev : { state: "error", message: "Brak połączenia z serwerem." }));
    }
  }, []);

  useEffect(() => {
    void reload();
  }, [reload]);

  useEffect(() => {
    const read = () => {
      const h = window.location.hash.slice(1);
      if (isTab(h)) setTab(h);
    };
    read();
    window.addEventListener("hashchange", read);
    return () => window.removeEventListener("hashchange", read);
  }, []);

  const select = useCallback((id: TabId, focus = false) => {
    setTab(id);
    window.history.replaceState(null, "", `#${id}`);
    const el = tabRefs.current[id];
    if (focus) el?.focus();
    el?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }, []);

  function onKey(e: React.KeyboardEvent) {
    const i = TABS.findIndex((t) => t.id === tab);
    let n = -1;
    if (e.key === "ArrowRight") n = (i + 1) % TABS.length;
    else if (e.key === "ArrowLeft") n = (i - 1 + TABS.length) % TABS.length;
    else if (e.key === "Home") n = 0;
    else if (e.key === "End") n = TABS.length - 1;
    if (n < 0) return;
    e.preventDefault();
    select(TABS[n].id, true);
  }

  const ctx = useMemo<PanelContext | null>(() => {
    if (load.state !== "ready") return null;
    const data = load.data;
    return {
      data, expert: data.expert, reload,
      call: async <T,>(action: string, body: Record<string, unknown> = {}, opts: { refresh?: boolean } = {}): Promise<ApiResult<T>> => {
        const r = await ownerPost<T>(action, { expertId: data.expert.id, ...body });
        if (r.ok && opts.refresh !== false) await reload();
        return r;
      },
    };
  }, [load, reload]);

  const firstName = (load.state === "ready" ? load.data.expert.firstName : "") || userName.split(/\s+/)[0] || "";

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <p className="eyebrow">Panel</p>
          <h1 className="mt-1.5 text-[28px] font-extrabold md:text-[34px]">{firstName ? `Dzień dobry, ${firstName}` : "Dzień dobry"}</h1>
        </div>
        <button type="button" data-testid="panel-logout" className="btn btn-secondary" onClick={() => void signOut({ callbackUrl: "/" })}>
          <LogOut size={17} aria-hidden /> Wyloguj
        </button>
      </div>

      {load.state === "loading" && (
        <div className="mt-8 space-y-4" aria-busy="true">
          <p className="sr-only" role="status">Wczytywanie panelu…</p>
          <div className="skeleton h-11 w-full max-w-[640px]" />
          <div className="skeleton h-36 w-full !rounded-[18px]" />
          <div className="skeleton h-56 w-full !rounded-[18px]" />
        </div>
      )}

      {load.state === "error" && (
        <div role="alert" className="card mt-8 p-6">
          <p className="font-semibold">{load.message}</p>
          <button type="button" className="btn btn-secondary mt-4" onClick={() => { setLoad({ state: "loading" }); void reload(); }}>Spróbuj ponownie</button>
        </div>
      )}

      {load.state === "no_expert" && (
        <div className="card mt-8 max-w-[640px] p-6 sm:p-8">
          <h2 className="text-[20px] font-bold">To konto nie ma jeszcze profilu specjalisty</h2>
          <p className="mt-2 text-muted">Panel służy do prowadzenia własnego profilu: usług, godzin i wizyt. Jeśli chcesz przyjmować klientów przez Open Profile, załóż profil — to bezpłatne.</p>
          <Link href="/dolacz" className="btn btn-primary mt-5">Załóż profil</Link>
        </div>
      )}

      {ctx && (
        <PanelCtx.Provider value={ctx}>
          <div className="-mx-5 mt-7 overflow-x-auto border-b border-line px-5 [scrollbar-width:none] md:mx-0 md:px-0 [&::-webkit-scrollbar]:hidden">
            <div role="tablist" aria-label="Sekcje panelu" aria-orientation="horizontal" onKeyDown={onKey} className="flex w-max gap-1">
              {TABS.map((t) => {
                const on = t.id === tab;
                return (
                  <button
                    key={t.id} ref={(el) => { tabRefs.current[t.id] = el; }} type="button" role="tab" id={`zakladka-${t.id}`} data-testid={`panel-tab-${t.id}`}
                    aria-selected={on} aria-controls={`sekcja-${t.id}`} tabIndex={on ? 0 : -1} onClick={() => select(t.id)}
                    className={`relative min-h-12 whitespace-nowrap px-3.5 text-[15px] font-semibold transition-colors ${on ? "text-ink" : "text-muted hover:text-ink"}`}
                  >
                    {t.label}
                    <span aria-hidden className={`absolute inset-x-3.5 -bottom-px h-[2.5px] rounded-full ${on ? "bg-accent" : "bg-transparent"}`} />
                  </button>
                );
              })}
            </div>
          </div>

          <div role="tabpanel" id={`sekcja-${tab}`} aria-labelledby={`zakladka-${tab}`} className="mt-7 space-y-5">
            {tab === "wizyty" && <BookingsTab />}
            {tab === "uslugi" && <ServicesTab />}
            {tab === "dostepnosc" && <AvailabilityTab />}
            {tab === "profil" && <ProfileTab />}
            {tab === "widocznosc" && <VisibilityTab />}
            {tab === "statystyki" && <StatsTab />}
            {tab === "pro" && <ProTab />}
          </div>
        </PanelCtx.Provider>
      )}
    </div>
  );
}
