import { describe, expect, it } from "vitest";
import { interpretQuery, mergeDetail, toContract } from "../../src/domain/search/interpret";
import type { Criterion } from "../../src/domain/search/types";

const MAIN_QUERY =
  "Jestem w konflikcie ze wspólnikiem spółki z o.o. Potrzebuję prawnika, który będzie mnie reprezentował w sądzie. " +
  "Najlepiej, żeby na stałe współpracował z doradcą podatkowym i prowadził spory powyżej miliona złotych. " +
  "Poznań albo online, najlepiej jeszcze w tym tygodniu.";

const contract = (q: string) => {
  const it = interpretQuery(q);
  return toContract(it.criteria, it.questions);
};
const byType = <T extends Criterion["type"]>(list: Criterion[], type: T) => list.find((c) => c.type === type) as Extract<Criterion, { type: T }> | undefined;

describe("interpretQuery: scenariusz główny (spór wspólników)", () => {
  const it0 = interpretQuery(MAIN_QUERY);
  const c = toContract(it0.criteria, it0.questions);

  it("szuka adwokata lub radcy prawnego — nie doradcy podatkowego", () => {
    expect([...c.professionsAny].sort()).toEqual(["adwokat", "radca_prawny"]);
    expect(c.professionsAny).not.toContain("doradca_podatkowy");
  });

  it("warunki konieczne: spory wspólników, sp. z o.o., reprezentacja sądowa", () => {
    expect(c.must).toEqual(expect.arrayContaining(["spory_wspolnikow", "sp_z_oo", "reprezentacja_sadowa"]));
    expect(c.must).toHaveLength(3);
  });

  it("miejsce: Poznań na miejscu ALBO online", () => {
    expect(c.locationAny).toEqual(expect.arrayContaining([{ mode: "in_person", city: "Poznań" }, { mode: "online" }]));
    expect(c.locationAny).toHaveLength(2);
    expect(byType(it0.criteria, "location")?.strength).toBe("must");
  });

  it("preferencje: termin w tym tygodniu, stała współpraca z doradcą, spór powyżej 1 mln", () => {
    expect([...c.prefer].sort()).toEqual(["spor_powyzej_1mln_pln", "stala_wspolpraca_doradca_podatkowy", "termin_w_tym_tygodniu"]);
    for (const k of c.prefer) expect(c.must).not.toContain(k);
  });

  it("kwota sporu nie jest limitem ceny konsultacji", () => {
    expect(c.maxConsultationPLN).toBeNull();
    expect(byType(it0.criteria, "price")).toBeUndefined();
  });

  it("nic nie wyklucza, nie zadaje pytań i nie udaje wywołania AI", () => {
    expect(c.exclude).toEqual([]);
    expect(c.questions).toEqual([]);
    expect(it0.source).toBe("rules");
  });

  it("jest deterministyczne", () => {
    expect(interpretQuery(MAIN_QUERY)).toEqual(it0);
  });
});

describe("interpretQuery: negacja", () => {
  it("„bez terapii par” trafia do wykluczeń, nie do warunków", () => {
    const c = contract("psycholog bez terapii par");
    expect(c.professionsAny).toEqual(["psycholog"]);
    expect(c.exclude).toEqual(["terapia_par"]);
    expect(c.must).not.toContain("terapia_par");
    expect(c.prefer).not.toContain("terapia_par");
  });

  it("„nie chcę mediacji” wyklucza mediatora i nie zmienia szukanego zawodu", () => {
    const c = contract("Nie chcę mediacji, potrzebuję adwokata do sporu ze wspólnikiem");
    expect(c.professionsAny).toEqual(["adwokat"]);
    expect(c.exclude).toEqual(["prof:mediator"]);
    expect(c.must).toContain("spory_wspolnikow");
  });

  it("„nie online” oznacza spotkanie na miejscu i pytanie o miasto", () => {
    const it0 = interpretQuery("adwokat, ale nie online");
    const loc = byType(it0.criteria, "location");
    expect(loc?.anyOf).toEqual([{ mode: "in_person", city: null }]);
    expect(it0.questions.map((q) => q.id)).toEqual(["city"]);
  });

  it("„tylko stacjonarnie w Poznaniu, nie online” nie dopuszcza online", () => {
    const c = contract("prawnik, tylko stacjonarnie w Poznaniu, nie online");
    expect(c.locationAny).toEqual([{ mode: "in_person", city: "Poznań" }]);
  });
});

