// Start produkcyjny: przygotowuje bazę (migracje + dane startowe), potem uruchamia serwer na porcie z hostingu.
// Błąd przygotowania bazy nie blokuje startu — serwis pokaże czytelny komunikat, a /api/health powie, czego brakuje.
import { spawn, spawnSync } from "node:child_process";

const run = (args) => spawnSync("npx", args, { stdio: "inherit" }).status === 0;
if (!process.env.DATABASE_URL) console.error("[start] Brak DATABASE_URL — dodaj bazę PostgreSQL i ustaw tę zmienną.");
else if (!run(["tsx", "scripts/migrate.ts"]) || !run(["tsx", "scripts/seed.ts"])) console.error("[start] Przygotowanie bazy nie powiodło się — szczegóły powyżej.");

const port = process.env.PORT || "3000";
const child = spawn("npx", ["next", "start", "-H", "0.0.0.0", "-p", port], { stdio: "inherit" });
for (const sig of ["SIGTERM", "SIGINT"]) process.on(sig, () => child.kill(sig));
child.on("exit", (code) => process.exit(code ?? 0));
