/**
 * Leksykon domenowy: branże, zawody, cechy (tagi) i ich synonimy.
 * Wzorce działają na tekście znormalizowanym (małe litery, bez znaków diakrytycznych) — patrz text.normalize().
 * Ten sam słownik służy do interpretacji zapytań oraz do proponowania faktów z odpowiedzi eksperta.
 */

import { COLLOQUIAL_TAG_PATTERNS } from "./colloquial";

export type CategoryDef = {
  key: string;
  slug: string;
  name: string;
  icon: string;
  main: boolean;
  requiresVerification?: boolean;
};

export const CATEGORIES: CategoryDef[] = [
  { key: "psychologia", slug: "psycholodzy-i-psychoterapeuci", name: "Psychologowie i psychoterapeuci", icon: "brain", main: true },
  { key: "prawo", slug: "prawnicy", name: "Prawnicy", icon: "scale", main: true, requiresVerification: true },
  { key: "podatki", slug: "doradcy-podatkowi", name: "Doradcy podatkowi", icon: "landmark", main: true, requiresVerification: true },
  { key: "ksiegowosc", slug: "ksiegowi", name: "Księgowi", icon: "calculator", main: true },
  { key: "dietetyka", slug: "dietetycy", name: "Dietetycy", icon: "apple", main: true },
  { key: "fizjoterapia", slug: "fizjoterapeuci", name: "Fizjoterapeuci", icon: "activity", main: true, requiresVerification: true },
  { key: "mediacje", slug: "mediatorzy", name: "Mediatorzy", icon: "handshake", main: true },
  { key: "wnetrza", slug: "architekci-wnetrz", name: "Architekci wnętrz", icon: "sofa", main: true },
  { key: "kredyty", slug: "doradcy-kredytowi", name: "Doradcy kredytowi", icon: "home", main: true },
  { key: "logopedia", slug: "logopedzi", name: "Logopedzi", icon: "message", main: true },
  { key: "trening", slug: "trenerzy-personalni", name: "Trenerzy personalni", icon: "dumbbell", main: true },
  { key: "biznes", slug: "konsultanci-biznesowi", name: "Konsultanci biznesowi", icon: "briefcase", main: true },
  { key: "marketing", slug: "marketing", name: "Marketing", icon: "megaphone", main: false },
  { key: "it", slug: "it-i-automatyzacje", name: "IT i automatyzacje", icon: "cpu", main: false },
  { key: "korepetycje", slug: "korepetycje", name: "Korepetycje", icon: "book", main: false },
  { key: "kariera", slug: "doradztwo-zawodowe", name: "Doradztwo zawodowe", icon: "compass", main: false },
  { key: "rzeczoznawstwo", slug: "rzeczoznawstwo", name: "Rzeczoznawstwo", icon: "ruler", main: false },
  { key: "coaching", slug: "coaching", name: "Coaching", icon: "target", main: false },
  { key: "behawiorystyka", slug: "behawiorystyka", name: "Behawiorystyka", icon: "paw", main: false },
];

export type ProfessionDef = {
  key: string;
  category: string;
  name: string;
  plural: string;
  /** Wzorce jednoznacznie wskazujące ten zawód. */
  patterns: string[];
};

