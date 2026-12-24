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
- Właściciel wdrożył gałąź na Railway (auto-deploy po każdym pushu). Każdy push musi przejść build i start produkcyjny (`npm start` = `scripts/start.mjs`: migracje → serwer → seed w tle); stan pokazuje `/api/health`. Nie mamy dostępu do Railway ani jego logów.
- Strona główna: samo pole opisu + dyktowanie. Żadnych filtrów do zaznaczania na starcie (decyzja właściciela).
- Przed commitem: `npm run lint`, `npm run typecheck`, `npm test`, `npm run test:e2e -- --trace off`, `NEXT_DIST_DIR=.next-build npm run build`.
- Każdą zmianę wizualną obejrzeć na zrzutach 1440×900 i 390×844 (także 360 i 768).

## Kolejka pomysłów (od najważniejszych)
1. Przegląd UX ścieżki klienta, część 2: klawiatura i czytnik ekranu (kolejność fokusu, komunikaty na żywo), stany puste, widok 360 i 768 px, strona zarządzania rezerwacją.
2. Ścieżka specjalisty na hostingu: bez poczty nowa osoba nie potwierdzi e-maila i nie opublikuje profilu — potrzebny adapter poczty albo jasny komunikat w kreatorze.
3. Jakość interpretacji: więcej sformułowań potocznych, literówki, kolejne branże; testy na 50+ przykładowych opisach.
4. Profil: opinie po wizycie (formularz z linku), zgłaszanie błędu w profilu z prawdziwym formularzem.
5. Panel: stan kalendarza Google, zapamiętanie zgłoszenia Pro, czyszczenie danych kontaktowych.
6. Dopracowanie wizualne: strona kategorii, strona 404, puste stany, spójność odstępów; wybór wariantu logo po decyzji właściciela (/brand).
7. Aktualizacja README, zrzutów i docs/mcp.md po zmianach.

## Dziennik
Po każdej sesji dopisz poniżej datę i 3–6 punktów: co zrobiono, wyniki testów, co dalej.

### 2026-12-24 (dzień 1)
- Wydajność wyszukiwania: profil procesora pokazał, że ~90% czasu zjadało przeliczanie strefy czasowej dla każdego wolnego terminu przy warunkach „kiedy/godziny”, a nie baza. Pamięć podręczna przesunięć strefy (jedno wyliczenie na godzinę) + szybsza ścieżka w `computeSlots` dla dni bez zmiany czasu.
- Pomiar przy 10 032 profilach: p50 214 → 65 ms, p95 1038 → 129 ms, 20 równoległych 6,9 → 1,4 s. Wyniki bez zmian (177 testów).
- UX klienta (telefon 390 px, pełna ścieżka do rezerwacji i jej zarządzania): pole opisu rośnie z treścią (na wynikach ucinało 3. wiersz); błąd formularza rezerwacji pokazuje się przy polu i tam trafia fokus; przy nieudanym wyszukiwaniu nie twierdzimy już „nie rozpoznałem warunków”.
- Kontrole: lint 0 błędów, typy OK, vitest 177/177, Playwright 32 zaliczone / 2 pominięte, build OK.
- Dalej: punkty 1–3 kolejki; nie sprawdzono klawiatury/czytnika ani widoków 360 i 768 px po dzisiejszych zmianach formularza.
