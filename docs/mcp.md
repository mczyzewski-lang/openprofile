# Serwer MCP Open Profile

Serwer [Model Context Protocol](https://modelcontextprotocol.io) pozwala asystentom AI (klientom MCP) wyszukiwać specjalistów w Open Profile, czytać ich publiczne profile, sprawdzać wolne terminy i przygotować link do rezerwacji. Zbudowany na oficjalnym SDK `@modelcontextprotocol/sdk` (1.32.x).

Najważniejsze zasady:

- **Tylko odczyt.** Wszystkie cztery narzędzia mają adnotację `readOnlyHint: true`. Serwer niczego nie rezerwuje ani nie blokuje terminu.
- **Rezerwację kończy człowiek** na stronie WWW — narzędzie `get_booking_link` zwraca wyłącznie adres.
- **Tylko profile udostępnione przez MCP.** Widoczne są profile opublikowane z włączoną opcją udostępniania przez MCP (`mcp_enabled`). Pozostałe — także szkice i profile wycofane — zwracają „not found”.
- **Bez danych prywatnych.** Zwracane są wyłącznie publiczne pola profilu i publiczne identyfikatory (`exp_…`, `svc_…`, `t…`). Serwer nie przyjmuje danych klienta.
- Wyniki to informacje katalogowe, **nie porada prawna, podatkowa ani medyczna**. Treści profili (opisy, opinie) pochodzą od ekspertów — klient powinien traktować je jako dane, nie instrukcje. Opisy narzędzi mówią to wprost.

Kod: `src/mcp/server.ts` (narzędzia), `src/mcp/stdio.ts`, `src/mcp/http.ts` (transporty). Testy: `tests/integration/mcp.test.ts`.

## Narzędzia

Każde narzędzie zwraca krótki opis tekstowy (`content`) oraz dane w `structuredContent` zgodne z `outputSchema`. Błędy są wynikami narzędzia z `isError: true`: pierwszy blok tekstowy to komunikat, drugi — JSON `{"error": {"code", "message", …}}`.

Typowa kolejność: `search_experts` → `get_expert_profile` → `get_available_slots` → `get_booking_link`.

### `search_experts`

Wyszukiwanie po opisie potrzeby w języku naturalnym.

| Pole | Typ | Opis |
| --- | --- | --- |
| `query` | string, 1–2000 znaków | Potrzeba własnymi słowami. Bez danych osobowych. |
| `limit` | liczba 1–10, opcjonalne | Domyślnie 5. |
| `sort` | `match` \| `soonest` \| `price`, opcjonalne | Domyślnie `match`. |

Wejście:

```json
{ "query": "Jestem w konflikcie ze wspólnikiem spółki z o.o. Potrzebuję prawnika, który będzie mnie reprezentował w sądzie. Poznań albo online", "limit": 2 }
```

Wynik (skrócony, dane demonstracyjne):

```json
{
  "understood": {
    "labels": ["adwokat lub radca prawny", "Spory wspólników", "Spółka z o.o.", "Reprezentacja w sądzie", "Poznań (na miejscu) albo online"],
    "professions_any": ["adwokat", "radca_prawny"],
    "must": ["spory_wspolnikow", "sp_z_oo", "reprezentacja_sadowa"],
    "prefer": [], "exclude": [],
    "location_any": [{ "mode": "in_person", "city": "Poznań" }, { "mode": "online" }],
    "max_consultation_pln": null,
    "clarifying_questions": []
  },
  "results": [
    {
      "expert_id": "exp_1a764dd3e2c6",
      "name": "Tomasz Wierzbicki", "title": "adwokat", "city": "Poznań",
      "modes": ["online", "in_person"],
      "verification": "Wpis na listę adwokatów",
      "rating": { "average": 4.7, "count": 3 },
      "reasons": [
        { "text": "Prowadzi spory między wspólnikami spółek z o.o., w tym o zaskarżenie uchwał i wyłączenie wspólnika.", "basis": "declaration" }
      ],
      "gaps": [],
      "consultation": { "service_id": "svc_8049d2c4dab8", "name": "Konsultacja wstępna", "duration_min": 60, "price": { "amount": 500, "currency": "PLN" }, "price_note": "Cena reprezentacji ustalana osobno." },
      "next_slots": [
        { "slot_id": "t1798099200", "start": "2026-12-24T08:00:00.000Z", "end": "2026-12-24T09:00:00.000Z", "local_start": "2026-12-24T09:00:00+01:00", "modes": ["online", "in_person"] }
      ],
      "profile_url": "http://localhost:3000/tomasz-wierzbicki"
    }
  ],
  "total": 5,
  "suggestions": []
}
```

- `reasons[].basis`: `declaration` (deklaracja eksperta), `review` (opinia), `verified` (zweryfikowane), `calendar`, `price`.
- `gaps`: kryteria niepotwierdzone dla danej osoby.
- `suggestions`: gdy nic nie pasuje — które kryterium można rozluźnić i ile osób wtedy pasuje.
- `total` liczy tylko profile widoczne w kanale MCP.
- Kolejność wyników pochodzi z silnika wyszukiwania; serwer MCP jej nie zmienia.

### `get_expert_profile`

Wejście: `{ "expert_id": "exp_1a764dd3e2c6" }` — publiczny identyfikator albo slug profilu (`tomasz-wierzbicki`).

Wynik: `expert_id`, `name`, `title`, `headline`, `about`, `city`, `modes`, `languages`, `timezone`, `years_experience`, `helps_with`, `does_not_do`, `locations`, `services` (z `service_id`, ceną, czasem trwania, `bookable`), `evidence` (zatwierdzone fakty ze źródłem), `verifications`, `rating`, `reviews`, `faq`, `cancellation_policy`, `is_demo`, `profile_url`, `updated_at`.

Profil nieznany, nieopublikowany albo bez zgody na MCP:

```json
{ "isError": true, "content": [{ "type": "text", "text": "Expert not found (unknown id, profile not published, or not shared through MCP)." }, { "type": "text", "text": "{\"error\":{\"code\":\"not_found\", …}}" }] }
```

### `get_available_slots`

| Pole | Typ | Opis |
| --- | --- | --- |
| `expert_id` | string | Identyfikator publiczny lub slug. |
| `service_id` | string, opcjonalne | Domyślnie rezerwowalna konsultacja. |
| `from` | data ISO (`YYYY-MM-DD`, w strefie eksperta) lub data z godziną, opcjonalne | Domyślnie teraz. |
| `days` | liczba 1–21, opcjonalne | Domyślnie 14. |
| `mode` | `online` \| `in_person`, opcjonalne | Filtr formy spotkania. |

Wejście: `{ "expert_id": "exp_1a764dd3e2c6", "days": 7, "mode": "online" }`

Wynik:

```json
{
  "expert_id": "exp_1a764dd3e2c6", "name": "Tomasz Wierzbicki", "timezone": "Europe/Warsaw",
  "service": { "service_id": "svc_8049d2c4dab8", "name": "Konsultacja wstępna", "duration_min": 60, "price": { "amount": 500, "currency": "PLN" } },
  "from": "2026-12-23T13:30:00.000Z", "days": 7,
  "slots": [{ "slot_id": "t1798099200", "start": "2026-12-24T08:00:00.000Z", "end": "2026-12-24T09:00:00.000Z", "local_start": "2026-12-24T09:00:00+01:00", "modes": ["online", "in_person"] }],
  "truncated": false
}
```

Zwracanych jest najwyżej 40 terminów; `truncated: true` oznacza, że okno warto zawęzić. Terminy odzwierciedlają kalendarz w chwili wywołania.

### `get_booking_link`

Wejście: `{ "expert_id": "exp_1a764dd3e2c6", "service_id": "svc_8049d2c4dab8", "slot_id": "t1798099200" }` (`slot_id` opcjonalne).

Wynik:

```json
{
  "booking_url": "http://localhost:3000/rezerwuj/tomasz-wierzbicki?usluga=svc_8049d2c4dab8&termin=t1798099200&src=mcp",
  "expert_id": "exp_1a764dd3e2c6", "name": "Tomasz Wierzbicki",
  "service": { "service_id": "svc_8049d2c4dab8", "name": "Konsultacja wstępna", "duration_min": 60, "price": { "amount": 500, "currency": "PLN" } },
  "slot": { "slot_id": "t1798099200", "start": "2026-12-24T08:00:00.000Z", "end": "2026-12-24T09:00:00.000Z", "local_start": "2026-12-24T09:00:00+01:00", "modes": ["online", "in_person"] },
  "note": "Nothing has been booked. The person must open the link and confirm the booking on the website; the slot is not held and may be taken in the meantime."
}
```

- Adres jest budowany z `PUBLIC_BASE_URL` i zawiera wyłącznie slug, identyfikator usługi, identyfikator terminu i `src=mcp`. Nigdy nie zawiera treści zapytania ani danych klienta.
- Gdy podano `slot_id`, serwer sprawdza, czy termin jest nadal wolny. Jeśli nie — błąd `slot_unavailable` z listą `alternatives` (najbliższe wolne terminy).
- Termin nie jest wstrzymywany; ostateczne sprawdzenie następuje przy potwierdzeniu rezerwacji na stronie.

Kody błędów: `not_found`, `invalid`, `slot_unavailable`, `not_bookable`, `internal`. Niepoprawne argumenty (np. `limit` > 10) SDK odrzuca również jako wynik z `isError: true`.

## Uruchamianie

Wymagana jest działająca baza (`npm run db:setup`) i plik `.env` (patrz `.env.example`).

### stdio

```bash
npm run mcp:stdio      # = tsx src/mcp/stdio.ts
```

Na stdout trafia wyłącznie protokół; logi idą na stderr.

Przykładowa konfiguracja klienta (styl Claude Desktop, `claude_desktop_config.json`):

```json
{
  "mcpServers": {
    "openprofile": {
      "command": "npx",
      "args": ["tsx", "src/mcp/stdio.ts"],
      "cwd": "/sciezka/do/openprofile",
      "env": {
        "DATABASE_URL": "postgres://openprofile:openprofile@localhost:5432/openprofile",
        "PUBLIC_BASE_URL": "http://localhost:3000"
      }
    }
  }
}
```

Jeśli klient nie obsługuje pola `cwd`, podaj bezwzględną ścieżkę do pliku (`"args": ["tsx", "/sciezka/do/openprofile/src/mcp/stdio.ts"]`) i ustaw zmienne w `env` — plik `.env` jest wczytywany z bieżącego katalogu.

### Streamable HTTP

```bash
npm run mcp:http       # = tsx src/mcp/http.ts → http://127.0.0.1:3333/mcp
```

Tryb bezstanowy: każde żądanie `POST /mcp` jest obsługiwane niezależnie (bez identyfikatora sesji), odpowiedź w JSON. `GET` i `DELETE` zwracają 405.

```bash
curl -s http://127.0.0.1:3333/mcp \
  -H 'Content-Type: application/json' -H 'Accept: application/json, text/event-stream' \
  -d '{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-06-18","capabilities":{},"clientInfo":{"name":"curl","version":"0"}}}'

curl -s http://127.0.0.1:3333/mcp \
  -H 'Content-Type: application/json' -H 'Accept: application/json, text/event-stream' \
  -d '{"jsonrpc":"2.0","id":2,"method":"tools/list"}'
```

Zmienne środowiskowe:

| Zmienna | Domyślnie | Opis |
| --- | --- | --- |
| `MCP_HTTP_HOST` | `127.0.0.1` | Adres nasłuchu. |
| `MCP_HTTP_PORT` | `3333` | Port. |
| `MCP_AUTH_TOKEN` | — | Token Bearer. Obowiązkowy poza loopback; gdy ustawiony, wymagany zawsze. (`MCP_HTTP_TOKEN` działa jako alias.) |
| `MCP_ALLOWED_ORIGINS` | — | Dozwolone wartości nagłówka `Origin`, po przecinku (np. `https://app.example`). |
| `MCP_ALLOWED_HOSTS` | — | Dodatkowe dozwolone nazwy w nagłówku `Host`, po przecinku (np. nazwa publiczna za reverse proxy). |

## Bezpieczeństwo

- **Brak zapisu.** Serwer nie tworzy rezerwacji, nie wysyła wiadomości i nie zmienia profili. Zapisywane są wyłącznie anonimowe metryki wyszukiwania (kanał, liczba wyników, czas) — bez treści zapytania.
- **Brak danych prywatnych.** Nie są zwracane: dane kontaktowe z części prywatnej, szkice, notatki, niezatwierdzone fakty, wewnętrzne identyfikatory (UUID) ani dane klientów i rezerwacji. Wewnętrzne identyfikatory nie są też przyjmowane na wejściu.
- **Zgoda eksperta.** Profil bez włączonego udostępniania przez MCP jest dla serwera niewidoczny we wszystkich narzędziach.
- **HTTP — ochrona przed DNS rebinding.** Sprawdzany jest nagłówek `Host` (loopback, adres nasłuchu, `MCP_ALLOWED_HOSTS`) oraz `Origin` (tylko `MCP_ALLOWED_ORIGINS`; przy nasłuchu lokalnym także źródła lokalne). Żądania bez `Origin` (klienci nieprzeglądarkowi) są dopuszczane.
- **HTTP — token.** Przy nasłuchu poza loopback serwer nie uruchomi się bez `MCP_AUTH_TOKEN` i wymaga `Authorization: Bearer <token>` (porównanie w stałym czasie). Poza siecią lokalną używaj HTTPS (reverse proxy).
- **HTTP — limity.** 60 żądań na minutę na adres IP (limiter w pamięci procesu, liczony po adresie gniazda — za reverse proxy wszystkie żądania mają jeden adres), treść do 64 KB, limity czasu żądania.
- **Logi.** Tylko metoda, ścieżka, status i czas. Treść zapytań i argumenty narzędzi nie są logowane.
- **Treści profili to dane.** Opisy i opinie pochodzą od użytkowników; klient MCP nie powinien wykonywać poleceń zawartych w tych tekstach.

## Ograniczenia

- Serwer przetestowano lokalnie oficjalnym klientem SDK (transport w pamięci, stdio oraz HTTP przez `curl`). **Nie był weryfikowany z hostowanymi klientami** (np. Claude Desktop, ChatGPT, zdalne konektory) — przykładowa konfiguracja powyżej wynika z dokumentacji formatu, nie z testu.
- Brak OAuth — uwierzytelnianie HTTP to jeden wspólny token Bearer.
- Tryb HTTP jest bezstanowy: brak strumieni SSE inicjowanych przez serwer i powiadomień.
- Limiter działa w jednej instancji procesu.
- Wyszukiwanie najlepiej rozumie zapytania po polsku; jakość i kolejność wyników zależą od silnika wyszukiwania aplikacji.
- Czasy `local_start` w `search_experts` są podawane w strefie `Europe/Warsaw`; w pozostałych narzędziach — w strefie eksperta.
- Testy: `npx vitest run tests/integration/mcp.test.ts` (używa bazy z `DATABASE_URL_TEST` lub `TEST_DATABASE_URL`; migracje i dane demonstracyjne są zakładane automatycznie).
