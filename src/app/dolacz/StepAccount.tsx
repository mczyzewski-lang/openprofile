"use client";

import Link from "next/link";
import { signIn } from "next-auth/react";
import { useState } from "react";
import { ApiError, postJson } from "./api";
import { ErrorBox, FieldError } from "./ui";
import type { Utm } from "./Wizard";

export function StepAccount({ utm, onDone }: { utm: Utm; onDone: () => void }) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [website, setWebsite] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const [errs, setErrs] = useState<{ name?: string; email?: string; password?: string }>({});

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    const v: typeof errs = {};
    if (name.trim().length < 2) v.name = "Podaj imię i nazwisko.";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim())) v.email = "Podaj poprawny adres e-mail.";
    if (password.length < 8) v.password = "Hasło musi mieć co najmniej 8 znaków.";
    setErrs(v);
    setError(null);
    if (Object.keys(v).length) return;
    setBusy(true);
    try {
      const hasUtm = Object.values(utm).some(Boolean);
      await postJson("/api/signup", { email: email.trim(), password, name: name.trim(), website, ...(hasUtm ? { utm: { ...utm, landing: "/dla-profesjonalistow" } } : {}) });
      const r = await signIn("credentials", { email: email.trim(), password, redirect: false });
      if (!r || r.error || !r.ok) throw new ApiError("Konto zostało utworzone, ale logowanie się nie powiodło. Zaloguj się ręcznie.", "login");
      onDone();
    } catch (err) {
      setError(err);
      setBusy(false);
    }
  }

  return (
    <>
      <p className="mt-3 text-[17px] text-muted">Bezpłatny profil z własnym adresem, usługami i rezerwacją terminów. Szkic zapisujemy po każdym kroku — możesz wrócić w dowolnej chwili.</p>
      <form className="card mt-7 space-y-5 p-6 md:p-8" noValidate onSubmit={submit}>
        <div>
          <label className="label" htmlFor="signup-name">Imię i nazwisko</label>
          <input id="signup-name" data-testid="signup-name" className="field" autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} aria-invalid={!!errs.name} aria-describedby={errs.name ? "signup-name-err" : undefined} maxLength={120} />
          <FieldError id="signup-name-err">{errs.name}</FieldError>
        </div>
        <div>
          <label className="label" htmlFor="signup-email">Adres e-mail</label>
          <input id="signup-email" data-testid="signup-email" className="field" type="email" inputMode="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} aria-invalid={!!errs.email} aria-describedby={errs.email ? "signup-email-err" : "signup-email-hint"} maxLength={254} />
          <FieldError id="signup-email-err">{errs.email}</FieldError>
          {!errs.email && <p id="signup-email-hint" className="hint mt-1.5">Wyślemy na niego link potwierdzający. Nie pokazujemy go w profilu.</p>}
        </div>
        <div>
          <label className="label" htmlFor="signup-password">Hasło</label>
          <input id="signup-password" data-testid="signup-password" className="field" type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} aria-invalid={!!errs.password} aria-describedby={errs.password ? "signup-password-err" : "signup-password-hint"} maxLength={200} />
          <FieldError id="signup-password-err">{errs.password}</FieldError>
          {!errs.password && <p id="signup-password-hint" className="hint mt-1.5">Co najmniej 8 znaków.</p>}
        </div>
        {/* Pole-pułapka na boty: niewidoczne i pomijane przez klawiaturę oraz czytniki ekranu. */}
        <div aria-hidden="true" className="pointer-events-none absolute -left-[9999px] h-px w-px overflow-hidden opacity-0">
          <label htmlFor="signup-website">Strona internetowa (zostaw puste)</label>
          <input id="signup-website" name="website" type="text" tabIndex={-1} autoComplete="off" value={website} onChange={(e) => setWebsite(e.target.value)} />
        </div>
        <p className="rounded-[14px] bg-bg px-4 py-3 text-[13.5px] text-muted ring-1 ring-line">
          Zakładając konto, akceptujesz <Link className="link" href="/warunki">warunki korzystania</Link> i <Link className="link" href="/prywatnosc">zasady prywatności</Link>. Oba dokumenty mają na razie charakter roboczy i mogą się zmienić przed oficjalnym startem serwisu.
        </p>
        <ErrorBox error={error} />
        <button type="submit" data-testid="signup-submit" className="btn btn-primary btn-lg w-full" disabled={busy}>{busy ? "Zakładanie konta…" : "Załóż konto i przejdź dalej"}</button>
        <p className="text-center text-[14.5px] text-muted"><Link className="link" href="/logowanie?next=/dolacz">Mam już konto</Link></p>
      </form>
    </>
  );
}
