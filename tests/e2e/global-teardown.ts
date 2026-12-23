import { cleanupDevDb } from "./helpers";

/** Ostatnia linia sprzątania — także wtedy, gdy test przerwał się przed własnym afterAll. */
export default async function globalTeardown(): Promise<void> {
  await cleanupDevDb();
}
