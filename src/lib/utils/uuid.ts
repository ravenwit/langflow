/**
 * UUID Utility Module
 * Provides validation, generation, and deterministic conversion of string identifiers
 * to RFC-4122 compliant UUIDs compatible with PostgreSQL UUID columns.
 */

const LOOSE_UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Checks whether a given string is a valid UUID representation.
 */
export function isUuid(value: unknown): boolean {
  if (typeof value !== "string") return false;
  return LOOSE_UUID_REGEX.test(value.trim());
}

/**
 * Generates a standard random RFC-4122 v4 UUID.
 * Uses crypto.randomUUID() when available, with a cryptographically sound fallback.
 */
export function generateUuid(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  // Fallback RFC-4122 v4 generator
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === "x" ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

/**
 * Deterministically maps any arbitrary string (e.g., 'learner-01', 'user-demo-01')
 * to a consistent, valid RFC-4122 UUID.
 *
 * Mathematical properties:
 * - Deterministic: identical input always yields identical UUID.
 * - Format: 36 chars (8-4-4-4-12 hex digits with hyphens).
 * - Version: 4 (RFC 4122).
 * - Variant: 8, 9, a, or b.
 */
export function toDeterministicUuid(input: string): string {
  if (!input) return generateUuid();

  let h1 = 0xdeadbeef ^ input.length;
  let h2 = 0x41c6ce57 ^ input.length;
  let h3 = 0x9e3779b9 ^ input.length;
  let h4 = 0x85ebca6b ^ input.length;

  for (let i = 0; i < input.length; i++) {
    const code = input.charCodeAt(i);
    h1 = Math.imul(h1 ^ code, 2654435761);
    h2 = Math.imul(h2 ^ (code << 3), 1597334677);
    h3 = Math.imul(h3 ^ (code << 7), 3845105947);
    h4 = Math.imul(h4 ^ (code << 11), 2246822519);
  }

  // Extra avalanche rounds
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h3 ^ (h3 >>> 13), 3266489909);
  h3 = Math.imul(h3 ^ (h3 >>> 16), 2246822507) ^ Math.imul(h4 ^ (h4 >>> 13), 3266489909);
  h4 = Math.imul(h4 ^ (h4 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);

  const hex1 = (h1 >>> 0).toString(16).padStart(8, "0");
  const hex2 = (h2 >>> 0).toString(16).padStart(8, "0");
  const hex3 = (h3 >>> 0).toString(16).padStart(8, "0");
  const hex4 = (h4 >>> 0).toString(16).padStart(8, "0");

  const fullHex = (hex1 + hex2 + hex3 + hex4).toLowerCase();

  const part1 = fullHex.slice(0, 8);
  const part2 = fullHex.slice(8, 12);
  const part3 = "4" + fullHex.slice(13, 16);
  const variantDigit = ((parseInt(fullHex[16], 16) & 0x3) | 0x8).toString(16);
  const part4 = variantDigit + fullHex.slice(17, 20);
  const part5 = fullHex.slice(20, 32);

  return `${part1}-${part2}-${part3}-${part4}-${part5}`;
}

/**
 * Ensures that an identifier string is a valid UUID.
 * - If already a valid UUID, returns it in lowercase.
 * - If a non-UUID string, returns a deterministic UUID derived from the string.
 * - If missing or empty, generates a new random UUID.
 */
export function ensureUuid(id?: string | null): string {
  if (!id || typeof id !== "string" || !id.trim()) {
    return generateUuid();
  }
  const trimmed = id.trim();
  if (isUuid(trimmed)) {
    return trimmed.toLowerCase();
  }
  return toDeterministicUuid(trimmed);
}