export const PROFESSIONS: ProfessionDef[] = [
  { key: "psycholog", category: "psychologia", name: "psycholog", plural: "Psychologowie", patterns: ["psycholo\\w*"] },
  { key: "psychoterapeuta", category: "psychologia", name: "psychoterapeuta", plural: "Psychoterapeuci", patterns: ["psychoterap\\w*", "terapeut\\w*"] },
  { key: "adwokat", category: "prawo", name: "adwokat", plural: "Adwokaci", patterns: ["adwoka\\w*"] },
  { key: "radca_prawny", category: "prawo", name: "radca prawny", plural: "Radcowie prawni", patterns: ["radc\\w* prawn\\w*", "radczyn\\w* prawn\\w*", "radc(a|y|e|ow|om|ami)\\b"] },
  { key: "doradca_podatkowy", category: "podatki", name: "doradca podatkowy", plural: "Doradcy podatkowi", patterns: ["dorad\\w* podatkow\\w*", "doradztw\\w* podatkow\\w*"] },
  { key: "ksiegowy", category: "ksiegowosc", name: "księgowy", plural: "Księgowi", patterns: ["ksiegow\\w*", "biur\\w* rachunkow\\w*"] },
  { key: "dietetyk", category: "dietetyka", name: "dietetyk", plural: "Dietetycy", patterns: ["dietety\\w*"] },
  { key: "fizjoterapeuta", category: "fizjoterapia", name: "fizjoterapeuta", plural: "Fizjoterapeuci", patterns: ["fizjoterap\\w*", "rehabilitant\\w*", "\\bfizjo\\b"] },
  { key: "mediator", category: "mediacje", name: "mediator", plural: "Mediatorzy", patterns: ["mediator\\w*", "mediacj\\w*"] },
  { key: "architekt_wnetrz", category: "wnetrza", name: "architekt wnętrz", plural: "Architekci wnętrz", patterns: ["architekt\\w* wnetrz", "projektant\\w* wnetrz"] },
  { key: "doradca_kredytowy", category: "kredyty", name: "doradca kredytowy", plural: "Doradcy kredytowi", patterns: ["dorad\\w* kredytow\\w*", "ekspert\\w* kredytow\\w*", "posrednik\\w* kredytow\\w*"] },
  { key: "logopeda", category: "logopedia", name: "logopeda", plural: "Logopedzi", patterns: ["logoped\\w*", "neurologoped\\w*"] },
  { key: "trener_personalny", category: "trening", name: "trener personalny", plural: "Trenerzy personalni", patterns: ["trener\\w* personaln\\w*", "trener\\w*"] },
  { key: "konsultant_biznesowy", category: "biznes", name: "konsultant biznesowy", plural: "Konsultanci biznesowi", patterns: ["konsultant\\w* biznesow\\w*", "dorad\\w* biznesow\\w*", "doradztw\\w* biznesow\\w*"] },
  { key: "specjalista_marketingu", category: "marketing", name: "specjalista ds. marketingu", plural: "Specjaliści ds. marketingu", patterns: ["marketingow\\w*", "specjalist\\w* (ds\\.? )?marketing\\w*"] },
  { key: "konsultant_it", category: "it", name: "konsultant IT", plural: "Konsultanci IT", patterns: ["konsultant\\w* it\\b", "programist\\w*", "informaty\\w*"] },
  { key: "korepetytor", category: "korepetycje", name: "korepetytor", plural: "Korepetytorzy", patterns: ["korepety\\w*"] },
  { key: "doradca_zawodowy", category: "kariera", name: "doradca zawodowy", plural: "Doradcy zawodowi", patterns: ["dorad\\w* zawodow\\w*", "dorad\\w* karier\\w*", "doradztw\\w* zawodow\\w*"] },
  { key: "rzeczoznawca", category: "rzeczoznawstwo", name: "rzeczoznawca", plural: "Rzeczoznawcy", patterns: ["rzeczoznaw\\w*"] },
  { key: "coach", category: "coaching", name: "coach", plural: "Coachowie", patterns: ["coach\\w*"] },
  { key: "behawiorysta", category: "behawiorystyka", name: "behawiorysta", plural: "Behawioryści", patterns: ["behawioryst\\w*"] },
];

/** Określenia ogólne obejmujące kilka zawodów (alternatywa). */
export const PROFESSION_GROUPS: { professions: string[]; patterns: string[] }[] = [
  { professions: ["adwokat", "radca_prawny"], patterns: ["prawni(k|cz)\\w*", "kancelari\\w*", "mecenas\\w*"] },
];

export type TagDef = {
  key: string;
  /** Etykieta kryterium widoczna dla szukającego. */
  label: string;
  /** Sformułowanie w „Do potwierdzenia — …”. */
  gap: string;
  area: string;
  patterns: string[];
  /** Dopasowany fragment jest „zużywany”, aby nie uruchomił innych reguł (np. zawodu albo budżetu). */
  consume?: boolean;
};

const t = (key: string, area: string, label: string, gap: string, patterns: string[], consume = false): TagDef => ({
  key, area, label, gap, patterns, consume,
});

