"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { signIn } from "next-auth/react";
import { useState } from "react";

export type DemoAccount = { id: string; label: string; note: string; email: string; password: string; to: string };

export function LoginForm({ next, demoAccounts }: { next: string | null; demoAccounts: DemoAccount[] | null }) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function login(creds: { email: string; password: string }, to: string, key: string) {
    if (busy) return;
    setBusy(key);
    setError(null);
    try {
      const r = await signIn("credentials", { email: creds.email.trim(), password: creds.password, redirect: false });
      if (!r || r.error || !r.ok) {
        setError("Nie udało się zalogować. Sprawdź adres e-mail i hasło.");
        setBusy(null);
        return;
      }
      router.push(to);
      router.refresh();
    } catch {
      setError("Brak połączenia z serwerem. Spróbuj ponownie.");
      setBusy(null);
    }
  }

  return (
    <>
      <form
        className="card mt-8 space-y-5 p-6 md:p-7"
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          if (!email.trim() || !password) { setError("Podaj adres e-mail i hasło."); return; }
          void login({ email, password }, next ?? "/panel", "form");
        }}
      >
        <div>
          <label className="label" htmlFor="login-email">Adres e-mail</label>
          <input id="login-email" data-testid="login-email" className="field" type="email" name="email" autoComplete="email" inputMode="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
        </div>
        <div>
          <label className="label" htmlFor="login-password">Hasło</label>
          <input id="login-password" data-testid="login-password" className="field" type="password" name="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
        </div>
        {error && <p role="alert" className="rounded-[14px] bg-danger-soft px-4 py-3 text-[14.5px] font-medium text-danger">{error}</p>}
        <button type="submit" data-testid="login-submit" className="btn btn-primary btn-lg w-full" disabled={busy !== null}>
          {busy === "form" ? "Logowanie…" : "Zaloguj się"}
        </button>
        <p className="text-center text-[14.5px] text-muted">
          Nie masz profilu? <Link className="link" href="/dolacz">Stwórz bezpłatny profil</Link>
        </p>
      </form>

      {demoAccounts && (
        <section aria-labelledby="demo-h" className="mt-8 rounded-[18px] border border-dashed border-line-strong p-5 md:p-6">
          <h2 id="demo-h" className="text-[15px] font-bold">Konta demonstracyjne (działają tylko lokalnie)</h2>
          <p className="hint mt-1">Jedno kliknięcie loguje na fikcyjne konto. Hasło do wszystkich: <code className="font-semibold text-ink">{demoAccounts[0]?.password}</code></p>
          <ul className="mt-4 space-y-2.5">
            {demoAccounts.map((a) => (
              <li key={a.id}>
                <button
                  type="button"
                  data-testid={`login-demo-${a.id}`}
                  disabled={busy !== null}
                  onClick={() => void login(a, a.id === "admin" ? a.to : next ?? a.to, a.id)}
                  className="flex min-h-[56px] w-full items-center justify-between gap-3 rounded-[14px] border border-line bg-surface px-4 py-2.5 text-left transition-colors hover:border-accent disabled:opacity-60"
                >
                  <span className="min-w-0">
                    <span className="block text-[15px] font-semibold">{a.label}</span>
                    <span className="block truncate text-[13px] text-muted">{a.email} · {a.note}</span>
                  </span>
                  <span aria-hidden="true" className="text-sm font-semibold text-accent">{busy === a.id ? "…" : "Zaloguj"}</span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
      <p aria-live="polite" className="sr-only">{busy ? "Trwa logowanie." : ""}</p>
    </>
  );
}
