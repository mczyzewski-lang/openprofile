# Codzienne ulepszanie (notatka robocza dla sesji automatycznych)

Środowisko jest efemeryczne. Na początku każdej sesji:

```bash
apt-get update -qq && bash scripts/local-db.sh   # PostgreSQL 16 + pgvector, bazy openprofile / _test / _bench
[ -f .env ] || (cp .env.example .env && sed -i "s/^NEXTAUTH_SECRET=.*/NEXTAUTH_SECRET=$(openssl rand -hex 32)/" .env)
npm install && npm run db:setup
nohup npx next dev -p 3000 > /tmp/dev.log 2>&1 &
```

Nigdy `DROP SCHEMA` (usuwa rozszerzenia) — do czyszczenia służy `npx tsx scripts/reset.ts`.

## Zasady
- Praca tylko na gałęzi `claude/fervent-fermi-p1mao5`; commit + push po każdej zamkniętej porcji; bez pull requestów.
- Nie publikować serwisu, nie wysyłać prawdziwych wiadomości, nie podłączać usług zewnętrznych ani kont reklamowych.
- Marka to **Profile-ON** (profile-on.com); motyw przewodni: przełącznik z konturem człowieka. Warianty logo porównuje strona `/brand`, wybrany ustawia `brand.logoVariant` w `src/config.ts`. Nazwy baz i roli PostgreSQL (`openprofile`) zostają — to infrastruktura, nie marka.
- Zdjęcia demo (fikcyjne osoby) leżą w `public/demo-photos`; nie generować ponownie bez potrzeby — każde wywołanie kosztuje kredyty właściciela.
- Strona główna: samo pole opisu + dyktowanie. Żadnych filtrów do zaznaczania na starcie (decyzja właściciela).
- Przed commitem: `npm run lint`, `npm run typecheck`, `npm test`, `npm run test:e2e -- --trace off`, `NEXT_DIST_DIR=.next-build npm run build`.
- Każdą zmianę wizualną obejrzeć na zrzutach 1440×900 i 390×844 (także 360 i 768).

## Kolejka pomysłów (od najważniejszych)
1. Wydajność wyszukiwania przy 10 tys. profili (p95 1,2 s; 20 równoległych 8 s) — liczenie terminów tylko dla pokazywanych wyników, cache dostępności.
2. Przegląd UX całej ścieżki klienta oczami nowej osoby: mikrocopy, stany puste, błędy, dostępność z klawiatury i czytnika.
3. Jakość interpretacji: więcej sformułowań potocznych, literówki, kolejne branże; testy na 50+ przykładowych opisach.
4. Profil: opinie po wizycie (formularz z linku), zgłaszanie błędu w profilu z prawdziwym formularzem.
5. Panel: stan kalendarza Google, zapamiętanie zgłoszenia Pro, czyszczenie danych kontaktowych.
6. Dopracowanie wizualne: strona kategorii, strona 404, puste stany, spójność odstępów; wybór wariantu logo po decyzji właściciela (/brand).
7. Aktualizacja README, zrzutów i docs/mcp.md po zmianach.

## Dziennik
Po każdej sesji dopisz poniżej datę i 3–6 punktów: co zrobiono, wyniki testów, co dalej.
