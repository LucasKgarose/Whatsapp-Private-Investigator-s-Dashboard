import { describe, it, expect } from "vitest";
import { hashService, buildCanonicalString } from "./HashService";

describe("HashService", () => {
  describe("buildCanonicalString", () => {
    it("builds canonical string from sender, content, and timestamp", () => {
      const result = buildCanonicalString("Alice", "Hello", 1700000000000);
      expect(result).toBe("Alice|Hello|1700000000000");
    });

    it("handles empty strings", () => {
      const result = buildCanonicalString("", "", 0);
      expect(result).toBe("||0");
    });

    it("handles special characters in content", () => {
      const result = buildCanonicalString(
        "Bob",
        "Hello|World",
        1700000000000
      );
      expect(result).toBe("Bob|Hello|World|1700000000000");
    });
  });

  describe("computeMD5", () => {
    it("returns a 32-character hex string", () => {
      const hash = hashService.computeMD5("test");
      expect(hash).toHaveLength(32);
      expect(hash).toMatch(/^[0-9a-f]{32}$/);
    });

    it("returns deterministic results", () => {
      const input = "Alice|Hello World|1700000000000";
      const hash1 = hashService.computeMD5(input);
      const hash2 = hashService.computeMD5(input);
      expect(hash1).toBe(hash2);
    });

    it("produces known MD5 hash for 'test'", () => {
      // MD5("test") = 098f6bcd4621d373cade4e832627b4f6
      expect(hashService.computeMD5("test")).toBe(
        "098f6bcd4621d373cade4e832627b4f6"
      );
    });
  });

  describe("computeSHA256", () => {
    it("returns a 64-character hex string", async () => {
      const hash = await hashService.computeSHA256("test");
      expect(hash).toHaveLength(64);
      expect(hash).toMatch(/^[0-9a-f]{64}$/);
    });

    it("returns deterministic results", async () => {
      const input = "Alice|Hello World|1700000000000";
      const hash1 = await hashService.computeSHA256(input);
      const hash2 = await hashService.computeSHA256(input);
      expect(hash1).toBe(hash2);
    });

    it("produces known SHA-256 hash for 'test'", async () => {
      // SHA-256("test") = 9f86d081884c7d659a2feaa0c55ad015a3bf4f1b2b0b822cd15d6c15b0f00a08
      const hash = await hashService.computeSHA256("test");
      expect(hash).toBe(
        "9f86d081884c7d659a2feaa0c55ad015a3bf4f1b2b0b822cd15d6c15b0f00a08"
      );
    });
  });
});