describe("interpretQuery: cena", () => {
  it("„do 300 zł” to limit ceny konsultacji (warunek konieczny)", () => {
    const it0 = interpretQuery("prawnik do 300 zł");
    expect(toContract(it0.criteria).maxConsultationPLN).toBe(300);
    expect(byType(it0.criteria, "price")).toMatchObject({ maxPLN: 300, strength: "must" });
  });

  it("„najlepiej do 200 zł” to preferencja", () => {
    expect(byType(interpretQuery("psycholog, najlepiej do 200 zł").criteria, "price")).toMatchObject({ maxPLN: 200, strength: "prefer" });
  });

  it("wartość sporu nie jest ceną; cena obok kwoty sporu jest rozpoznana osobno", () => {
    expect(contract("radca prawny, spór o wartości do 900 zł").maxConsultationPLN).toBeNull();
    expect(contract("spór o 500 tys. zł, adwokat do 400 zł").maxConsultationPLN).toBe(400);
  });
});

describe("interpretQuery: godziny", () => {
  it("„po 17” → od 17:00 do końca dnia", () => {
    const it0 = interpretQuery("psycholog po 17");
    expect(byType(it0.criteria, "hours")).toMatchObject({ fromMin: 17 * 60, toMin: 24 * 60, strength: "must" });
    expect(toContract(it0.criteria).must).toContain("godziny_17:00-24:00");
  });

  it("„najlepiej po 18:30” → preferencja z minutami", () => {
    expect(byType(interpretQuery("psycholog najlepiej po 18:30").criteria, "hours")).toMatchObject({ fromMin: 18 * 60 + 30, toMin: 24 * 60, strength: "prefer" });
  });

  it("„między 8 a 12” → przedział", () => {
    expect(byType(interpretQuery("dietetyk między 8 a 12").criteria, "hours")).toMatchObject({ fromMin: 8 * 60, toMin: 12 * 60 });
  });

  it("cena i godzina w jednym zdaniu nie mylą się ze sobą", () => {
    const it0 = interpretQuery("psycholog online do 300 zł po 17");
    expect(byType(it0.criteria, "price")?.maxPLN).toBe(300);
    expect(byType(it0.criteria, "hours")?.fromMin).toBe(17 * 60);
    expect(byType(it0.criteria, "location")?.anyOf).toEqual([{ mode: "online" }]);
  });

  // BŁĄD APLIKACJI (src/domain/search/interpret.ts, parseHours → wzorzec „przed praca”):
  // „lęk przed pracą … najlepiej wieczorem” daje godziny 6:00–12:00 (must) zamiast 17:00–22:00 (prefer).
  it("„lęk przed pracą” nie jest porą dnia — „najlepiej wieczorem” daje preferencję 17:00–22:00", () => {
    const h = interpretQuery("Mam ataki paniki i lęk przed pracą, szukam psychologa online, najlepiej wieczorem, do 250 zł").criteria.find((c) => c.type === "hours");
    expect(h).toMatchObject({ fromMin: 1020, toMin: 1320, strength: "prefer" });
  });
});

