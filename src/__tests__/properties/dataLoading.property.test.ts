import { describe, it, expect } from "vitest";
import * as fc from "fast-check";
import { hashService } from "../../services/HashService";
import {
  parseNotificationLogJSON,
  parseDecryptedDatabaseJSON,
  LoadError,
} from "../../services/DataLoaderService";
import { MessageStatus } from "../../types";

// Feature: investigators-dashboard, Property 7: Hash computation determinism
describe("Property 7: Hash computation determinism", () => {
  /**
   * Validates: Requirements 3.3
   *
   * For any EvidenceRecord, computing the MD5 and SHA-256 hashes twice on the
   * same record content should produce identical results, and the hash values
   * should be non-empty strings.
   */
  it("computing MD5 and SHA-256 twice on the same content produces identical non-empty results", async () => {
    await fc.assert(
      fc.asyncProperty(fc.string(), async (content) => {
        // MD5 determinism
        const md5First = hashService.computeMD5(content);
        const md5Second = hashService.computeMD5(content);
        expect(md5First).toBe(md5Second);

        // SHA-256 determinism
        const sha256First = await hashService.computeSHA256(content);
        const sha256Second = await hashService.computeSHA256(content);
        expect(sha256First).toBe(sha256Second);

        // Non-empty
        expect(md5First.length).toBeGreaterThan(0);
        expect(sha256First.length).toBeGreaterThan(0);

        // MD5 is 32 hex chars
        expect(md5First).toMatch(/^[0-9a-f]{32}$/);

        // SHA-256 is 64 hex chars
        expect(sha256First).toMatch(/^[0-9a-f]{64}$/);
      }),
      { numRuns: 100 }
    );
  });
});


// --- Custom Arbitraries ---

const arbNotificationEntry = fc.record({
  id: fc.uuid(),
  sender: fc.string({ minLength: 1, maxLength: 50 }),
  content: fc.string({ minLength: 1, maxLength: 200 }),
  timestamp: fc.integer({ min: 1_000_000_000_000, max: 2_000_000_000_000 }),
  appPackage: fc.string({ minLength: 1, maxLength: 100 }),
});

const arbDecryptedDbEntry = fc.record({
  id: fc.uuid(),
  sender: fc.string({ minLength: 1, maxLength: 50 }),
  content: fc.string({ minLength: 1, maxLength: 200 }),
  timestamp: fc.integer({ min: 1_000_000_000_000, max: 2_000_000_000_000 }),
  status: fc.constantFrom(
    MessageStatus.READ,
    MessageStatus.DELIVERED,
    MessageStatus.DELETED
  ),
  isDeleted: fc.boolean(),
  readTimestamp: fc.option(
    fc.integer({ min: 1_000_000_000_000, max: 2_000_000_000_000 }),
    { nil: null }
  ),
  deliveredTimestamp: fc.option(
    fc.integer({ min: 1_000_000_000_000, max: 2_000_000_000_000 }),
    { nil: null }
  ),
});

// Feature: investigators-dashboard, Property 5: Notification Log parsing preserves all entries
describe("Property 5: Notification Log parsing preserves all entries", () => {
  /**
   * Validates: Requirements 3.1
   *
   * For any valid Notification Log JSON containing N entries, parsing should
   * produce exactly N entries, each with sender, content, and timestamp
   * matching the corresponding input entry.
   */
  it("parsing a valid notification log JSON preserves all N entries with matching fields", () => {
    fc.assert(
      fc.property(
        fc.array(arbNotificationEntry, { minLength: 0, maxLength: 30 }),
        (entries) => {
          const json = JSON.stringify({
            deviceIMEI: "test",
            exportDate: 1700000000000,
            entries,
          });

          const result = parseNotificationLogJSON(json);

          // Exactly N entries
          expect(result).toHaveLength(entries.length);

          // Each entry preserves sender, content, and timestamp
          for (let i = 0; i < entries.length; i++) {
            const r = result[i]!;
            const e = entries[i]!;
            expect(r.sender).toBe(e.sender);
            expect(r.content).toBe(e.content);
            expect(r.timestamp).toBe(e.timestamp);
            expect(r.id).toBe(e.id);
            expect(r.appPackage).toBe(e.appPackage);
          }
        }
      ),
      { numRuns: 100 }
    );
  });
});

