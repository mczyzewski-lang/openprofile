import { type Db, pool } from "../../lib/db";

export type AdSeed = {
  id: string; audience: "Uniwersalne" | "Prawo" | "Psychologia" | "Podatki" | "Pozostałe";
  benefit: string; format: string; hook: string; altHook: string; body: string; headline: string; visual: string;
  video?: { t: string; text: string }[];
};

export const AD_CTA = "Zarejestruj się";
export const AD_DESCRIPTION = "Bezpłatny profil w Open Profile";
export const adLink = (id: string) => `/dla-profesjonalistow?utm_source=meta&utm_medium=paid_social&utm_campaign=experts_pl&utm_content=${id}`;

/** Kreacje startowe. Nie obiecują leadów, pozycji w AI ani weryfikacji, której nie ma. */
export const AD_SEEDS: AdSeed[] = [
  { id: "A01", audience: "Uniwersalne", benefit: "Jeden link", format: "Obraz + wideo 15 s", hook: "„A ile to kosztuje i kiedy ma Pan czas?”", altHook: "Ile razy w tym tygodniu odpisałeś na pytanie o cenę i termin?",
    body: "Odpowiedz jednym linkiem. Dodaj ofertę, ceny i wolne terminy. Klient sam wybierze usługę oraz godzinę.", headline: "Jeden link zamiast kilku wiadomości", visual: "Rozmowa z pięcioma dymkami skraca się do jednego linku",
    video: [
      { t: "0–3 s", text: "Hook na ekranie: „A ile to kosztuje i kiedy ma Pan czas?” — dymek wiadomości pojawia się na telefonie." },
      { t: "3–8 s", text: "Sytuacja: pięć kolejnych dymków z ustalaniem ceny i godziny, licznik wiadomości rośnie." },
      { t: "8–12 s", text: "Nagranie produktu: ekspert wkleja jeden link, klient otwiera profil, wybiera usługę i godzinę." },
      { t: "12–15 s", text: "CTA: „Jeden link zamiast kilku wiadomości. Załóż bezpłatny profil.” + przycisk „Zarejestruj się”." },
    ] },
  { id: "A02", audience: "Uniwersalne", benefit: "Rezerwacje", format: "Wideo / obraz", hook: "Twoja strona może się kończyć rezerwacją.", altHook: "Klient przeczytał Twoją ofertę. Co może zrobić od razu?",
    body: "Pokaż, komu pomagasz, jak pracujesz i ile trwa spotkanie. Dodaj kalendarz, żeby klient od razu mógł wybrać termin.", headline: "Załóż bezpłatną stronę eksperta", visual: "Przewinięcie profilu do terminu i potwierdzenia" },
  { id: "A03", audience: "Uniwersalne", benefit: "Wyszukiwanie", format: "Obraz + wideo 15 s", hook: "Co wpisuje klient, który jeszcze nie zna Twojego nazwiska?", altHook: "Klient nie zna nazwy Twojej specjalizacji. Zna swoją sytuację.",
    body: "Zwykle potrafi opisać swoją sytuację. Uzupełnij profil o konkretne sprawy, w których pomagasz. AI w Open Profile wykorzysta te informacje przy dopasowaniu.", headline: "Daj się znaleźć po doświadczeniu", visual: "Zapytanie przechodzi w podświetlone fragmenty profilu",
    video: [
      { t: "0–3 s", text: "Hook: „Co wpisuje klient, który jeszcze nie zna Twojego nazwiska?” na tle pustego pola wyszukiwania." },
      { t: "3–8 s", text: "Sytuacja: w polu pojawia się opis sprawy zwykłymi słowami, bez nazwy specjalizacji." },
      { t: "8–12 s", text: "Nagranie produktu: rozpoznane warunki i wynik z podświetlonymi fragmentami profilu, które pasują do opisu." },
      { t: "12–15 s", text: "CTA: „Daj się znaleźć po doświadczeniu.” + przycisk „Zarejestruj się”." },
    ] },
  { id: "A04", audience: "Uniwersalne", benefit: "Kalendarz", format: "Obraz", hook: "„Środa o 16?” „A może piątek?”", altHook: "Ustalenie jednego terminu nie musi zajmować sześciu wiadomości.",
    body: "Ustaw godziny pracy i wyślij klientowi kalendarz. Może wybrać spośród aktualnie dostępnych terminów.", headline: "Mniej ustalania terminów", visual: "Dwa telefony, jeden wybór godziny" },
  { id: "A05", audience: "Uniwersalne", benefit: "Polecenia", format: "Obraz + wideo 15 s", hook: "Masz polecenie. Co klient zobaczy dalej?", altHook: "Ktoś Cię polecił. Dokąd trafi osoba, która wpisze Twoje nazwisko?",
    body: "Wyślij stronę, na której można poznać Twoje doświadczenie, sprawdzić ceny i umówić rozmowę. Link dodasz też do stopki maila.", headline: "Zamień polecenie w prostą drogę do spotkania", visual: "Wiadomość „Polecam Annę” i przejście na profil",
    video: [
      { t: "0–3 s", text: "Hook: wiadomość „Polecam Annę, pomogła nam” i napis „Masz polecenie. Co klient zobaczy dalej?”." },
      { t: "3–8 s", text: "Sytuacja: polecona osoba szuka informacji — brak cen, brak terminów, trzeba pisać." },
      { t: "8–12 s", text: "Nagranie produktu: kliknięcie w link z wiadomości, profil z doświadczeniem, cena konsultacji, wybór godziny." },
      { t: "12–15 s", text: "CTA: „Zamień polecenie w prostą drogę do spotkania.” + przycisk „Zarejestruj się”." },
    ] },
  { id: "A06", audience: "Uniwersalne", benefit: "Asystenci AI", format: "Obraz", hook: "Twój profil może być czytelny także dla asystentów AI.", altHook: "Ty decydujesz, czy aplikacje AI mogą wyszukać Twój publiczny profil.",
    body: "Opisz specjalizacje, usługi i dostępność. Jeśli włączysz udostępnianie, połączone z Open Profile aplikacje AI będą mogły wyszukać Twój publiczny profil.", headline: "Przygotuj profil do wyszukiwania przez AI", visual: "Widok zgody i przykładowe wyszukanie w podłączonym kliencie" },
  { id: "A07", audience: "Prawo", benefit: "Oferta", format: "Obraz", hook: "„Prawo gospodarcze” to dopiero początek.", altHook: "Klient nie szuka „prawa gospodarczego”. Szuka kogoś od swojego sporu.",
    body: "Pokaż, czy zajmujesz się sporami wspólników, negocjacjami lub reprezentacją w sądzie. Dodaj zakres konsultacji i sposób umawiania spotkań.", headline: "Pokaż, jakie sprawy prowadzisz", visual: "Ogólna etykieta rozwija się w trzy konkretne usługi" },
  { id: "A08", audience: "Prawo", benefit: "Rezerwacje", format: "Obraz", hook: "Co obejmuje pierwsza konsultacja w kancelarii?", altHook: "Ile trwa i ile kosztuje pierwsza rozmowa z Tobą?",
    body: "Opisz czas, cenę i zakres rozmowy. Klient może przeczytać szczegóły i wybrać dogodny termin przed pierwszym kontaktem.", headline: "Uporządkuj zapisy na konsultacje", visual: "Karta usługi i terminarz" },
  { id: "A09", audience: "Psychologia", benefit: "Oferta", format: "Obraz", hook: "Jak wygląda pierwsze spotkanie z Tobą?", altHook: "Osoba, która szuka wsparcia, chce najpierw wiedzieć, czego się spodziewać.",
    body: "Przedstaw swój sposób pracy, kwalifikacje, formę spotkań i zasady zapisów. Daj osobie szukającej specjalisty przestrzeń na spokojny wybór.", headline: "Pokaż, jak pracujesz", visual: "Portret, opis pierwszej sesji, termin" },
  { id: "A10", audience: "Psychologia", benefit: "Kalendarz", format: "Obraz", hook: "Przyjmujesz online i w gabinecie?", altHook: "Online we wtorki, gabinet w czwartki? Pokaż to w jednym miejscu.",
    body: "Rozdziel formy spotkań i pokaż wolne godziny dla każdej z nich. Udostępniaj jeden adres w swojej wizytówce i wiadomościach.", headline: "Jeden profil, dwie formy spotkań", visual: "Przełącznik online i gabinet" },
  { id: "A11", audience: "Podatki", benefit: "Wyszukiwanie", format: "Obraz", hook: "Klient opisuje dwa kraje. Ty rozpoznajesz swoją specjalizację.", altHook: "Rozliczasz klientów między Polską a innym krajem? Napisz to wprost.",
    body: "Wskaż jurysdykcje, języki i rodzaje rozliczeń, w których masz doświadczenie. Pomóż klientowi ocenić, czy warto umówić konsultację.", headline: "Pokaż zakres doradztwa", visual: "Wpis „Polska i Hiszpania” oraz pasująca usługa" },
  { id: "A12", audience: "Pozostałe", benefit: "Oferta", format: "Karuzela", hook: "Projekt całego domu czy konsultacja jednego pokoju?", altHook: "Nie każdy klient potrzebuje pełnego projektu. Pokaż, od czego można zacząć.",
    body: "Pokaż portfolio i rozdziel usługi według zakresu. Klient zobaczy, co może omówić na pierwszym spotkaniu.", headline: "Profil dla architekta wnętrz", visual: "Dwa zdjęcia wnętrz i karta konsultacji" },
  { id: "A13", audience: "Uniwersalne", benefit: "Start praktyki", format: "Obraz", hook: "Dopiero zaczynasz samodzielną praktykę?", altHook: "Pierwsi klienci zapytają o stronę. Możesz ją mieć dziś.",
    body: "Zacznij od strony z opisem, ofertą i kalendarzem. Podstawowy profil jest bezpłatny i możesz go aktualizować samodzielnie.", headline: "Twój pierwszy link zawodowy", visual: "Pusty formularz zmienia się w gotową stronę" },
  { id: "A14", audience: "Pozostałe", benefit: "Oferta", format: "Obraz", hook: "Co dokładnie obejmuje konsultacja dietetyczna?", altHook: "Pierwsza wizyta i kontrolna to dwie różne usługi. Pokaż różnicę.",
    body: "Pokaż różnice między pierwszą wizytą a spotkaniem kontrolnym. Dodaj czas, cenę i terminy dla każdej usługi.", headline: "Dwie usługi, jeden kalendarz", visual: "Porównanie dwóch kart z cenami" },
];

/** Wprowadza kreacje startowe. Nie nadpisuje statusów i notatek zespołu. */
export async function seedAds(db: Db = pool()): Promise<void> {
  for (const [i, a] of AD_SEEDS.entries()) {
    await db.query(
      `INSERT INTO ad_creatives (id, audience, benefit, format, hook, alt_hook, body, headline, description, cta, visual, video_script, position)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13)
       ON CONFLICT (id) DO UPDATE SET audience = EXCLUDED.audience, benefit = EXCLUDED.benefit, format = EXCLUDED.format, hook = EXCLUDED.hook, alt_hook = EXCLUDED.alt_hook,
         body = EXCLUDED.body, headline = EXCLUDED.headline, description = EXCLUDED.description, cta = EXCLUDED.cta, visual = EXCLUDED.visual, video_script = EXCLUDED.video_script, position = EXCLUDED.position`,
      [a.id, a.audience, a.benefit, a.format, a.hook, a.altHook, a.body, a.headline, AD_DESCRIPTION, AD_CTA, a.visual, a.video ? JSON.stringify(a.video) : null, i]);
  }
}
