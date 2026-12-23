// Start produkcyjny: migracje, potem serwer; dane startowe wgrywają się w tle, żeby serwis odpowiadał od razu.
// Błąd przygotowania bazy nie blokuje startu — /api/health powie, czego brakuje.
import { spawn, spawnSync } from "node:child_process";
import net from "node:net";

const LEGACY_PORT = 3000;
const port = Number(process.env.PORT) || LEGACY_PORT;

const server = spawn("npx", ["next", "start", "-H", "0.0.0.0", "-p", String(port)], { stdio: "inherit" });
for (const sig of ["SIGTERM", "SIGINT"]) process.on(sig, () => server.kill(sig));
server.on("exit", (code) => process.exit(code ?? 0));

// Hosting może kierować ruch na port z PORT albo na 3000 (wcześniejsze ustawienie domeny) — odpowiadamy na obu.
if (port !== LEGACY_PORT) {
  const proxy = net.createServer((client) => {
    const upstream = net.connect(port, "127.0.0.1");
    client.pipe(upstream).pipe(client);
    const close = () => { client.destroy(); upstream.destroy(); };
    client.on("error", close);
    upstream.on("error", close);
  });
  proxy.on("error", (e) => console.error(`[start] port ${LEGACY_PORT} niedostępny: ${e.message}`));
  proxy.listen(LEGACY_PORT, "0.0.0.0", () => console.log(`[start] nasłuch także na porcie ${LEGACY_PORT} → ${port}`));
}

if (!process.env.DATABASE_URL) {
  console.error("[start] Brak DATABASE_URL — dodaj bazę PostgreSQL i ustaw tę zmienną.");
} else if (spawnSync("npx", ["tsx", "scripts/migrate.ts"], { stdio: "inherit" }).status !== 0) {
  console.error("[start] Migracje nie powiodły się — szczegóły powyżej.");
} else {
  const seed = spawn("npx", ["tsx", "scripts/seed.ts"], { stdio: "inherit" });
  seed.on("exit", (code) => { if (code) console.error("[start] Wgranie danych startowych nie powiodło się — szczegóły powyżej."); });
}
