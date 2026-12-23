import { expect, test } from "@playwright/test";

test.describe("strona główna", () => {
  test("H1, pole opisu i przycisk są widoczne bez przewijania", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Kto może Ci pomóc?");
    const form = page.getByRole("search", { name: "Wyszukiwarka specjalistów" });
    const textarea = form.locator("textarea");
    const cta = form.getByRole("button", { name: "Znajdź eksperta" });
    await expect(page.getByRole("heading", { level: 1 })).toBeInViewport({ ratio: 1 });
    await expect(textarea).toBeVisible();
    await expect(textarea).toBeInViewport({ ratio: 1 });
    await expect(cta).toBeVisible();
    await expect(cta).toBeInViewport({ ratio: 1 });
    await expect(textarea).toBeEditable();
  });

  test("formularz wyszukiwania nie ma filtrów ani pól wyboru — tylko opis własnymi słowami", async ({ page }) => {
    await page.goto("/");
    const form = page.getByRole("search", { name: "Wyszukiwarka specjalistów" });
    await expect(form.locator("textarea")).toHaveCount(1);
    await expect(form.locator("select, input, [role=combobox], [role=listbox], [role=checkbox], [role=radio], [role=switch], [role=slider]")).toHaveCount(0);
    // Dopuszczalne przyciski: wysłanie i (gdy przeglądarka wspiera) dyktowanie.
    const buttons = await form.getByRole("button").allTextContents();
    expect(buttons.length).toBeLessThanOrEqual(2);
    expect(buttons.some((b) => b.includes("Znajdź eksperta"))).toBe(true);
    await expect(page.locator("main select")).toHaveCount(0);
  });

  test("12 kategorii, każda prowadzi do działającej strony", async ({ page, request }) => {
    await page.goto("/");
    const links = page.locator('#branze a[href^="/specjalisci/"]');
    await expect(links).toHaveCount(12);
    const hrefs = await links.evaluateAll((els) => els.map((e) => e.getAttribute("href") ?? ""));
    expect(new Set(hrefs).size).toBe(12);
    for (const href of hrefs) {
      const r = await request.get(href);
      expect(r.status(), href).toBe(200);
    }
  });

  test("przykłady wypełniają pole opisu, nie wysyłając formularza", async ({ page }) => {
    await page.goto("/");
    const textarea = page.getByRole("search", { name: "Wyszukiwarka specjalistów" }).locator("textarea");
    await expect(textarea).toHaveValue("");
    const examples = [
      ["Spór ze wspólnikiem", /^Jestem w konflikcie ze wspólnikiem spółki z o\.o\./],
      ["Psycholog dla przedsiębiorcy", /^Psycholog z doświadczeniem/],
      ["Podatki w Polsce i Hiszpanii", /^Doradca podatkowy/],
    ] as const;
    for (const [label, value] of examples) {
      await page.getByRole("button", { name: label, exact: true }).click();
      await expect(textarea).toHaveValue(value);
      await expect(textarea).toBeFocused();
    }
    expect(new URL(page.url()).pathname).toBe("/");
  });

  test("pusty opis nie przechodzi do wyników i pokazuje komunikat", async ({ page }) => {
    await page.goto("/");
    const form = page.getByRole("search", { name: "Wyszukiwarka specjalistów" });
    await form.getByRole("button", { name: "Znajdź eksperta" }).click();
    await expect(page.getByRole("alert").filter({ hasText: /\S/ }).first()).toBeVisible();
    await expect(form.locator("textarea")).toHaveAttribute("aria-invalid", "true");
    expect(new URL(page.url()).pathname).toBe("/");
  });
});
