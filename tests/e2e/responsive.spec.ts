import { expect, test } from "@playwright/test";
import { MAIN_QUERY, expectNoHorizontalScroll, searchFromHome } from "./helpers";

test.describe("filtry na telefonie", () => {
  test("„Filtry (n)” otwiera dolny panel; na desktopie filtry są w kolumnie bocznej", async ({ page }, info) => {
    await searchFromHome(page, MAIN_QUERY);
    await expect(page.getByTestId("result").first()).toBeVisible();
    const open = page.getByTestId("filters-open");
    const sheet = page.getByRole("dialog", { name: "Filtry" });

    if (info.project.name === "mobile") {
      await expect(open).toBeVisible();
      await expect(open).toHaveText(/Filtry \(\d+\)/);
      await expect(sheet).toBeHidden();
      await open.click();
      await expect(sheet).toBeVisible();
      await expect(sheet.getByTestId("filters")).toBeVisible();
      // Panel jest przyklejony do dołu ekranu i mieści się w oknie.
      const box = (await sheet.boundingBox())!;
      const vp = page.viewportSize()!;
      expect(Math.round(box.y + box.height)).toBeGreaterThanOrEqual(vp.height - 2);
      expect(box.width).toBeGreaterThanOrEqual(vp.width - 2);
      expect(box.height).toBeLessThanOrEqual(vp.height * 0.86);
      await sheet.getByRole("button", { name: "Pokaż wyniki" }).click();
      await expect(sheet).toBeHidden();
      await expect(page.getByTestId("result").first()).toBeVisible();
    } else {
      await expect(open).toBeHidden();
      await expect(page.getByRole("complementary", { name: "Filtry" }).getByTestId("filters")).toBeVisible();
    }
  });
});

test.describe("brak poziomego przewijania", () => {
  const WIDTHS = [360, 390, 768, 1440];

  test("strona główna, wyniki, profil i strona dla profesjonalistów przy 360 / 390 / 768 / 1440 px", async ({ page }, info) => {
    test.skip(info.project.name !== "desktop", "Szerokości ustawiamy ręcznie — wystarczy jeden projekt.");
    test.setTimeout(180_000);

    for (const path of ["/", "/tomasz-wierzbicki", "/dla-profesjonalistow"]) {
      for (const width of WIDTHS) {
        // Znany błąd aplikacji (osobny test.fixme niżej): strona główna przewija się w poziomie poniżej ok. 387 px.
        await page.setViewportSize({ width, height: 900 });
        await page.goto(path);
        await expect(page.getByRole("heading", { level: 1 }).first()).toBeVisible();
        await expectNoHorizontalScroll(page, `${path} @ ${width}`);
      }
    }

    // Wyniki żyją w pamięci karty, więc jedno wyszukiwanie sprawdzamy przy kolejnych szerokościach.
    await page.setViewportSize({ width: 1440, height: 900 });
    await searchFromHome(page, MAIN_QUERY);
    await expect(page.getByTestId("result").first()).toBeVisible();
    await expect(page.getByTestId("compare")).toBeVisible();
    for (const width of [...WIDTHS].reverse()) {
      await page.setViewportSize({ width, height: 900 });
      await expect(page.getByTestId("result").first()).toBeVisible();
      await expectNoHorizontalScroll(page, `/szukaj (wyniki) @ ${width}`);
    }
  });

  // BŁĄD APLIKACJI: src/app/page.tsx, sekcja „najbliższe terminy” — <ul className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">.
  // Poniżej 640 px siatka ma jedną kolumnę o szerokości „auto”, więc tekst z klasą `truncate` (nowrap) rozpycha karty
  // do ok. 347 px i strona ma scrollWidth 387 px przy oknie 360 px (także 375 px). Poprawka: `grid-cols-1` na <ul> albo `min-w-0` na <li>.
  test("strona główna przy 360 px nie przewija się w poziomie", async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 900 });
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expectNoHorizontalScroll(page, "/ @ 360");
  });
});
