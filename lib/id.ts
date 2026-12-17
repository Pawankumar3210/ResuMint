/**
 * Generates a client-safe unique id for repeatable entries (education,
 * experience, projects, etc). Falls back gracefully if crypto.randomUUID
 * isn't available (older Safari, non-secure contexts).
 */
export function createId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    try {
      return crypto.randomUUID();
    } catch {
      // Some browsers expose randomUUID but reject calls outside a secure context.
    }
  }
  return `id-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}
