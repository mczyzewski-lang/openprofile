import { describe, expect, it } from "vitest";
import { AD_CTA, AD_DESCRIPTION, AD_SEEDS, adLink } from "../../src/domain/ads/seed";
import { type AdRow, CSV_HEADER, adCopyText, adsToCsv, csvField, distinctValues, filterAds, normalizeText, videoScriptText } from "../../src/domain/ads/repo";

const rows: AdRow[] = AD_SEEDS.map((a) => ({
  id: a.id, audience: a.audience, benefit: a.benefit, format: a.format, hook: a.hook, altHook: a.altHook, body: a.body, headline: a.headline,
  description: AD_DESCRIPTION, cta: AD_CTA, visual: a.visual, video: a.video ?? null, status: "idea", notes: "",
}));
const linkFor = (id: string) => `https://openprofile.example${adLink(id)}`;

/** Minimalny parser CSV (RFC 4180) do sprawdzenia, że eksport da się poprawnie odczytać. */
function parseCsv(text: string): string[][] {
  const out: string[][] = [];
  let row: string[] = [], field = "", quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') { field += '"'; i++; }
      else if (c === '"') quoted = false;
      else field += c;
    } else if (c === '"') quoted = true;
    else if (c === ",") { row.push(field); field = ""; }
    else if (c === "\r" && text[i + 1] === "\n") { row.push(field); out.push(row); row = []; field = ""; i++; }
    else field += c;
  }
  if (field !== "" || row.length) { row.push(field); out.push(row); }
  return out;
}

describe("adsToCsv", () => {
  const csv = adsToCsv(rows, linkFor);

  it("zaczyna się od BOM UTF-8 i nagłówka w cudzysłowach", () => {
    expect(csv.charCodeAt(0)).toBe(0xfeff);
    const first = csv.slice(1).split("\r\n")[0];
    expect(first).toBe(CSV_HEADER.map((h) => `"${h}"`).join(","));
    expect(first).toContain('"Rodzaj korzyści"');
    expect(first).toContain('"Nagłówek"');
  });

  it("zawiera nagłówek i 14 wierszy zakończonych CRLF", () => {
    expect(rows).toHaveLength(14);
    expect(csv.endsWith("\r\n")).toBe(true);
    const parsed = parseCsv(csv.slice(1));
    expect(parsed).toHaveLength(15);
    for (const r of parsed) expect(r).toHaveLength(CSV_HEADER.length);
    expect(parsed.slice(1).map((r) => r[0])).toEqual(AD_SEEDS.map((a) => a.id));
  });

  it("zachowuje polskie znaki, etykietę statusu, link z UTM i scenopis", () => {
    const parsed = parseCsv(csv.slice(1));
    const a01 = parsed[1];
    expect(a01[4]).toBe("„A ile to kosztuje i kiedy ma Pan czas?”");
    expect(a01[8]).toBe("Bezpłatny profil w Open Profile");
    expect(a01[9]).toBe("Zarejestruj się");
    expect(a01[11].startsWith("0–3 s: Hook na ekranie")).toBe(true);
    expect(a01[11].split(" | ")).toHaveLength(4);
    expect(a01[12]).toBe("https://openprofile.example/dla-profesjonalistow?utm_source=meta&utm_medium=paid_social&utm_campaign=experts_pl&utm_content=A01");
    expect(a01[13]).toBe("Pomysł");
    expect(parsed[2][11]).toBe("");
    expect(parsed[14][5]).toBe("Pierwsza wizyta i kontrolna to dwie różne usługi. Pokaż różnicę.");
  });

  it("podwaja cudzysłowy i zachowuje znaki nowej linii wewnątrz pola", () => {
    const one: AdRow = { ...rows[1], status: "winner", notes: 'Wersja "B", lepsza\nDruga linia; z przecinkiem, i średnikiem' };
    const out = adsToCsv([one], linkFor);
    expect(out).toContain('"Wersja ""B"", lepsza\nDruga linia; z przecinkiem, i średnikiem"');
    const parsed = parseCsv(out.slice(1));
    expect(parsed).toHaveLength(2);
    expect(parsed[1][14]).toBe(one.notes);
    expect(parsed[1][13]).toBe("Wygrana");
  });

  it("zwraca sam nagłówek dla pustej listy i zabezpiecza pola wyglądające na formułę", () => {
    expect(parseCsv(adsToCsv([], linkFor).slice(1))).toHaveLength(1);
    expect(csvField("=SUMA(A1:A2)")).toBe(`"'=SUMA(A1:A2)"`);
    expect(csvField("zwykły tekst")).toBe('"zwykły tekst"');
  });
});

