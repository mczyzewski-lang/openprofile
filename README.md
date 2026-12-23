# Profile-ON

Wyszukiwarka specjalistów z rezerwacją terminu. Klient opisuje sytuację własnymi słowami (lub dyktuje ją głosowo), widzi rozpoznane warunki, porównuje osoby, które je potwierdzają, i rezerwuje realny wolny termin. Specjalista zakłada bezpłatny profil w kreatorze, a ten sam profil jest dostępny w wyszukiwarce i przez serwer MCP dla asystentów AI.

To lokalne MVP. Wszystkie osoby, opinie i terminy w danych demonstracyjnych są fikcyjne.

## Uruchomienie

Wymagania: Node.js 22+, PostgreSQL 16 z rozszerzeniami `vector`, `pg_trgm`, `btree_gist`, `unaccent`.

```bash
cp .env.example .env          # ustaw NEXTAUTH_SECRET na losowy ciąg
docker compose up -d          # baza z pgvector; bez Dockera: sudo bash scripts/local-db.sh
npm install
npm run db:setup              # migracje + dane demonstracyjne (45 fikcyjnych specjalistów)
npm run dev                   # http://localhost:3000
```

Tryb demonstracyjny (`DEMO_MODE=true`) działa wyłącznie wtedy, gdy `PUBLIC_BASE_URL` wskazuje na localhost. Poza nim nie ma kont testowych, skrzynki demo ani otwartego dostępu do `/ads`.

### Konta demo (hasło `demo1234`)

| Konto | Rola |
|---|---|
| `anna@demo.profile-on.test` | specjalistka z opublikowanym profilem (radczyni prawna) |
| `tomasz@demo.profile-on.test` | specjalista z opublikowanym profilem (adwokat) |
| `admin@demo.profile-on.test` | administrator — warsztat `/ads` |

## Najważniejsze ekrany

| Adres | Co tam jest |
|---|---|
| `/` | pole opisu (tekst lub dyktowanie), przykłady, specjalizacje, najbliższe terminy |
| `/szukaj` | „Tak rozumiem Twoje potrzeby”, warunki konieczne i mile widziane, porównanie 3 osób, wyniki z powodami i brakami |
| `/{slug}` np. `/tomasz-wierzbicki` | profil publiczny z terminami |
| `/rezerwuj/{slug}` | rezerwacja: usługa → forma → termin → dane → potwierdzenie |
| `/rezerwacja/{token}` | zmiana terminu lub odwołanie (link z wiadomości) |
| `/specjalisci/{kategoria}` | lista w specjalizacji, np. `/specjalisci/prawnicy` |
| `/dla-profesjonalistow`, `/dolacz` | oferta dla specjalistów i kreator profilu |
| `/panel` | wizyty, usługi, dostępność, profil, widoczność, statystyki, plan Pro |
| `/ads` | warsztat 14 kreacji reklamowych (demo lub administrator z flagą) |
| `/brand` | robocze porównanie 4 wariantów logotypu z animacją OFF → ON |
| `/demo/skrzynka` | lokalna skrzynka wiadomości (nic nie jest wysyłane naprawdę) |
| `/zasady-rankingu`, `/prywatnosc`, `/warunki`, `/pomoc` | treści informacyjne; prawne oznaczone jako robocze |

Zrzuty ekranu: [`docs/screenshots`](docs/screenshots). Warianty logotypu do porównania: strona `/brand`.

### Ścieżka demonstracyjna

1. Na stronie głównej kliknij przykład „Spór ze wspólnikiem” i „Znajdź eksperta”.
2. Sprawdź rozpoznane warunki; kliknij dowolny, by zmienić wagę albo go usunąć.
3. Porównaj trzy pierwsze osoby — przy Annie Malinowskiej zobaczysz „Do potwierdzenia”.
4. Otwórz profil Tomasza Wierzbickiego, wybierz termin, podaj imię i e-mail, potwierdź.
5. Zaloguj się jako `tomasz@demo.profile-on.test` — rezerwacja jest w `/panel`.
6. Załóż nowy profil w `/dolacz`, potwierdź e-mail w `/demo/skrzynka`, opublikuj — profil pojawia się w wyszukiwarce i w MCP.

## Jak działa wyszukiwanie

- **Interpretacja** (`src/domain/search/interpret.ts`): reguły i słownik (`lexicon.ts`) rozpoznają zawód, tematy, miejsce, termin, godziny, budżet, język, zaprzeczenia i siłę warunku („muszę” / „najlepiej”). Kwota sporu nie jest mylona z budżetem.
- **Kandydaci** (`service.ts`): filtry SQL + pełnotekstowe dopasowanie + wektor (pgvector), łączone metodą RRF.
- **Ocena**: każdy warunek ma stan tak / nie / brak danych na podstawie zatwierdzonych faktów profilu. Brak danych nie spełnia warunku koniecznego.
- **Ranking**: zgodność ze sprawą 40%, potwierdzone doświadczenie 25%, preferencje 20%, dostępność 10%, opinie 5% (wygładzone). Plan płatny nie jest składnikiem.
- **Wyjaśnienia**: powody i braki z szablonów, ze wskazaniem źródła. Bez procentów dopasowania.
- **Brak wyników**: propozycje zmiany jednego warunku z prawdziwą liczbą osób; nic nie zmienia się bez kliknięcia.
- **Prywatność**: zapytanie idzie przez POST, nie trafia do adresu, logów ani localStorage; treści opinii nie są indeksowane.

