# Plan realizacji MVP Open Profile

1. Fundament: Next.js (App Router) + TypeScript + Tailwind, PostgreSQL 16 + pgvector, migracje SQL, konfiguracja marki.
2. Domena (wspólna dla WWW i MCP): leksykon i interpretacja zapytań, indeks wyszukiwania, ranking, uzasadnienia, dostępność, rezerwacje.
3. Seed: ≥36 fikcyjnych ekspertów, dane względne wobec dnia uruchomienia.
4. Pionowy fragment: `/` → `/szukaj` → `/[slug]` → rezerwacja → `/panel`.
5. Kreator `/dolacz`, `/dla-profesjonalistow`, panel eksperta, warsztat `/ads`.
6. Serwer MCP (stdio + Streamable HTTP), `docs/mcp.md`.
7. Testy: jednostkowe, integracyjne (w tym protokół MCP), E2E; benchmark i kalkulator kosztów.
8. README, zrzuty ekranów w `docs/screenshots`, uruchomiona aplikacja.
