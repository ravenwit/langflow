import { describe, it, expect } from "vitest";
import { isUuid, generateUuid, toDeterministicUuid, ensureUuid } from "@/lib/utils/uuid";

describe("UUID Utility Module", () => {
  const sampleUuid = "123e4567-e89b-12d3-a456-426614174000";

  describe("isUuid", () => {
    it("recognizes standard lowercase UUIDs", () => {
      expect(isUuid(sampleUuid)).toBe(true);
    });

    it("recognizes uppercase UUIDs", () => {
      expect(isUuid(sampleUuid.toUpperCase())).toBe(true);
    });

    it("rejects non-UUID strings like learner-01", () => {
      expect(isUuid("learner-01")).toBe(false);
      expect(isUuid("user-demo-01")).toBe(false);
      expect(isUuid("")).toBe(false);
      expect(isUuid(null)).toBe(false);
      expect(isUuid(undefined)).toBe(false);
    });
  });

  describe("generateUuid", () => {
    it("generates a 36-character RFC 4122 compliant UUID", () => {
      const id = generateUuid();
      expect(id).toHaveLength(36);
      expect(isUuid(id)).toBe(true);
    });
  });

  describe("toDeterministicUuid", () => {
    it("deterministically maps the same string to the identical UUID", () => {
      const uuid1 = toDeterministicUuid("learner-01");
      const uuid2 = toDeterministicUuid("learner-01");
      expect(uuid1).toBe(uuid2);
      expect(isUuid(uuid1)).toBe(true);
      expect(uuid1).toHaveLength(36);
    });

    it("generates distinct UUIDs for distinct inputs", () => {
      const uuid1 = toDeterministicUuid("learner-01");
      const uuid2 = toDeterministicUuid("learner-02");
      expect(uuid1).not.toBe(uuid2);
    });

    it("satisfies mathematical UUID structure invariants", () => {
      const uuid = toDeterministicUuid("test-user-alpha");
      // 8-4-4-4-12 structure
      const parts = uuid.split("-");
      expect(parts).toHaveLength(5);
      expect(parts[0]).toHaveLength(8);
      expect(parts[1]).toHaveLength(4);
      expect(parts[2]).toHaveLength(4);
      expect(parts[3]).toHaveLength(4);
      expect(parts[4]).toHaveLength(12);

      // Version 4 check
      expect(parts[2][0]).toBe("4");
      // Variant check (8, 9, a, or b)
      expect(["8", "9", "a", "b"]).toContain(parts[3][0]);
    });
  });

  describe("ensureUuid", () => {
    it("returns valid UUIDs as-is (in lowercase)", () => {
      expect(ensureUuid(sampleUuid)).toBe(sampleUuid.toLowerCase());
      expect(ensureUuid(sampleUuid.toUpperCase())).toBe(sampleUuid.toLowerCase());
    });

    it("converts learner-01 to a valid deterministic UUID", () => {
      const res = ensureUuid("learner-01");
      expect(isUuid(res)).toBe(true);
      expect(res).toBe(toDeterministicUuid("learner-01"));
    });

    it("generates a new UUID when given empty or undefined input", () => {
      const res1 = ensureUuid("");
      const res2 = ensureUuid(null);
      const res3 = ensureUuid(undefined);
      expect(isUuid(res1)).toBe(true);
      expect(isUuid(res2)).toBe(true);
      expect(isUuid(res3)).toBe(true);
    });
  });
});
