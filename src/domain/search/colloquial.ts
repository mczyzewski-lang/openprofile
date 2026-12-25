/**
 * Język potoczny: sformułowania, którymi ludzie opisują problem, nie znając nazwy specjalizacji ani zawodu.
 * Wzorce działają na tekście znormalizowanym (małe litery, bez znaków diakrytycznych).
 */

/** Dodatkowe wzorce istniejących cech (klucz cechy → wzorce). */
export const COLLOQUIAL_TAG_PATTERNS: Record<string, string[]> = {
  spory_wspolnikow: ["wspolni\\w*[^.;]{0,30}(okrad\\w*|oszuk\\w*|blokuj\\w*|wyprowadza\\w*|nie dopuszcza\\w*)"],
  prawo_pracy: ["zwolni\\w*", "\\bszef\\w*", "nadgodzin\\w*", "dyscyplinark\\w*", "nie wyplac\\w*[^.;]{0,20}(pensj\\w*|wynagrodzen\\w*)"],
  prawo_rodzinne: ["\\b(maz|zona|meza|zony|mezem|partner|partnerka)\\b[^.;]{0,30}(nie placi|kontakt\\w*|dzie\\w*)", "kontakt\\w* z dzie\\w*", "wladz\\w* rodzicielsk\\w*"],
  windykacja: ["nie (za)?placi\\w*[^.;]{0,25}faktur\\w*", "zalega\\w* z (platnosc\\w*|zaplat\\w*)", "kontrahent\\w* nie placi"],
  prawo_nieruchomosci: ["deweloper\\w*", "wspolnot\\w* mieszkaniow\\w*", "eksmisj\\w*", "najemc\\w*"],
  prawo_karne: ["spraw\\w* karn\\w*", "karnist\\w*", "policj\\w*", "podejrzan\\w*", "zatrzyman\\w*", "areszt\\w*"],
  wlasnosc_intelektualna: ["podrobi\\w*", "\\blogo\\b", "plagiat\\w*", "skopiowa\\w*[^.;]{0,20}(zdjec\\w*|tekst\\w*|stron\\w*|projekt\\w*)"],
  wypalenie_zawodowe: ["wypali\\w*", "nie mam sily do pracy"],
  lek_i_stres: ["atak\\w* paniki", "panik\\w*", "nie moge spac", "bezsennosc\\w*", "boje sie", "\\bboi sie\\b", "martwi\\w* sie"],
  depresja: ["nic mnie nie cieszy", "nie daje rady", "brak\\w* (sil|energii|motywacji)", "ciagle (jestem )?zmeczon\\w*", "smut\\w*"],
  dzieci_i_mlodziez: ["\\b(syn|corka|dziecko)\\b[^.;]{0,30}(szkol\\w*|boi|nie chce|zamkn\\w*)"],
  zmiana_rezydencji_podatkowej: ["wyjezdzam[^.;]{0,30}na stale", "wyjazd\\w*[^.;]{0,20}na stale", "emigr\\w*", "przeprowadz\\w*[^.;]{0,25}do (portugalii|wloch|holandii|dubaju|anglii)"],
  kontrola_podatkowa: ["urzed\\w* skarbow\\w*", "urzad\\w* skarbow\\w*", "\\bkontrol\\w*", "pism\\w* z (us|urzedu)"],
  rehabilitacja_pooperacyjna: ["wiezad\\w*", "po zerwaniu", "po zabiegu", "po zlamaniu", "artroskopi\\w*"],
  bol_kregoslupa: ["plec\\w* bol\\w*", "bol\\w* (plec\\w*|kark\\w*|szyj\\w*|ledzw\\w*)", "rwa kulszow\\w*", "dyskopati\\w*"],
  fizjoterapia_sportowa: ["sportow\\w*"],
  automatyzacje: ["automatyz\\w*", "zautomatyz\\w*"],
  redukcja_masy: ["schud\\w*", "odchudz\\w*", "zrzuc\\w* (kilogram\\w*|wag\\w*|kilo)"],
  opoznienie_mowy: ["(jeszcze )?nie mowi\\b", "malo mowi"],
  refinansowanie: ["kredyt\\w*[^.;]{0,20}do innego banku"],
  zmiana_kariery: ["co dalej z karier\\w*", "zmieni\\w* (prace|zawod|branze)", "rozmow\\w* (o prace|rekrutacyjn\\w*)"],
  wycena_nieruchomosci: ["ile jest wart\\w*"],
};

/**
 * Opisy problemu, które wskazują branżę, choć zawód nie pada wprost.
 * Stosowane tylko, gdy opis nie nazywa zawodu. Kolejność ma znaczenie: pierwsze trafienie wygrywa, ogólne wzorce są na końcu.
 * Powstałe kryterium jest widoczne i można je usunąć jednym kliknięciem.
 */
