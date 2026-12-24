/** Co zrobić, gdy wdrożenie nie ma bazy — pokazywane na wersji pokazowej zamiast gołego błędu. */
export function dbProblem(): { title: string; steps: string[] } {
  const missing = !process.env.DATABASE_URL;
  return {
    title: missing ? "Aplikacja nie ma podłączonej bazy danych (brak zmiennej DATABASE_URL)." : "Aplikacja nie może połączyć się z bazą danych wskazaną w DATABASE_URL.",
    steps: missing
      ? [
          "W projekcie Railway kliknij „+ New” → „Database” → „PostgreSQL”.",
          "Otwórz usługę aplikacji → „Variables” → „New Variable”: nazwa DATABASE_URL, wartość ${{Postgres.DATABASE_URL}}.",
          "Zatwierdź zmiany („Deploy”). Po starcie aplikacja sama utworzy tabele i wgra profile pokazowe.",
        ]
      : [
          "Sprawdź w Railway, czy usługa PostgreSQL działa i jest w tym samym projekcie co aplikacja.",
          "W usłudze aplikacji → „Variables” ustaw DATABASE_URL na ${{Postgres.DATABASE_URL}} (nazwa „Postgres” musi zgadzać się z nazwą usługi bazy).",
          "Zatwierdź zmiany („Deploy”) i odśwież stronę.",
        ],
  };
}
