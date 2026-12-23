import { expect, test } from "@playwright/test";

test("/ads w trybie demo pokazuje 14 kreacji", async ({ page }) => {
  const response = await page.goto("/ads");
  expect(response?.status()).toBe(200);
  const cards = page.getByTestId("ad-card");
  await expect(cards).toHaveCount(14);
  await expect(page.getByTestId("ads-count")).toContainText("14");
  const ids = await cards.evaluateAll((els) => els.map((e) => e.getAttribute("data-ad-id")));
  expect(new Set(ids).size).toBe(14);
  expect(ids).toContain("A01");
});