export const PROFESSION_HINTS: { professions: string[]; patterns: string[] }[] = [
  { professions: ["behawiorysta"], patterns: ["\\b(pies|psa|psem|psy|psu|kot|kota|kotem|koty)\\b", "szczenia\\w*", "kuwet\\w*"] },
  { professions: ["logopeda"], patterns: ["wymow\\w*", "seplen\\w*", "jaka\\w* sie", "jakani\\w*", "(jeszcze )?nie mowi\\b"] },
  { professions: ["mediator"], patterns: ["dogadac sie bez sadu", "bez sadu", "polubown\\w*"] },
  { professions: ["rzeczoznawca"], patterns: ["ile jest wart\\w*", "wycen\\w*", "operat\\w*"] },
  { professions: ["doradca_kredytowy"], patterns: ["kredyt\\w*", "zdolnosc\\w* kredytow\\w*"] },
  { professions: ["doradca_podatkowy"], patterns: ["podatk\\w*", "\\bpit\\w*", "\\bcit\\b", "ryczalt\\w*", "liniow\\w*", "kryptowalut\\w*", "urzed\\w* skarbow\\w*", "urzad\\w* skarbow\\w*", "skarbowk\\w*"] },
  { professions: ["ksiegowy"], patterns: ["\\bjdg\\b", "jednoosobow\\w* dzialalnosc\\w*", "ksiegowosc\\w*"] },
  { professions: ["architekt_wnetrz"], patterns: ["urzadza\\w*", "wnetrz\\w*", "remont\\w*[^.;]{0,20}(kuchni|lazienki|mieszkan\\w*|salon\\w*)", "aranzac\\w*"] },
  { professions: ["fizjoterapeuta"], patterns: ["rehabilitac\\w*", "kregoslup\\w*", "wiezad\\w*", "\\bbol\\w* (mnie )?(kolan\\w*|bark\\w*|bioder\\w*|biodr\\w*|nadgarst\\w*|stop\\w*|lokie\\w*|plec\\w*)"] },
  { professions: ["dietetyk"], patterns: ["\\bdiet\\w*", "jadlospis\\w*", "insulinoopornosc\\w*", "odzywia\\w*", "schud\\w*", "odchudz\\w*"] },
  { professions: ["trener_personalny"], patterns: ["cwicz\\w*", "silowni\\w*", "maraton\\w*", "trening\\w*", "wroc\\w* do formy"] },
  { professions: ["specjalista_marketingu"], patterns: ["reklam\\w*", "facebook\\w*", "instagram\\w*", "google ads", "\\bseo\\b", "social medi\\w*"] },
  { professions: ["konsultant_it"], patterns: ["automatyz\\w*", "zautomatyz\\w*", "wdroz\\w* (crm|system\\w*)", "aplikacj\\w*", "sklep\\w* internetow\\w*"] },
  { professions: ["doradca_zawodowy", "coach"], patterns: ["karier\\w*", "zmieni\\w* (prace|zawod|branze)", "\\bcv\\b", "rozmow\\w* (kwalifikacyjn\\w*|o prace|rekrutacyjn\\w*)"] },
  { professions: ["korepetytor"], patterns: ["\\bmatm\\w*", "matur\\w*", "egzamin\\w* osmoklasist\\w*", "lekcj\\w* z (matematyki|angielskiego|fizyki|chemii)"] },
  { professions: ["konsultant_biznesowy"], patterns: ["firm\\w+ (przestal\\w* rosnac|stoi w miejscu|nie rosnie)", "rozwoj\\w* firm\\w*", "skalowa\\w*", "spojrz\\w* z boku", "biznesplan\\w*"] },
  { professions: ["psycholog", "psychoterapeuta"], patterns: ["terapi\\w*", "nie radze sobie", "nie daje rady", "nic mnie nie cieszy", "atak\\w* paniki", "panik\\w*", "wypali\\w*", "wypalen\\w*", "depresj\\w*", "nie moge spac", "bezsennosc\\w*", "stres\\w*", "\\badhd\\b", "samotn\\w*", "boi sie", "boje sie", "\\blek(i|u|iem|ow|ami)?\\b"] },
  { professions: ["adwokat", "radca_prawny"], patterns: ["wspolni\\w*", "zwolni\\w*", "rozwod\\w*", "rozwie\\w*", "aliment\\w*", "faktur\\w*", "deweloper\\w*", "policj\\w*", "podejrzan\\w*", "podrobi\\w*", "plagiat\\w*", "\\bsad\\w*", "pozw\\w*", "umow\\w*", "spadk\\w*", "testament\\w*", "odszkodowan\\w*", "mobbing\\w*"] },
];

/** Rdzenie nazw zawodów do poprawiania pojedynczej literówki. */
export const PROFESSION_STEMS = ["psycholog", "psycholoz", "psychoterapeut", "adwokat", "prawnik", "prawnic", "ksiegow", "dietetyk", "dietetycz", "fizjoterapeut", "logoped", "mediator", "korepetyc", "rzeczoznawc", "behawioryst", "rehabilitant", "architekt", "projektant"];
