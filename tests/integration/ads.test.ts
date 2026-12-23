import { afterAll, afterEach, describe, expect, it, vi } from "vitest";
import { closePool, pool } from "../../src/lib/db";

// Sesję podmieniamy; rola i tak jest czytana z bazy (currentUser), a nie z tokenu.
const session = vi.hoisted(() => ({ userId: null as string | null, calls: 0 }));
vi.mock("next-auth", () => ({
  getServerSession: async () => {
    session.calls++;
    return session.userId ? { user: { id: session.userId, role: "admin" } } : null;
  },
}));
vi.mock("next-auth/providers/credentials", () => ({ default: () => ({}) }));

const { canAccessAds, currentUser } = await import("../../src/server/auth");

const userId = async (email: string): Promise<string> => (await pool().query<{ id: string }>(`SELECT id FROM users WHERE email = $1`, [email])).rows[0].id;
const env = (demo: boolean, flag: boolean, base = "http://localhost:3000") => {
  vi.stubEnv("DEMO_MODE", String(demo));
  vi.stubEnv("ENABLE_ADS_WORKSPACE", String(flag));
  vi.stubEnv("PUBLIC_BASE_URL", base);
};

afterEach(() => {
  vi.unstubAllEnvs();
  session.userId = null;
  session.calls = 0;
});
afterAll(closePool);

describe("canAccessAds", () => {
  it("lokalne demo: dostęp bez logowania (sesja nie jest nawet sprawdzana)", async () => {
    env(true, false);
    expect(await canAccessAds()).toBe(true);
    expect(session.calls).toBe(0);
  });

  it("DEMO_MODE poza localhost nie jest trybem demo → bez flagi odmowa", async () => {
    env(true, false, "https://openprofile.example");
    expect(await canAccessAds()).toBe(false);
  });

  it("poza demo, bez flagi: odmowa nawet dla administratora", async () => {
    env(false, false, "https://openprofile.example");
    await pool().query(`UPDATE users SET is_demo = false WHERE email = 'admin@demo.openprofile.test'`);
    try {
      session.userId = await userId("admin@demo.openprofile.test");
      expect(await canAccessAds()).toBe(false);
    } finally {
      await pool().query(`UPDATE users SET is_demo = true WHERE email = 'admin@demo.openprofile.test'`);
    }
  });

  it("poza demo, z flagą: odmowa bez sesji i dla zwykłego właściciela profilu", async () => {
    env(false, true, "https://openprofile.example");
    expect(await canAccessAds()).toBe(false);
    await pool().query(`UPDATE users SET is_demo = false WHERE email = 'tomasz@demo.openprofile.test'`);
    try {
      // Token twierdzi „admin”, ale rola pochodzi z bazy.
      session.userId = await userId("tomasz@demo.openprofile.test");
      expect((await currentUser())?.role).toBe("owner");
      expect(await canAccessAds()).toBe(false);
    } finally {
      await pool().query(`UPDATE users SET is_demo = true WHERE email = 'tomasz@demo.openprofile.test'`);
    }
  });

  it("poza demo, z flagą: dostęp tylko dla zalogowanego administratora", async () => {
    env(false, true, "https://openprofile.example");
    await pool().query(`UPDATE users SET is_demo = false WHERE email = 'admin@demo.openprofile.test'`);
    try {
      session.userId = await userId("admin@demo.openprofile.test");
      expect(await canAccessAds()).toBe(true);
    } finally {
      await pool().query(`UPDATE users SET is_demo = true WHERE email = 'admin@demo.openprofile.test'`);
    }
  });

  it("konto demonstracyjne nie działa poza trybem demo", async () => {
    env(false, true, "https://openprofile.example");
    session.userId = await userId("admin@demo.openprofile.test");
    expect(await currentUser()).toBeNull();
    expect(await canAccessAds()).toBe(false);
  });
});