## Serwer MCP

Cztery narzędzia tylko do odczytu: `search_experts`, `get_expert_profile`, `get_available_slots`, `get_booking_link`. Rezerwację zawsze kończy człowiek na stronie.

```bash
npm run mcp:stdio             # transport stdio
npm run mcp:http              # Streamable HTTP: http://127.0.0.1:3333/mcp
```

Szczegóły, przykłady i konfiguracja klienta: [`docs/mcp.md`](docs/mcp.md).

## Testy i narzędzia

```bash
npm run lint && npm run typecheck
npm test                      # 177 testów jednostkowych i integracyjnych (baza TEST_DATABASE_URL)
npm run test:e2e              # Playwright, 1440×900 i 390×844 (32 scenariusze)
npm run build
npm run benchmark -- --experts 10000   # test skali na osobnej bazie BENCH_DATABASE_URL
npm run cost -- --searches 50000       # kalkulator kosztów opcjonalnego AI
```

Pomiar lokalny przy 10 032 profilach: mediana 263 ms, p95 1,2 s na zapytanie; 20 zapytań równolegle 8,1 s łącznie. Najdroższe jest liczenie wolnych terminów dla puli kandydatów — to pierwsze miejsce do optymalizacji przed większą skalą.

## Ustawienia wymagające prawdziwych kluczy

| Funkcja | Zmienne | Stan |
|---|---|---|
| Zewnętrzny model (osadzenia, interpretacja, ranking) | `AI_EXTERNAL_ENABLED`, `OPENAI_API_KEY`, `AI_*` | adapter gotowy, **niezweryfikowany na żywo**; bez klucza działa tryb lokalny |
| Google Calendar (zajętość) | `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | adapter gotowy, **niezweryfikowany na żywo**; panel pokazuje tylko stan |
| Poczta | `MAIL_ADAPTER` | lokalna skrzynka; dostawca produkcyjny do podłączenia |
| MCP poza localhost | `MCP_AUTH_TOKEN`, `MCP_HTTP_HOST` | wymaga tokenu; sprawdzone lokalnie oficjalnym klientem SDK |

Ceny modeli w `src/config.ts` (`modelPricing`) to wartości robocze — przed użyciem sprawdź aktualny cennik dostawcy.

## Ograniczenia

- Treści `/prywatnosc` i `/warunki` to szkice do weryfikacji prawnej.
- Weryfikacja uprawnień jest symulowana w trybie demo; produkcyjnie wymaga procesu ręcznego lub integracji z rejestrami.
- Płatności, wideorozmowy i przypomnienia nie są częścią MVP.
- Dyktowanie korzysta z rozpoznawania mowy przeglądarki (Chrome, Edge, Safari); tam, gdzie go brak, przycisk się nie pojawia.
- Limity żądań są w pamięci procesu — przy wielu instancjach potrzebny wspólny magazyn.
- Serwis nie został nigdzie opublikowany; domena, kampanie i konta reklamowe nie są skonfigurowane.

## Wdrożenie na hostingu (np. Railway)

1. Dodaj do projektu bazę **PostgreSQL** i podłącz ją do usługi aplikacji jako zmienną `DATABASE_URL`. To jedyny wymagany krok.
2. `npm run build`, potem `npm start`. Start sam wykonuje migracje, wgrywa dane startowe i uruchamia serwer na porcie z `PORT`.
3. Stan instalacji pokazuje `/api/health` (bez sekretów): powie, czy brakuje bazy, tabel albo danych.

Zachowanie poza localhost:

- Adres publiczny bierze się z `PUBLIC_BASE_URL`, a gdy go nie ma — z `RAILWAY_PUBLIC_DOMAIN`.
- **Dane pokazowe** (fikcyjni specjaliści, baner „Wersja demonstracyjna”, blokada indeksowania) są domyślnie włączone; przed prawdziwym startem ustaw `SHOWCASE_DATA=false`.
- Konta testowe, lokalna skrzynka i symulacja weryfikacji nie istnieją poza localhost. Poczta nie jest wysyłana (`MAIL_ADAPTER=local`), więc nowy specjalista nie potwierdzi adresu e-mail, dopóki nie podłączysz prawdziwej poczty.
- Bez `NEXTAUTH_SECRET` sekret sesji jest losowany przy starcie (wylogowanie po każdym restarcie) — ustaw go na stałe.
- pgvector jest opcjonalny: bez niego wyszukiwanie działa na filtrach i indeksie tekstowym.
