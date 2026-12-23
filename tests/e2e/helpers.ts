import { type Page, expect } from "@playwright/test";
import { config as dotenv } from "dotenv";
import pg from "pg";

dotenv({ path: ".env", quiet: true });

export const MAIN_QUERY =
  "Jestem w konflikcie ze wspólnikiem spółki z o.o. Potrzebuję prawnika, który będzie mnie reprezentował w sądzie. " +
  "Najlepiej, żeby na stałe współpracował z doradcą podatkowym i prowadził spory powyżej miliona złotych. " +
  "Poznań albo online, najlepiej jeszcze w tym tygodniu.";
export const NO_MATCH_QUERY = "adwokat spory wspólników po hiszpańsku";
export const DEMO_PASSWORD = "demo1234";
export const TEST_EMAIL_LIKE = "%@example.test";
export const testEmail = (): string => `test-${Date.now()}${Math.floor(Math.random() * 1000)}@example.test`;

/** Wpisuje opis na stronie głównej i przechodzi do wyników; czeka na odpowiedź wyszukiwarki. */
export async function searchFromHome(page: Page, query: string): Promise<void> {
  await page.goto("/");
  const box = page.getByRole("search", { name: "Wyszukiwarka specjalistów" });
  await box.locator("textarea").fill(query);
  const response = page.waitForResponse((r) => r.url().endsWith("/api/search") && r.request().method() === "POST");
  await box.getByRole("button", { name: "Znajdź eksperta" }).click();
  await page.waitForURL("**/szukaj");
  expect((await response).status()).toBe(200);
}

/** Wykonuje akcję, która ponownie uruchamia wyszukiwanie, i czeka na jej wynik. */
export async function rerunSearch(page: Page, action: () => Promise<void>): Promise<void> {
  const response = page.waitForResponse((r) => r.url().endsWith("/api/search") && r.request().method() === "POST");
  await action();
  expect((await response).status()).toBe(200);
}

export async function expectNoHorizontalScroll(page: Page, label: string): Promise<void> {
  const m = await page.evaluate(() => ({ scroll: document.documentElement.scrollWidth, client: document.documentElement.clientWidth, body: document.body.scrollWidth }));
  expect(m.scroll, `${label}: szerokość treści ${m.scroll}px > okno ${m.client}px`).toBeLessThanOrEqual(m.client + 1);
  expect(m.body, `${label}: body ${m.body}px > okno ${m.client}px`).toBeLessThanOrEqual(m.client + 1);
}

/** Sprzątanie w bazie roboczej: rezerwacje, konta i profile utworzone przez testy E2E (adresy @example.test). */
export async function cleanupDevDb(): Promise<{ bookings: number; users: number }> {
  const url = process.env.DATABASE_URL;
  if (!url) return { bookings: 0, users: 0 };
  const db = new pg.Pool({ connectionString: url, max: 1 });
  try {
    const experts = (await db.query<{ id: string }>(`SELECT e.id FROM experts e JOIN users u ON u.id = e.user_id WHERE u.email LIKE $1 AND NOT e.is_demo`, [TEST_EMAIL_LIKE])).rows.map((r) => r.id);
    const b = await db.query(`DELETE FROM bookings WHERE client_email LIKE $1 OR expert_id = ANY($2)`, [TEST_EMAIL_LIKE, experts]);
    if (experts.length) {
      await db.query(`DELETE FROM events WHERE expert_id = ANY($1)`, [experts]);
      await db.query(`DELETE FROM experts WHERE id = ANY($1)`, [experts]);
    }
    const u = await db.query(`DELETE FROM users WHERE email LIKE $1 AND NOT is_demo`, [TEST_EMAIL_LIKE]);
    await db.query(`DELETE FROM email_outbox WHERE to_email LIKE $1`, [TEST_EMAIL_LIKE]);
    return { bookings: b.rowCount ?? 0, users: u.rowCount ?? 0 };
  } finally {
    await db.end();
  }
}
