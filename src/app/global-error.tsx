"use client";

export default function GlobalError({ reset }: { error: Error; reset: () => void }) {
  return (
    <html lang="pl">
      <body style={{ fontFamily: "system-ui, sans-serif", background: "#FAFAF7", color: "#172822", margin: 0 }}>
        <main style={{ maxWidth: 520, margin: "0 auto", padding: "96px 24px", textAlign: "center" }}>
          <h1 style={{ fontSize: 28, margin: 0 }}>Serwis chwilowo nie działa</h1>
          <p style={{ fontSize: 17, lineHeight: 1.5, color: "#4b5a54" }}>Nie udało się wczytać strony. Spróbuj ponownie za chwilę.</p>
          <button type="button" onClick={reset} style={{ marginTop: 12, height: 48, padding: "0 24px", borderRadius: 999, border: 0, background: "#12634F", color: "#fff", fontSize: 16, fontWeight: 700 }}>Spróbuj ponownie</button>
        </main>
      </body>
    </html>
  );
}
