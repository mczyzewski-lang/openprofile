import { describe, expect, it } from "vitest";
import { fixProfessionTypos, interpretQuery } from "@/domain/search/interpret";
import { cityNorm } from "@/domain/search/lexicon";
import { COLLOQUIAL } from "../fixtures/colloquial";

describe("język potoczny — rozpoznanie opisu", () => {
  it(`zestaw ma co najmniej 50 opisów (${COLLOQUIAL.length})`, () => expect(COLLOQUIAL.length).toBeGreaterThanOrEqual(50));

  for (const e of COLLOQUIAL) {
    it(e.q, () => {
      const c = interpretQuery(e.q).criteria;
      const prof = c.flatMap((x) => (x.type === "profession" ? x.anyOf : []));
      const tags = c.flatMap((x) => (x.type === "tag" && !x.negated ? x.anyOf : []));
      const loc = c.flatMap((x) => (x.type === "location" ? x.anyOf : []));
      if (e.prof) {
        expect(prof.length, "rozpoznano branżę").toBeGreaterThan(0);
        for (const p of prof) expect(e.prof, `zawód ${p}`).toContain(p);
      }
      for (const t of e.tags ?? []) expect(tags).toContain(t);
      if (e.city) expect(loc.some((o) => o.mode === "in_person" && o.city && cityNorm(o.city) === e.city)).toBe(true);
      if (e.online) expect(loc.some((o) => o.mode === "online")).toBe(true);
      if (e.maxPLN) expect(c.find((x) => x.type === "price")).toMatchObject({ maxPLN: e.maxPLN });
      if (e.when) expect(c.some((x) => x.type === "when")).toBe(true);
      if (e.hours) expect(c.some((x) => x.type === "hours")).toBe(true);
      if (e.lang) expect(c.some((x) => x.type === "language" && x.lang === e.lang)).toBe(true);
    });
  }
});

describe("literówki w nazwie zawodu", () => {
  it.each([["psyholog", "psycholog"], ["adwkoat", "adwokat"], ["fizjoterapeta", "fizjoterapeuta"], ["dietetykk", "dietetykk"], ["logpeda", "logopeda"], ["ksiegwa", "ksiegowa"], ["prawink", "prawnik"]])("%s → %s", (a, b) => {
    expect(fixProfessionTypos(a)).toBe(b);
  });
  it("nie rusza zwykłych słów", () => {
    for (const w of ["potrzebuje", "mieszkanie", "wspolnik", "podatkowy", "architektura", "projekt", "mediacja", "prawnicy"]) expect(fixProfessionTypos(w)).toBe(w);
  });
  it("zawód wykluczony wprost odpada z grupy", () => {
    expect(interpretQuery("szukam prawnika, nie adwokata").criteria.find((x) => x.type === "profession")).toMatchObject({ anyOf: ["radca_prawny"] });
  });
  it("kilka objawów bez nazwy zawodu to wskazówki, jedna cecha albo nazwany zawód — warunek", () => {
    const tags = (q: string) => interpretQuery(q).criteria.filter((x) => x.type === "tag").map((x) => x.strength);
    expect(tags("wypaliłem się w korpo, nie mogę spać")).toEqual(["prefer", "prefer"]);
    expect(tags("wypaliłem się w korpo")).toEqual(["must"]);
    expect(tags("psycholog od wypalenia i lęku")).toEqual(["must", "must"]);
  });
  it("cena bez waluty tylko po słowie o limicie", () => {
    expect(interpretQuery("dietetyk max 150").criteria.find((x) => x.type === "price")).toMatchObject({ maxPLN: 150 });
    expect(interpretQuery("psycholog po 18").criteria.some((x) => x.type === "price")).toBe(false);
    expect(interpretQuery("trener, mam maks 30 lat").criteria.some((x) => x.type === "price")).toBe(false);
  });
});
