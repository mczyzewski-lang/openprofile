"use client";
import { useEffect, useState } from "react";

export default function PageError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const [detail, setDetail] = useState<string>("");
  const [setup, setSetup] = useState<{ title: string; steps: string[] } | null>(null);
  useEffect(() => {
    // Błąd po stronie przeglądarki ma własny komunikat; dla błędu serwera pytamy o szczegóły (dostępne tylko na wdrożeniu pokazowym).
    const own = error.digest ? "" : `${error.name}: ${error.message}`;
    setDetail(own);
    fetch(`/api/health?digest=${encodeURIComponent(error.digest ?? "-")}`).then((r) => r.json()).then((d) => {
      if (d?.setup) setSetup(d.setup);
      if (error.digest) setDetail(d?.error ? `${d.error.path} — ${d.error.message} (Node ${d.node})` : `kod ${error.digest}`);
    }).catch(() => { if (error.digest) setDetail(`kod ${error.digest}`); });
  }, [error]);
  return (
    <main style={{ maxWidth: 520, margin: "0 auto", padding: "96px 24px", textAlign: "center" }}>
      <h1 style={{ fontSize: 28, margin: 0 }}>Serwis chwilowo nie działa</h1>
      <p style={{ fontSize: 17, lineHeight: 1.5, color: "#4b5a54" }}>Nie udało się wczytać strony. Spróbuj ponownie za chwilę.</p>
      <button type="button" onClick={reset} style={{ marginTop: 12, height: 48, padding: "0 24px", borderRadius: 999, border: 0, background: "#12634F", color: "#fff", fontSize: 16, fontWeight: 700 }}>Spróbuj ponownie</button>
      {setup && (
        <div data-testid="setup-notice" style={{ marginTop: 28, padding: 18, borderRadius: 16, background: "#FFF6E0", textAlign: "left", fontSize: 15, lineHeight: 1.5 }}>
          <strong>Do dokończenia: baza danych.</strong> {setup.title}
          <ol style={{ margin: "10px 0 0", paddingLeft: 22, listStyle: "decimal" }}>{setup.steps.map((s) => <li key={s} style={{ marginTop: 6 }}>{s}</li>)}</ol>
        </div>
      )}
      {detail && <p data-testid="error-detail" style={{ marginTop: 28, fontSize: 13, lineHeight: 1.5, color: "#6b7a74", wordBreak: "break-word" }}>Szczegóły techniczne: {detail}</p>}
    </main>
  );
}