describe("filterAds", () => {
  it("bez filtrów i z wartością „Wszystkie” zwraca komplet", () => {
    expect(filterAds(rows, {})).toHaveLength(14);
    expect(filterAds(rows, { audience: "Wszystkie", benefit: "Wszystkie", format: "", q: "  " })).toHaveLength(14);
  });

  it("filtruje po odbiorcy", () => {
    expect(filterAds(rows, { audience: "Prawo" }).map((r) => r.id)).toEqual(["A07", "A08"]);
    expect(filterAds(rows, { audience: "Psychologia" }).map((r) => r.id)).toEqual(["A09", "A10"]);
    expect(filterAds(rows, { audience: "Pozostałe" }).map((r) => r.id)).toEqual(["A12", "A14"]);
    expect(filterAds(rows, { audience: "Uniwersalne" })).toHaveLength(7);
    expect(filterAds(rows, { audience: "Nieznane" })).toHaveLength(0);
  });

  it("łączy odbiorcę, rodzaj korzyści i format", () => {
    expect(filterAds(rows, { benefit: "Oferta" }).map((r) => r.id)).toEqual(["A07", "A09", "A12", "A14"]);
    expect(filterAds(rows, { benefit: "Oferta", format: "Karuzela" }).map((r) => r.id)).toEqual(["A12"]);
    expect(filterAds(rows, { audience: "Prawo", benefit: "Kalendarz" })).toHaveLength(0);
  });

  it("szuka bez rozróżniania wielkości liter i polskich znaków", () => {
    expect(filterAds(rows, { q: "naglowek" })).toHaveLength(0); // etykiety pól nie są przeszukiwane
    expect(filterAds(rows, { q: "polecenie" }).map((r) => r.id)).toEqual(["A05"]);
    expect(filterAds(rows, { q: "SRODA" }).map((r) => r.id)).toEqual(["A04"]);
    expect(filterAds(rows, { q: "Środa" }).map((r) => r.id)).toEqual(["A04"]);
    expect(filterAds(rows, { q: "wspolnikow" }).map((r) => r.id)).toEqual(["A07"]);
    expect(filterAds(rows, { q: "zdjęcia wnętrz" }).map((r) => r.id)).toEqual(["A12"]); // pomysł wizualny
    expect(filterAds(rows, { q: "a03" }).map((r) => r.id)).toEqual(["A03"]); // identyfikator
    expect(filterAds(rows, { q: "pierwszy link zawodowy" }).map((r) => r.id)).toEqual(["A13"]); // nagłówek
    expect(filterAds(rows, { q: "dokad trafi" }).map((r) => r.id)).toEqual(["A05"]); // alternatywny hook
    expect(filterAds(rows, { q: "xyz-brak" })).toHaveLength(0);
  });

  it("wymaga wszystkich słów zapytania i łączy je z odbiorcą", () => {
    expect(filterAds(rows, { q: "kalendarz termin", audience: "Uniwersalne" }).every((r) => r.audience === "Uniwersalne")).toBe(true);
    expect(filterAds(rows, { q: "konsultacja", audience: "Prawo" }).map((r) => r.id)).toEqual(["A08"]);
  });
});

describe("pomocnicze", () => {
  it("normalizeText usuwa diakrytyki, w tym ł", () => {
    expect(normalizeText("  Zażółć   GĘŚLĄ jaźń ")).toBe("zazolc gesla jazn");
  });
  it("distinctValues zachowuje kolejność pierwszego wystąpienia", () => {
    expect(distinctValues(rows, "audience")).toEqual(["Uniwersalne", "Prawo", "Psychologia", "Podatki", "Pozostałe"]);
    expect(distinctValues(rows, "format")).toEqual(["Obraz + wideo 15 s", "Wideo / obraz", "Obraz", "Karuzela"]);
  });
  it("videoScriptText i adCopyText składają teksty", () => {
    expect(videoScriptText(null)).toBe("");
    expect(videoScriptText([{ t: "0–3 s", text: "A" }, { t: "3–8 s", text: "B" }])).toBe("0–3 s: A | 3–8 s: B");
    const t = adCopyText(rows[0], linkFor("A01"));
    expect(t.split("\n")).toHaveLength(6);
    expect(t).toContain("CTA: Zarejestruj się");
    expect(t).toContain("utm_content=A01");
  });
});