describe("mergeDetail", () => {
  const existing = interpretQuery(MAIN_QUERY).criteria;

  it("dopisek dodaje cenę i godziny, a wszystkie wcześniejsze kryteria zostają", () => {
    const m = mergeDetail(existing, "tylko po 17 i do 500 zł");
    expect(m.questions).toEqual([]);
    for (const c of existing) expect(m.criteria).toContainEqual(c);
    expect(m.criteria).toHaveLength(existing.length + 2);
    expect(byType(m.criteria, "price")).toMatchObject({ maxPLN: 500, strength: "must" });
    expect(byType(m.criteria, "hours")).toMatchObject({ fromMin: 17 * 60, toMin: 24 * 60, strength: "must" });
  });

  it("nie modyfikuje tablicy wejściowej", () => {
    const snapshot = JSON.stringify(existing);
    mergeDetail(existing, "do 500 zł");
    expect(JSON.stringify(existing)).toBe(snapshot);
  });

  it("dopisek nie zmienia szukanego zawodu", () => {
    const m = mergeDetail(existing, "może być też mediator");
    expect(byType(m.criteria, "profession")?.anyOf.sort()).toEqual(["adwokat", "radca_prawny"]);
  });

  it("nowa wersja tego samego kryterium zastępuje starą zamiast ją dublować", () => {
    const m = mergeDetail(mergeDetail(existing, "do 500 zł").criteria, "do 300 zł");
    expect(m.criteria.filter((c) => c.type === "price")).toEqual([{ id: "price", type: "price", maxPLN: 300, strength: "must" }]);
  });

  it("sprzeczne miejsce zamienia na pytanie zamiast po cichu wybierać", () => {
    const base = interpretQuery("psycholog online").criteria;
    const m = mergeDetail(base, "tylko stacjonarnie w Krakowie");
    expect(m.criteria).toEqual(base);
    expect(m.questions).toHaveLength(1);
    expect(m.questions[0].id).toBe("location-conflict");
    expect(m.questions[0].options).toHaveLength(3);
  });
});

describe("interpretQuery: inne branże", () => {
  it("psychologia: lęk i stres, online, limit ceny, wieczór jako preferencja", () => {
    const it0 = interpretQuery("Szukam psychologa online, mam napady lęku i dużo stresu. Do 250 zł za wizytę, najlepiej wieczorem.");
    const c = toContract(it0.criteria, it0.questions);
    expect(c.professionsAny).toEqual(["psycholog"]);
    expect(c.must).toContain("lek_i_stres");
    expect(c.locationAny).toEqual([{ mode: "online" }]);
    expect(c.maxConsultationPLN).toBe(250);
    expect(byType(it0.criteria, "hours")).toMatchObject({ fromMin: 17 * 60, toMin: 22 * 60, strength: "prefer" });
  });

  it("psychologia: język rozmowy", () => {
    expect(contract("psycholog po angielsku").must).toContain("jezyk_en");
  });

  it("podatki: doradca podatkowy w Warszawie w ciągu 14 dni", () => {
    const c = contract("Potrzebuję doradcy podatkowego do rozliczenia sprzedaży mieszkania i ulgi mieszkaniowej, Warszawa, w ciągu 14 dni");
    expect(c.professionsAny).toEqual(["doradca_podatkowy"]);
    expect(c.locationAny).toEqual([{ mode: "in_person", city: "Warszawa" }]);
    expect(c.must).toContain("termin_w_ciagu_14_dni");
    expect(c.maxConsultationPLN).toBeNull();
  });

  it("podatki: cechy prawnicze nie przeciekają do zapytania o doradcę podatkowego", () => {
    const c = contract("Szukam doradcy podatkowego, który obsługuje spółki z o.o. Kraków lub online.");
    expect(c.professionsAny).toEqual(["doradca_podatkowy"]);
    expect(c.must).not.toContain("sp_z_oo");
    expect(c.locationAny).toEqual(expect.arrayContaining([{ mode: "in_person", city: "Kraków" }, { mode: "online" }]));
  });

  it("„pilnie” to preferencja terminu, nie twardy filtr", () => {
    expect(contract("pilnie adwokat").prefer).toEqual(["termin_w_ciagu_3_dni"]);
  });
});

describe("interpretQuery: bełkot i puste wejście", () => {
  it.each(["asdf qwerty zzz", "lkjh poiu mnbv 12345", "", "   ", "!!! ??? ..."])("%j → brak kryteriów i pytań", (q) => {
    const it0 = interpretQuery(q);
    expect(it0.criteria).toEqual([]);
    expect(it0.questions).toEqual([]);
    expect(toContract(it0.criteria)).toEqual({ professionsAny: [], must: [], locationAny: [], prefer: [], exclude: [], maxConsultationPLN: null, questions: [] });
  });

  it("bardzo długie wejście nie powoduje błędu", () => {
    expect(() => interpretQuery("zzz ".repeat(5000))).not.toThrow();
  });
});
