import { expect, test } from "@playwright/test";
import { MAIN_QUERY, NO_MATCH_QUERY, rerunSearch, searchFromHome } from "./helpers";

const chip = (id: string) => `[data-testid="criterion"][data-id="${id}"]`;

test.describe("warunki wyszukiwania", () => {
  test("przełączenie warunku między „mile widziane” a „konieczne” ponownie uruchamia wyszukiwanie", async ({ page }) => {
    await searchFromHome(page, MAIN_QUERY);
    const results = page.getByTestId("result");
    await expect(results.first()).toBeVisible();
    const before = await results.evaluateAll((els) => els.map((e) => e.getAttribute("data-expert")));
    expect(before).toContain("anna-malinowska");

    const id = "tag:spor_powyzej_1mln_pln";
    await expect(page.getByTestId("criteria-prefer").locator(chip(id))).toHaveAttribute("data-strength", "prefer");
    await page.locator(chip(id)).click();
    await expect(page.getByRole("menu")).toBeVisible();
    await rerunSearch(page, () => page.getByTestId("criterion-toggle").click());

    await expect(page.getByTestId("criteria-must").locator(chip(id))).toHaveAttribute("data-strength", "must");
    await expect(page.getByTestId("criteria-prefer").locator(chip(id))).toHaveCount(0);
    // Osoby bez potwierdzonych sporów powyżej 1 mln znikają; Tomasz zostaje pierwszy.
    await expect(page.locator('[data-testid="result"][data-expert="anna-malinowska"]')).toHaveCount(0);
    await expect(results.first()).toHaveAttribute("data-expert", "tomasz-wierzbicki");
    const after = await results.evaluateAll((els) => els.map((e) => e.getAttribute("data-expert")));
    expect(after.length).toBeLessThan(before.length);
    expect(new URL(page.url()).search).toBe("");

    // …i z powrotem: lista wraca do stanu początkowego.
    await page.locator(chip(id)).click();
    await rerunSearch(page, () => page.getByTestId("criterion-toggle").click());
    await expect(page.getByTestId("criteria-prefer").locator(chip(id))).toHaveAttribute("data-strength", "prefer");
    await expect(results).toHaveCount(before.length);
    expect(await results.evaluateAll((els) => els.map((e) => e.getAttribute("data-expert")))).toEqual(before);
  });

  test("usunięcie warunku też odświeża wyniki", async ({ page }) => {
    await searchFromHome(page, MAIN_QUERY);
    await expect(page.getByTestId("result").first()).toBeVisible();
    const count = await page.getByTestId("criterion").count();
    await page.locator(chip("when")).click();
    await rerunSearch(page, () => page.getByTestId("criterion-remove").click());
    await expect(page.locator(chip("when"))).toHaveCount(0);
    await expect(page.getByTestId("criterion")).toHaveCount(count - 1);
    await expect(page.getByTestId("result").first()).toHaveAttribute("data-expert", "tomasz-wierzbicki");
  });

  test("brak wyników: propozycje rozluźnienia z liczbą osób; zastosowanie pokazuje wyniki", async ({ page }) => {
    await searchFromHome(page, NO_MATCH_QUERY);
    const empty = page.getByTestId("no-results");
    await expect(empty).toBeVisible();
    await expect(empty).toContainText("Nikt nie potwierdza wszystkich warunków koniecznych");
    await expect(page.getByTestId("result")).toHaveCount(0);
    // Nic nie zostało rozluźnione samoczynnie — warunek języka nadal jest konieczny.
    await expect(page.locator(chip("lang:es"))).toHaveAttribute("data-strength", "must");

    const relax = page.getByTestId("relaxation");
    await expect(relax.first()).toBeVisible();
    const label = (await relax.first().textContent()) ?? "";
    const promised = Number(/znajdziesz (\d+) os/.exec(label)?.[1]);
    expect(promised).toBeGreaterThan(0);

    await rerunSearch(page, () => relax.first().click());
    await expect(page.getByTestId("no-results")).toHaveCount(0);
    await expect(page.getByTestId("result")).toHaveCount(promised);
    await expect(page.locator(chip("lang:es"))).toHaveCount(0);
  });

  test("bełkot nie zwraca przypadkowych osób", async ({ page }) => {
    await searchFromHome(page, "asdf qwerty zzz");
    await expect(page.getByTestId("result")).toHaveCount(0);
    await expect(page.getByTestId("no-results")).toBeVisible();
    await expect(page.getByTestId("relaxation")).toHaveCount(0);
  });
});
