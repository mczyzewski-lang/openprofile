import { expect, test } from "@playwright/test";
import { DEMO_PASSWORD, MAIN_QUERY, cleanupDevDb, searchFromHome, testEmail } from "./helpers";

test.afterAll(async () => {
  await cleanupDevDb();
});

test("pełna ścieżka: opis → wyniki → profil → rezerwacja → zarządzanie → panel specjalisty → odwołanie", async ({ page }) => {
  test.setTimeout(180_000);
  const email = testEmail();

  await test.step("opis na stronie głównej prowadzi do /szukaj bez treści w adresie i pamięci przeglądarki", async () => {
    await searchFromHome(page, MAIN_QUERY);
    const url = new URL(page.url());
    expect(url.pathname).toBe("/szukaj");
    expect(url.search).toBe("");
    expect(url.hash).toBe("");
    await expect(page.getByTestId("result").first()).toBeVisible();
    const stored = await page.evaluate(() => {
      const dump = (s: Storage) => Object.keys(s).map((k) => `${k}=${s.getItem(k)}`).join("\n");
      return { local: dump(localStorage), session: dump(sessionStorage), cookie: document.cookie };
    });
    for (const [where, value] of Object.entries(stored)) {
      expect(value, where).not.toMatch(/wsp[oó]lnik|konflik|milion|doradc/i);
      expect(decodeURIComponent(value), where).not.toMatch(/wsp[oó]lnik|konflik|milion|doradc/i);
    }
  });

  await test.step("warunki jako etykiety, tabela porównania trzech osób, pierwszy Tomasz Wierzbicki", async () => {
    await expect(page.getByRole("heading", { name: "Tak rozumiem Twoje potrzeby" })).toBeVisible();
    const must = page.getByTestId("criteria-must").getByTestId("criterion");
    const prefer = page.getByTestId("criteria-prefer").getByTestId("criterion");
    await expect(must).toHaveCount(5);
    await expect(prefer).toHaveCount(3);
    await expect(page.getByTestId("criteria-must")).toContainText("Spory wspólników");
    await expect(page.getByTestId("criteria-must")).toContainText(/Poznań.*online/i);
    await expect(page.getByTestId("criteria-prefer")).toContainText("W tym tygodniu");
    // Kwota sporu nie zamienia się w limit ceny.
    await expect(page.locator('[data-testid="criterion"][data-id="price"]')).toHaveCount(0);

    const results = page.getByTestId("result");
    await expect(results.first()).toHaveAttribute("data-expert", "tomasz-wierzbicki");
    const slugs = await results.evaluateAll((els) => els.map((e) => e.getAttribute("data-expert")));
    expect(slugs).toContain("anna-malinowska");
    expect(slugs).not.toContain("karolina-nowicka");
    expect(slugs).not.toContain("natalia-wrona");
    await expect(page.locator('[data-testid="result"][data-expert="anna-malinowska"]').getByTestId("gap")).toContainText(/1 mln/);

    const compare = page.getByTestId("compare");
    await expect(compare).toBeVisible();
    await expect(compare.locator("thead th")).toHaveCount(4);
    await expect(compare.locator("thead th").nth(1)).toHaveText("Tomasz Wierzbicki");
    // Uczciwa prezentacja: żadnych procentów dopasowania.
    await expect(page.locator("main")).not.toContainText("%");
  });

  await test.step("profil pokazuje „Dlaczego pasuje” i powrót do wyników", async () => {
    await page.locator('[data-testid="result"][data-expert="tomasz-wierzbicki"]').getByRole("link", { name: "Zobacz profil" }).click();
    await page.waitForURL("**/tomasz-wierzbicki");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Tomasz Wierzbicki");
    const why = page.getByTestId("why-match");
    await expect(why).toBeVisible();
    await expect(why).toContainText("Dlaczego pasuje");
    await expect(why.locator("li").first()).toBeVisible();
    await expect(page.getByTestId("back-to-results")).toBeVisible();
    expect(new URL(page.url()).search).toBe("");
  });

  let code = "";
  let manageUrl = "";
  await test.step("wybór terminu, dane klienta, potwierdzenie → „Termin zarezerwowany”", async () => {
    await page.locator('a[href^="/rezerwuj/tomasz-wierzbicki"]:visible').first().click();
    await page.waitForURL("**/rezerwuj/tomasz-wierzbicki**");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Zarezerwuj termin");
    await page.getByTestId("mode-online").check();
    const picker = page.getByTestId("slot-picker");
    await expect(picker).toBeVisible();
    // Ostatni dostępny dzień i ostatnia godzina — z dala od terminów używanych w demo.
    await picker.getByTestId("day").last().click();
    const time = picker.getByTestId("time").last();
    await time.click();
    await expect(time).toHaveAttribute("aria-checked", "true");
    await expect(page.getByTestId("summary-when")).not.toHaveText("Wybierz termin");

    await page.locator("#b-name").fill("Test E2E");
    await page.locator("#b-email").fill(email);
    await page.getByTestId("accept").check();
    await page.getByTestId("confirm").click();

    const done = page.getByTestId("booking-done");
    await expect(done).toBeVisible();
    await expect(done.getByRole("heading", { level: 1 })).toHaveText("Termin zarezerwowany");
    code = (await page.getByTestId("done-code").textContent())?.trim() ?? "";
    expect(code).not.toBe("");
    // Dane klienta nie trafiają do adresu.
    expect(page.url()).not.toContain("example.test");
    expect(page.url()).not.toContain("E2E");
  });

  await test.step("link do zarządzania pokazuje potwierdzoną rezerwację", async () => {
    await page.getByTestId("manage-link").click();
    await page.waitForURL("**/rezerwacja/**");
    manageUrl = page.url();
    await expect(page.getByTestId("manage")).toBeVisible();
    await expect(page.getByTestId("manage-status")).toHaveText("Potwierdzona");
    await expect(page.getByTestId("manage")).toContainText(code);
  });

  await test.step("specjalista widzi rezerwację w panelu (źródło: katalog)", async () => {
    await page.goto("/logowanie?next=/panel");
    await page.getByTestId("login-email").fill("tomasz@demo.openprofile.test");
    await page.getByTestId("login-password").fill(DEMO_PASSWORD);
    await page.getByTestId("login-submit").click();
    await page.waitForURL("**/panel**");
    const booking = page.locator(`[data-testid="panel-booking"][data-code="${code}"]`);
    await expect(booking).toBeVisible();
    await expect(page.getByTestId("panel-upcoming")).toContainText("Test E2E");
    await expect(booking).toHaveAttribute("data-source", "catalog");
  });

  await test.step("klient odwołuje rezerwację; termin znika z nadchodzących w panelu", async () => {
    await page.goto(manageUrl);
    await page.getByTestId("manage-cancel").click();
    await page.getByTestId("manage-cancel-confirm").click();
    await expect(page.getByTestId("manage-status")).toHaveText("Odwołana");
    await expect(page.getByTestId("manage-cancel")).toHaveCount(0);

    await page.goto("/panel");
    await expect(page.getByTestId("panel-upcoming")).toBeVisible();
    await expect(page.getByTestId("panel-upcoming").locator(`[data-code="${code}"]`)).toHaveCount(0);
  });
});

test("panel wymaga logowania", async ({ page }) => {
  await page.goto("/panel");
  await page.waitForURL("**/logowanie**");
  await expect(page.getByTestId("login-email")).toBeVisible();
});
