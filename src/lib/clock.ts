/**
 * Kontrolowany zegar. W testach ustawiany przez setNow() albo zmienną OP_FAKE_NOW (ISO).
 * OP_FAKE_NOW jest ignorowane w produkcji bez trybu demo.
 */
let override: Date | null = null;

export function setNow(d: Date | string | null): void {
  override = d == null ? null : new Date(d);
}

export function now(): Date {
  if (override) return new Date(override.getTime());
  const fake = process.env.OP_FAKE_NOW;
  if (fake && process.env.NODE_ENV !== "production") return new Date(fake);
  return new Date();
}