export const TAGS: TagDef[] = [
  // ── Prawo
  t("stala_wspolpraca_doradca_podatkowy", "prawo", "Stała współpraca z doradcą podatkowym", "stała współpraca z doradcą podatkowym", [
    "(wspolprac\\w*|na stale)[^.;]{0,45}dorad\\w* podatkow\\w*",
    "dorad\\w* podatkow\\w*[^.;]{0,30}(wspolprac\\w*|na stale)",
    "stal\\w+ dorad\\w*( podatkow\\w*)?",
  ], true),
  t("spor_powyzej_1mln_pln", "prawo", "Spory powyżej 1 mln zł", "doświadczenie w sporach powyżej 1 mln zł", [
    "(powyzej|ponad|przekracza\\w*|wiecej niz|od)\\s+(1\\s*)?(milion\\w*|mln|1[ .]?000[ .]?000)(\\s*(zl\\w*|pln))?",
    "(wielo)?milionow\\w+ (spor\\w*|roszczen\\w*)",
    "spor\\w*[^.;]{0,25}(milion\\w*|mln)(\\s*(zl\\w*|pln))?",
  ], true),
  t("spory_wspolnikow", "prawo", "Spory wspólników", "prowadzenie sporów między wspólnikami", [
    "(spor\\w*|konflik\\w*|klotni\\w*)[^.;]{0,40}wspolni\\w*",
    "wspolni\\w*[^.;]{0,40}(spor\\w*|konflik\\w*)",
    "spor\\w* korporacyjn\\w*",
  ]),
  t("sp_z_oo", "prawo", "Spółka z o.o.", "sprawy spółek z o.o.", ["spol\\w* z o\\.? ?o\\.?", "sp\\. ?z ?o\\. ?o\\.?", "z o\\.o\\."]),
  t("reprezentacja_sadowa", "prawo", "Reprezentacja w sądzie", "reprezentacja przed sądem", [
    "reprezent\\w*[^.;]{0,30}(sad\\w*|proces\\w*)",
    "(przed|w) sadem?[^.;]{0,20}reprezent\\w*",
    "pelnomocni\\w* procesow\\w*",
    "zastepstw\\w* procesow\\w*",
    "prowadz\\w* (proces\\w*|spraw\\w* sadow\\w*)",
    "\\b(pozwac|pozwu|pozew|pozwie)\\b",
  ]),
  t("negocjacje_ugodowe", "prawo", "Negocjacje i ugody", "prowadzenie negocjacji ugodowych", ["negocjac\\w*", "ugod\\w*"]),
  t("prawo_rodzinne", "prawo", "Prawo rodzinne", "sprawy rodzinne", ["rozwod\\w*", "rozwie\\w*", "aliment\\w*", "opiek\\w* nad dzie\\w*", "podzial\\w* majatk\\w*", "prawo rodzinn\\w*"]),
  t("prawo_pracy", "prawo", "Prawo pracy", "sprawy pracownicze", ["prawo pracy", "zwolnien\\w* z pracy", "wypowiedzen\\w*[^.;]{0,15}prac\\w*", "mobbing\\w*", "pracodawc\\w*"]),
  t("umowy_handlowe", "prawo", "Umowy handlowe", "przygotowanie i negocjowanie umów", ["umow\\w* (handlow\\w*|b2b|o wspolprac\\w*|inwestycyjn\\w*)", "kontrakt\\w*", "przejrze\\w* umow\\w*", "sprawdz\\w* umow\\w*"]),
  t("prawo_nieruchomosci", "prawo", "Prawo nieruchomości", "sprawy dotyczące nieruchomości", ["umow\\w* deweloper\\w*", "ksieg\\w* wieczyst\\w*", "zasiedzen\\w*", "sluzebnosc\\w*", "prawo nieruchomosci", "spor\\w* z deweloper\\w*"]),
  t("prawo_karne", "prawo", "Prawo karne", "obrona w sprawach karnych", ["prawo karn\\w*", "oskarz\\w*", "obronc\\w*", "prokuratur\\w*", "zarzut\\w*"]),
  t("windykacja", "prawo", "Odzyskiwanie należności", "dochodzenie należności", ["windykac\\w*", "niezaplacon\\w* faktur\\w*", "dluznik\\w*", "odzyska\\w* (naleznosc\\w*|pieniad\\w*|dlug\\w*)"]),
  t("wlasnosc_intelektualna", "prawo", "Własność intelektualna", "sprawy własności intelektualnej", ["znak\\w* towarow\\w*", "praw\\w* autorsk\\w*", "wlasnosc\\w* intelektualn\\w*", "patent\\w*"]),

  // ── Psychologia
  t("praca_z_przedsiebiorcami", "psychologia", "Praca z przedsiębiorcami", "doświadczenie w pracy z przedsiębiorcami", ["przedsiebior\\w*", "founder\\w*", "osob\\w* prowadzac\\w* firm\\w*", "wlasciciel\\w* firm\\w*"]),
  t("adhd_doroslych", "psychologia", "ADHD u dorosłych", "doświadczenie w pracy z osobami z ADHD", ["\\badhd\\b", "\\badd\\b"]),
  t("wypalenie_zawodowe", "psychologia", "Wypalenie zawodowe", "praca z wypaleniem zawodowym", ["wypalen\\w*", "przepracowan\\w*"]),
  t("terapia_par", "psychologia", "Terapia par", "prowadzenie terapii par", ["terapi\\w* (par\\b|pary|malzensk\\w*)", "kryzys\\w* w zwiazk\\w*"]),
  t("lek_i_stres", "psychologia", "Lęk i stres", "praca z lękiem i stresem", ["\\blek(i|u|iem|ow|ami)?\\b", "napad\\w* paniki", "stres\\w*", "niepok\\w*"]),
  t("depresja", "psychologia", "Obniżony nastrój", "praca z obniżonym nastrojem", ["depresj\\w*", "obnizon\\w* nastr\\w*"]),
  t("terapia_cbt", "psychologia", "Nurt poznawczo-behawioralny", "praca w nurcie poznawczo-behawioralnym", ["poznawczo.?behawioraln\\w*", "\\bcbt\\b"]),
  t("dzieci_i_mlodziez", "psychologia", "Dzieci i młodzież", "praca z dziećmi i młodzieżą", ["nastolat\\w*", "mlodziez\\w*", "psycholog\\w* dzieciec\\w*", "dla (dziecka|syna|corki)"]),
  t("zaloba_i_kryzys", "psychologia", "Żałoba i kryzys", "wsparcie w żałobie i kryzysie", ["zalob\\w*", "strat\\w* blisk\\w*", "kryzys\\w* zyciow\\w*"]),

  // ── Podatki
  t("zmiana_rezydencji_podatkowej", "podatki", "Zmiana rezydencji podatkowej", "doświadczenie w zmianie rezydencji podatkowej", ["rezyden\\w*", "exit tax", "wyprowadz\\w*[^.;]{0,25}(za granic\\w*|z polski)", "przeprowadz\\w*[^.;]{0,25}(za granic\\w*|do hiszpanii|do niemiec)"]),
  t("jurysdykcja_hiszpania", "podatki", "Polska i Hiszpania", "rozliczenia polsko-hiszpańskie", ["hiszpan\\w*"]),
  t("jurysdykcja_niemcy", "podatki", "Polska i Niemcy", "rozliczenia polsko-niemieckie", ["\\bniemc\\w*", "\\bniemiec\\b", "\\bniemczech\\b", "w niemieck\\w*"]),
  t("wlasciciele_spolek", "podatki", "Właściciele spółek", "obsługa właścicieli spółek", ["wlasciciel\\w* spol\\w*", "dywidend\\w*", "udzialow\\w*"]),
  t("podatki_miedzynarodowe", "podatki", "Podatki międzynarodowe", "rozliczenia międzynarodowe", ["podwojn\\w* opodatkowan\\w*", "podatk\\w* miedzynarodow\\w*", "dwa kraje", "dwoch krajach", "dochod\\w* z zagranicy", "zagraniczn\\w* dochod\\w*"]),
  t("vat", "podatki", "VAT", "sprawy VAT", ["\\bvat\\w*"]),
  t("ulgi_podatkowe", "podatki", "Ulgi podatkowe", "ulgi i preferencje podatkowe", ["ip box", "ulg\\w* (b\\+r|badawcz\\w*|podatkow\\w*)", "estonsk\\w* cit"]),
  t("kontrola_podatkowa", "podatki", "Kontrola podatkowa", "reprezentacja w kontroli podatkowej", ["kontrol\\w* (podatkow\\w*|skarbow\\w*)", "czynnosci sprawdzajac\\w*", "spor\\w* z urzed\\w* skarbow\\w*"]),
  t("kryptowaluty", "podatki", "Kryptowaluty", "rozliczanie kryptowalut", ["kryptowalut\\w*", "\\bkrypto\\b", "bitcoin\\w*"]),

  // ── Księgowość
  t("ksiegowosc_jdg", "ksiegowosc", "Jednoosobowa działalność", "obsługa jednoosobowych działalności", ["\\bjdg\\b", "jednoosobow\\w* dzialalnosc\\w*", "ryczalt\\w*", "\\bkpir\\b"]),
  t("ksiegowosc_spolek", "ksiegowosc", "Pełna księgowość spółek", "prowadzenie pełnej księgowości", ["peln\\w* ksiegowosc\\w*", "ksiegowosc\\w* spol\\w*", "ksieg\\w* rachunkow\\w*", "spol\\w* z o\\.? ?o\\.?"]),
  t("kadry_place", "ksiegowosc", "Kadry i płace", "obsługa kadr i płac", ["kadr\\w*", "\\bplac(e|ami|ach)\\b", "\\bzus\\w*"]),
  t("ksiegowosc_ecommerce", "ksiegowosc", "E-commerce", "obsługa sklepów internetowych", ["e-?commerce", "sklep\\w* internetow\\w*", "sprzedaz\\w* (online|w internecie)"]),

  // ── Dietetyka
  t("dietetyka_kliniczna", "dietetyka", "Dietetyka kliniczna", "doświadczenie w dietetyce klinicznej", ["insulinoopornosc\\w*", "cukrzyc\\w*", "hashimoto", "tarczyc\\w*", "\\bibs\\b", "jelit\\w*"]),
  t("redukcja_masy", "dietetyka", "Redukcja masy ciała", "prowadzenie redukcji masy ciała", ["schudn\\w*", "odchudz\\w*", "redukcj\\w* (wagi|masy)", "nadwag\\w*"]),
  t("dieta_sportowa", "dietetyka", "Żywienie w sporcie", "żywienie osób aktywnych", ["diet\\w* (sportow\\w*|dla sportowc\\w*|biegacz\\w*)", "zywien\\w* w sporcie", "trenuj\\w*"]),
  t("dieta_roslinna", "dietetyka", "Dieta roślinna", "prowadzenie diet roślinnych", ["wegan\\w*", "wegetarian\\w*", "roslinn\\w*"]),

  // ── Fizjoterapia
  t("bol_kregoslupa", "fizjoterapia", "Ból kręgosłupa", "praca z bólem kręgosłupa", ["kregoslup\\w*", "bol\\w* plecow", "ledzwi\\w*", "rw\\w* kulszow\\w*", "dyskopat\\w*"]),
  t("rehabilitacja_pooperacyjna", "fizjoterapia", "Rehabilitacja po operacji", "rehabilitacja pooperacyjna", ["po operacji", "pooperacyjn\\w*", "rekonstrukcj\\w*", "endoprotez\\w*"]),
  t("fizjoterapia_sportowa", "fizjoterapia", "Urazy sportowe", "praca z urazami sportowymi", ["kontuzj\\w*", "uraz\\w*", "biegacz\\w*", "skrecen\\w*"]),
  t("fizjoterapia_uroginekologiczna", "fizjoterapia", "Fizjoterapia uroginekologiczna", "fizjoterapia uroginekologiczna", ["uroginekolog\\w*", "dn\\w* miednicy", "po porodzie"]),

  // ── Mediacje
  t("mediacje_gospodarcze", "mediacje", "Mediacje gospodarcze", "prowadzenie mediacji gospodarczych", ["gospodarcz\\w*", "biznes\\w*", "wspolni\\w*", "kontrahent\\w*", "\\bfirm\\w*"]),
  t("mediacje_rodzinne", "mediacje", "Mediacje rodzinne", "prowadzenie mediacji rodzinnych", ["rodzinn\\w*", "rozwod\\w*", "rodzic\\w*", "opiek\\w* nad dzie\\w*"]),

  // ── Wnętrza
  t("projekt_mieszkania", "wnetrza", "Projekt mieszkania", "projektowanie mieszkań", ["mieszkan\\w*", "apartament\\w*"]),
  t("projekt_domu", "wnetrza", "Projekt domu", "projektowanie domów", ["\\bdom(u|em|y|ow)?\\b", "calego domu", "caly dom"]),
  t("konsultacja_wnetrz", "wnetrza", "Konsultacja jednego pomieszczenia", "konsultacje pojedynczych pomieszczeń", ["jed\\w+ poko\\w*", "konsultacj\\w*[^.;]{0,20}(poko\\w*|pomieszczen\\w*)", "salon\\w*", "kuchni\\w*", "lazienk\\w*"]),
  t("male_metraze", "wnetrza", "Małe metraże", "projektowanie małych metraży", ["kawalerk\\w*", "mal\\w+ metraz\\w*", "male mieszkan\\w*"]),

  // ── Kredyty
  t("kredyt_hipoteczny", "kredyty", "Kredyt hipoteczny", "pośrednictwo przy kredytach hipotecznych", ["kredyt\\w* hipoteczn\\w*", "kredyt\\w* na (mieszkan\\w*|dom\\w*)", "hipotek\\w*"]),
  t("kredyt_firmowy", "kredyty", "Finansowanie firmy", "finansowanie dla firm", ["kredyt\\w* (dla firm\\w*|firmow\\w*|obrotow\\w*|inwestycyjn\\w*)", "leasing\\w*"]),
  t("refinansowanie", "kredyty", "Refinansowanie", "refinansowanie kredytów", ["refinansow\\w*", "nadplat\\w*", "przenies\\w* kredyt\\w*"]),

  // ── Logopedia
  t("opoznienie_mowy", "logopedia", "Opóźniony rozwój mowy", "praca z opóźnionym rozwojem mowy", ["opozn\\w* (rozwoj\\w* )?mow\\w*", "nie mowi", "pozno mowi", "malo mowi"]),
  t("wady_wymowy", "logopedia", "Wady wymowy", "korekta wad wymowy", ["sepleni\\w*", "wad\\w* wymow\\w*", "reran\\w*", "rotacyzm\\w*", "gloski"]),
  t("jakanie", "logopedia", "Jąkanie", "terapia jąkania", ["\\bjaka\\w*"]),
  t("emisja_glosu", "logopedia", "Emisja głosu i dykcja", "praca nad emisją głosu", ["emisj\\w* glosu", "dykcj\\w*", "wystapien\\w* publiczn\\w*"]),

  // ── Trening
  t("trening_silowy", "trening", "Trening siłowy", "prowadzenie treningu siłowego", ["silow\\w*", "silown\\w*", "budow\\w* (masy|sily)"]),
  t("powrot_po_kontuzji", "trening", "Powrót po kontuzji", "trening po kontuzji", ["kontuzj\\w*", "uraz\\w*"]),
  t("trening_biegowy", "trening", "Przygotowanie biegowe", "przygotowanie biegowe", ["\\bbieg\\w*", "maraton\\w*", "polmaraton\\w*"]),

  // ── Biznes
  t("strategia_firmy", "biznes", "Strategia firmy", "doradztwo strategiczne", ["strategi\\w*", "model\\w* biznesow\\w*"]),
  t("sprzedaz_b2b", "biznes", "Sprzedaż B2B", "budowanie sprzedaży B2B", ["sprzedaz\\w*", "handlowc\\w*"]),
  t("finanse_firmy", "biznes", "Finanse firmy", "porządkowanie finansów firmy", ["controlling\\w*", "plynnosc\\w*", "cash ?flow", "budzetowan\\w*", "marz\\w*"]),
  t("sukcesja", "biznes", "Sukcesja", "planowanie sukcesji", ["sukcesj\\w*", "przekaza\\w* firm\\w*"]),

  // ── Pozostałe
  t("marketing_b2b", "marketing", "Marketing B2B", "prowadzenie marketingu B2B", ["marketing\\w*", "kampani\\w*", "pozyskiwani\\w* klientow", "\\bleady?\\w*"]),
  t("automatyzacje", "it", "Automatyzacje procesów", "wdrażanie automatyzacji", ["automatyzac\\w*", "integracj\\w*", "\\bcrm\\b", "zapier", "make\\.com", "\\bn8n\\b"]),
  t("matematyka", "korepetycje", "Matematyka", "nauczanie matematyki", ["matematyk\\w*", "matur\\w*"]),
  t("zmiana_kariery", "kariera", "Zmiana ścieżki zawodowej", "wsparcie w zmianie zawodu", ["zmian\\w* (pracy|zawodu|kariery|branzy)", "przebranzow\\w*", "\\bcv\\b", "rozmow\\w* kwalifikacyjn\\w*"]),
  t("wycena_nieruchomosci", "rzeczoznawstwo", "Wycena nieruchomości", "wycena nieruchomości", ["wycen\\w*", "operat\\w* szacunkow\\w*"]),
  t("coaching_liderow", "coaching", "Coaching liderów", "coaching kadry zarządzającej", ["lider\\w*", "menedzer\\w*", "zarzadzan\\w* zespol\\w*"]),
  t("behawior_psow", "behawiorystyka", "Zachowanie psów", "praca z psami", ["\\b(pies|psa|psem|psy|psu)\\b", "szczenia\\w*", "lek\\w* separacyjn\\w*"]),
];

