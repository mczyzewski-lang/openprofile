import { expect, test } from "@playwright/test";
import { cleanupDevDb, testEmail } from "./helpers";

test.afterAll(async () => {
  await cleanupDevDb();
});

test.describe("/dolacz — kreator profilu", () => {
  test("krok „Załóż konto” jest widoczny i waliduje dane przed wysłaniem", async ({ page }) => {
    await page.goto("/dolacz");
    const step = page.getByTestId("wizard-step");
    await expect(step).toHaveAttribute("data-step", "0");
    await expect(step.getByRole("heading", { level: 1 })).toHaveText("Załóż konto");
    for (const id of ["signup-name", "signup-email", "signup-password", "signup-submit"]) await expect(page.getByTestId(id)).toBeVisible();

    await page.getByTestId("signup-email").fill("to-nie-email");
    await page.getByTestId("signup-password").fill("abc");
    await page.getByTestId("signup-submit").click();
    await expect(page.getByTestId("signup-name")).toHaveAttribute("aria-invalid", "true");
    await expect(page.getByTestId("signup-email")).toHaveAttribute("aria-invalid", "true");
    await expect(page.getByTestId("signup-password")).toHaveAttribute("aria-invalid", "true");
    await expect(step).toHaveAttribute("data-step", "0");
  });

  test("rejestracja nowego konta przenosi do kroku 1 z uzupełnionym imieniem i nazwiskiem", async ({ page }, info) => {
    // Limit rejestracji to 6 na 10 minut z jednego adresu — zakładamy jedno konto na przebieg.
    test.skip(info.project.name !== "desktop", "Rejestracja wykonywana raz (limit żądań /api/signup).");
    const email = testEmail();
    await page.goto("/dolacz");
    await page.getByTestId("signup-name").fill("Testowa Osobaetoe");
    await page.getByTestId("signup-email").fill(email);
    await page.getByTestId("signup-password").fill("haslo-testowe-e2e");
    await page.getByTestId("signup-submit").click();

    const step = page.getByTestId("wizard-step");
    await expect(step).toHaveAttribute("data-step", "1", { timeout: 30_000 });
    await expect(page.getByTestId("wizard-first-name")).toHaveValue("Testowa");
    await expect(page.getByTestId("wizard-last-name")).toHaveValue("Osobaetoe");
    await expect(page.getByTestId("wizard-profession")).toBeVisible();
    await expect(page.getByTestId("wizard-next")).toBeVisible();
    // Dane rejestracji nie trafiają do adresu.
    expect(page.url()).not.toContain("example.test");
  });
});