// Feature: investigators-dashboard, Property 6: Decrypted Database parsing preserves entries and status metadata
describe("Property 6: Decrypted Database parsing preserves entries and status metadata", () => {
  /**
   * Validates: Requirements 3.2
   *
   * For any valid Decrypted Database JSON containing N entries, parsing should
   * produce exactly N records, each preserving sender, content, timestamp,
   * and status from the input.
   */
  it("parsing a valid decrypted database JSON preserves all N entries with status metadata", () => {
    fc.assert(
      fc.property(
        fc.array(arbDecryptedDbEntry, { minLength: 0, maxLength: 30 }),
        (entries) => {
          const json = JSON.stringify({
            deviceIMEI: "test",
            exportDate: 1700000000000,
            entries,
          });

          const result = parseDecryptedDatabaseJSON(json);

          // Exactly N entries
          expect(result).toHaveLength(entries.length);

          // Each entry preserves sender, content, timestamp, and status
          for (let i = 0; i < entries.length; i++) {
            const r = result[i]!;
            const e = entries[i]!;
            expect(r.sender).toBe(e.sender);
            expect(r.content).toBe(e.content);
            expect(r.timestamp).toBe(e.timestamp);
            expect(r.status).toBe(e.status);
            expect(r.isDeleted).toBe(e.isDeleted);
            expect(r.readTimestamp).toBe(e.readTimestamp);
            expect(r.deliveredTimestamp).toBe(e.deliveredTimestamp);
          }
        }
      ),
      { numRuns: 100 }
    );
  });
});

// Feature: investigators-dashboard, Property 8: Malformed JSON produces error
describe("Property 8: Malformed JSON produces error", () => {
  /**
   * Validates: Requirements 3.4
   *
   * For any string that is not valid JSON or does not conform to the expected
   * schema, the data loader should throw a LoadError (not a generic Error)
   * containing a descriptive message.
   */
  it("non-JSON strings throw LoadError from parseNotificationLogJSON", () => {
    fc.assert(
      fc.property(
        fc.string().filter((s) => {
          try {
            JSON.parse(s);
            return false;
          } catch {
            return true;
          }
        }),
        (malformed) => {
          expect(() => parseNotificationLogJSON(malformed)).toThrow(LoadError);
        }
      ),
      { numRuns: 100 }
    );
  });

  it("non-JSON strings throw LoadError from parseDecryptedDatabaseJSON", () => {
    fc.assert(
      fc.property(
        fc.string().filter((s) => {
          try {
            JSON.parse(s);
            return false;
          } catch {
            return true;
          }
        }),
        (malformed) => {
          expect(() => parseDecryptedDatabaseJSON(malformed)).toThrow(
            LoadError
          );
        }
      ),
      { numRuns: 100 }
    );
  });

  it("valid JSON with invalid schema throws LoadError from parseNotificationLogJSON", () => {
    fc.assert(
      fc.property(
        fc.oneof(
          // Missing entries field
          fc.record({
            deviceIMEI: fc.string(),
            exportDate: fc.integer(),
          }),
          // entries is not an array
          fc.record({
            deviceIMEI: fc.string(),
            exportDate: fc.integer(),
            entries: fc.string(),
          }),
          // Completely wrong shape
          fc.constant(42),
          fc.constant(null),
          fc.array(fc.integer())
        ),
        (invalidData) => {
          const json = JSON.stringify(invalidData);
          expect(() => parseNotificationLogJSON(json)).toThrow(LoadError);
        }
      ),
      { numRuns: 100 }
    );
  });

  it("valid JSON with invalid schema throws LoadError from parseDecryptedDatabaseJSON", () => {
    fc.assert(
      fc.property(
        fc.oneof(
          fc.record({
            deviceIMEI: fc.string(),
            exportDate: fc.integer(),
          }),
          fc.record({
            deviceIMEI: fc.string(),
            exportDate: fc.integer(),
            entries: fc.string(),
          }),
          fc.constant(42),
          fc.constant(null),
          fc.array(fc.integer())
        ),
        (invalidData) => {
          const json = JSON.stringify(invalidData);
          expect(() => parseDecryptedDatabaseJSON(json)).toThrow(LoadError);
        }
      ),
      { numRuns: 100 }
    );
  });
});