export const TAG_BY_KEY = new Map(TAGS.map((x) => [x.key, x]));
for (const [key, patterns] of Object.entries(COLLOQUIAL_TAG_PATTERNS)) {
  const tag = TAG_BY_KEY.get(key);
  if (!tag) throw new Error(`colloquial.ts: nieznana cecha ${key}`);
  tag.patterns.push(...patterns);
}
export const PROFESSION_BY_KEY = new Map(PROFESSIONS.map((x) => [x.key, x]));
export const CATEGORY_BY_KEY = new Map(CATEGORIES.map((x) => [x.key, x]));
export const CATEGORY_BY_SLUG = new Map(CATEGORIES.map((x) => [x.slug, x]));

export type CityDef = { name: string; norm: string; pattern: string; locative: string };
const c = (name: string, pattern: string, locative: string): CityDef => ({
  name,
  norm: name.toLowerCase().replace(/ł/g, "l").normalize("NFD").replace(/[\u0300-\u036f]/g, ""),
  pattern,
  locative,
});
export const CITIES: CityDef[] = [
  c("Warszawa", "warszaw\\w*", "w Warszawie"),
  c("Kraków", "krakow\\w*", "w Krakowie"),
  c("Poznań", "poznan\\w*", "w Poznaniu"),
  c("Wrocław", "wroclaw\\w*", "we Wrocławiu"),
  c("Gdańsk", "gdansk\\w*", "w Gdańsku"),
  c("Gdynia", "gdyni\\w*", "w Gdyni"),
  c("Łódź", "lodz\\w*", "w Łodzi"),
  c("Katowice", "katowic\\w*", "w Katowicach"),
  c("Szczecin", "szczecin\\w*", "w Szczecinie"),
  c("Lublin", "lublin\\w*", "w Lublinie"),
  c("Białystok", "bial\\w*stok\\w*", "w Białymstoku"),
  c("Bydgoszcz", "bydgoszcz\\w*", "w Bydgoszczy"),
  c("Rzeszów", "rzeszow\\w*", "w Rzeszowie"),
  c("Toruń", "torun\\w*", "w Toruniu"),
  c("Opole", "opol\\w*", "w Opolu"),
  c("Kielce", "kielc\\w*", "w Kielcach"),
  c("Olsztyn", "olsztyn\\w*", "w Olsztynie"),
  c("Gliwice", "gliwic\\w*", "w Gliwicach"),
];
export const CITY_BY_NORM = new Map(CITIES.map((x) => [x.norm, x]));

export const cityNorm = (name: string): string =>
  name.trim().toLowerCase().replace(/ł/g, "l").normalize("NFD").replace(/[\u0300-\u036f]/g, "");

export const LANGUAGES: { code: string; name: string; label: string; patterns: string[] }[] = [
  { code: "pl", name: "polski", label: "po polsku", patterns: [] },
  { code: "en", name: "angielski", label: "po angielsku", patterns: ["po angielsku", "jezyk\\w* angielsk\\w*", "\\benglish\\b", "anglojezyczn\\w*"] },
  { code: "de", name: "niemiecki", label: "po niemiecku", patterns: ["po niemiecku", "jezyk\\w* niemieck\\w*", "niemieckojezyczn\\w*"] },
  { code: "es", name: "hiszpański", label: "po hiszpańsku", patterns: ["po hiszpansku", "jezyk\\w* hiszpansk\\w*"] },
  { code: "uk", name: "ukraiński", label: "po ukraińsku", patterns: ["po ukrainsku", "jezyk\\w* ukrainsk\\w*"] },
];
export const LANGUAGE_BY_CODE = new Map(LANGUAGES.map((l) => [l.code, l]));
