import { fileURLToPath } from "node:url";
import { config as dotenv } from "dotenv";
import { defineConfig } from "vitest/config";

dotenv({ path: ".env", quiet: true });

// Testy integracyjne pracują na osobnej bazie: DATABASE_URL_TEST (lub TEST_DATABASE_URL) zastępuje DATABASE_URL.
const testDb = process.env.DATABASE_URL_TEST || process.env.TEST_DATABASE_URL;
if (testDb) {
  process.env.DATABASE_URL = testDb;
  process.env.OP_TEST_DB = "1";
}

export default defineConfig({
  // Alias „@/” jak w tsconfig.json — potrzebny testom modułów serwera Next (np. src/server/auth.ts).
  resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
  test: {
    environment: "node",
    include: ["tests/unit/**/*.test.ts", "tests/integration/**/*.test.ts"],
    globalSetup: ["tests/integration/setup.ts"],
    testTimeout: 30_000,
    hookTimeout: 120_000,
    fileParallelism: false,
    env: testDb ? { DATABASE_URL: testDb } : {},
  },
});
