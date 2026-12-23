/**
 * Teksty interfejsu (pl-PL). Jedno miejsce przygotowane do tłumaczenia: kolejny język to kolejny plik
 * o tym samym kształcie i wybór w src/i18n/index.ts.
 */
export const pl = {
  nav: { find: "Znajdź eksperta", pros: "Dla profesjonalistów", login: "Zaloguj się", add: "Dodaj bezpłatny profil", panel: "Mój panel", ads: "Ads", brand: "Brand", menu: "Menu", close: "Zamknij menu", skip: "Przejdź do treści" },
  demo: { banner: "Wersja demonstracyjna. Wszystkie osoby, opinie i terminy są fikcyjne." },
  home: {
    eyebrow: "Wyszukiwarka specjalistów",
    h1: "Kto może Ci pomóc?",
    sub: "Opisz swoją sytuację własnymi słowami. Porównaj doświadczenie, ceny i wolne terminy specjalistów.",
    placeholder: "Szukam prawnika do sporu ze wspólnikiem. Potrzebuję reprezentacji w sądzie…",
    label: "Opisz, w czym potrzebujesz pomocy",
    voiceStart: "Powiedz, czego szukasz", voiceStop: "Zakończ dyktowanie", voiceListening: "Słucham… mów swobodnie, tekst pojawi się w polu. Mowę rozpoznaje Twoja przeglądarka.",
    voiceDenied: "Brak dostępu do mikrofonu. Zezwól na niego w przeglądarce albo wpisz opis.", voiceError: "Nie udało się rozpoznać mowy. Wpisz opis ręcznie.",
    enterHint: "Napisz własnymi słowami — miejsce, termin i budżet też rozpoznamy.",
    cta: "Znajdź eksperta",
    privacy: "AI pomaga dopasować profile. Pomiń nazwiska, numery dokumentów i inne poufne dane.",
    empty: "Napisz kilka słów o swojej sytuacji albo",
    emptyLink: "wybierz branżę poniżej",
    examplesLabel: "Przykłady:",
    examples: [
      { label: "Spór ze wspólnikiem", text: "Jestem w konflikcie ze wspólnikiem spółki z o.o. Potrzebuję prawnika, który będzie mnie reprezentował w sądzie. Najlepiej, żeby na stałe współpracował z doradcą podatkowym i prowadził spory powyżej miliona złotych. Poznań albo online, najlepiej jeszcze w tym tygodniu." },
      { label: "Psycholog dla przedsiębiorcy", text: "Psycholog z doświadczeniem w pracy z przedsiębiorcami z ADHD, online rano między 8 a 10, do 300 zł" },
      { label: "Podatki w Polsce i Hiszpanii", text: "Doradca podatkowy od zmiany rezydencji z Polski do Hiszpanii, właściciel spółki, konsultacja w tym tygodniu" },
    ],
    categoriesTitle: "Jakiego specjalisty szukasz?",
    allCategories: "Wszystkie specjalizacje",
    fewerCategories: "Pokaż mniej",
    soonTitle: "Z kim porozmawiasz w najbliższych dniach?",
    soonSub: "Wybrane profile z wolnymi terminami w najbliższych dniach.",
    stepsTitle: "Jak to działa",
    steps: [
      { t: "Opisz sprawę", d: "Zwykłymi słowami. Nie musisz znać nazwy specjalizacji." },
      { t: "Porównaj specjalistów", d: "Zobacz, co w profilu pasuje do Twojej sytuacji, a czego brakuje." },
      { t: "Umów rozmowę", d: "Wybierz usługę i wolny termin. Bez zakładania konta." },
    ],
    faqTitle: "Częste pytania",
    faq: [
      { q: "Jak dobieracie specjalistów do mojego opisu?", a: "Z opisu wyodrębniamy warunki, które możesz poprawić. Pokazujemy osoby, których profil potwierdza warunki konieczne, i wyjaśniamy przy każdej, co pasuje, a co wymaga potwierdzenia. Kolejność nie zależy od płatnego planu." },
      { q: "Ile to kosztuje?", a: "Wyszukiwanie i rezerwacja są bezpłatne. Cenę usługi ustala specjalista i widzisz ją przed potwierdzeniem terminu. Płatność odbywa się bezpośrednio u specjalisty." },
      { q: "Co oznacza „zweryfikowano”?", a: "Przy profilu opisujemy, co dokładnie i kiedy sprawdziliśmy, na przykład wpis do rejestru zawodowego. Deklaracje specjalisty i opinie klientów oznaczamy osobno — nie są weryfikacją uprawnień." },
      { q: "Co dzieje się z moim opisem sprawy?", a: "Służy tylko do wyszukania profili. Nie zapisujemy go w adresie strony ani w historii, nie przekazujemy go specjaliście i nie kopiujemy do rezerwacji. Mimo to pomiń nazwiska i numery dokumentów." },
    ],
    b2bTitle: "Pracujesz z klientami? Daj im jeden link do swojej oferty i kalendarza.",
    b2bCta: "Stwórz bezpłatny profil",
  },
  footer: {
    categories: "Specjaliści", help: "Pomoc", company: "Profile-ON",
    links: { ranking: "Zasady rankingu", privacy: "Prywatność", terms: "Warunki korzystania", helpCenter: "Pomoc i kontakt", pros: "Dla profesjonalistów", find: "Znajdź eksperta" },
    legalNote: "Treści prawne mają charakter roboczy i wymagają weryfikacji przed wdrożeniem.",
    demoNote: "Dane demonstracyjne: fikcyjne osoby i opinie.",
  },
  common: { online: "online", inPerson: "na miejscu", newProfile: "Nowy profil", verified: "Zweryfikowano", seeProfile: "Zobacz profil", pickSlot: "Wybierz termin", from: "od" },
} as const;
