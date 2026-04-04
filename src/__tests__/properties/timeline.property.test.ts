import { describe, it, expect } from "vitest";
import * as fc from "fast-check";
import { DeduplicationServiceImpl } from "@/services/DeduplicationService";
import { DataSourceType, MessageStatus } from "@/types";
import type { EvidenceRecord } from "@/types";

const service = new DeduplicationServiceImpl();

// --- Custom Arbitraries ---

const arbEvidenceRecord = (
  sourceOverride?: DataSourceType
): fc.Arbitrary<EvidenceRecord> =>
  fc.record({
    id: fc.uuid(),
    sender: fc.string({ minLength: 1, maxLength: 50 }),
    content: fc.string({ minLength: 1, maxLength: 200 }),
    timestamp: fc.integer({ min: 1_000_000_000_000, max: 2_000_000_000_000 }),
    sources: fc.constant(
      sourceOverride
        ? [sourceOverride]
        : [DataSourceType.NOTIFICATION_LOG]
    ),
    status: sourceOverride === DataSourceType.DECRYPTED_DATABASE
      ? fc.constantFrom(MessageStatus.READ, MessageStatus.DELIVERED, MessageStatus.DELETED)
      : fc.constant(null),
    hashMD5: fc.hexaString({ minLength: 32, maxLength: 32 }),
    hashSHA256: fc.hexaString({ minLength: 64, maxLength: 64 }),
    isUserDeleted: fc.constant(false),
  });

const arbNotificationRecord = arbEvidenceRecord(DataSourceType.NOTIFICATION_LOG);
const arbDbRecord = arbEvidenceRecord(DataSourceType.DECRYPTED_DATABASE);

// Feature: investigators-dashboard, Property 13: Timeline sorting invariant
describe("Property 13: Timeline sorting invariant", () => {
  /**
   * Validates: Requirements 5.1
   *
   * For any set of EvidenceRecords from any combination of sources, the merged
   * timeline should be sorted in ascending order by timestamp — that is, for
   * every consecutive pair of records (r[i], r[i+1]),
   * r[i].timestamp <= r[i+1].timestamp.
   */
  it("merged timeline is always sorted by timestamp ascending", () => {
    fc.assert(
      fc.property(
        fc.array(arbNotificationRecord, { minLength: 0, maxLength: 20 }),
        fc.array(arbDbRecord, { minLength: 0, maxLength: 20 }),
        (notifications, dbRecords) => {
          const result = service.mergeAndDeduplicate(notifications, dbRecords);

          for (let i = 1; i < result.length; i++) {
            expect(result[i]!.timestamp).toBeGreaterThanOrEqual(
              result[i - 1]!.timestamp
            );
          }
        }
      ),
      { numRuns: 100 }
    );
  });
});


// Feature: investigators-dashboard, Property 14: Deduplication correctness
describe("Property 14: Deduplication correctness", () => {
  /**
   * Validates: Requirements 5.2, 5.3
   *
   * For any pair of records where one is from NOTIFICATION_LOG and one is from
   * DECRYPTED_DATABASE, if they share the same sender, same content, and their
   * timestamps differ by at most 2000ms, then the merged timeline should
   * contain exactly one EvidenceRecord with sources containing both
   * NOTIFICATION_LOG and DECRYPTED_DATABASE. Conversely, if any of those
   * criteria do not match, both records should appear separately.
   */

  it("matching records (same sender, content, timestamp within 2000ms) are merged into one with both sources", () => {
    fc.assert(
      fc.property(
        fc.string({ minLength: 1, maxLength: 50 }),
        fc.string({ minLength: 1, maxLength: 200 }),
        fc.integer({ min: 1_000_000_000_000, max: 1_999_999_998_000 }),
        fc.integer({ min: 0, max: 2000 }),
        fc.constantFrom(MessageStatus.READ, MessageStatus.DELIVERED, MessageStatus.DELETED),
        (sender, content, baseTimestamp, offset, status) => {
          const notif: EvidenceRecord = {
            id: crypto.randomUUID(),
            sender,
            content,
            timestamp: baseTimestamp,
            sources: [DataSourceType.NOTIFICATION_LOG],
            status: null,
            hashMD5: "a".repeat(32),
            hashSHA256: "b".repeat(64),
            isUserDeleted: false,
          };

          const db: EvidenceRecord = {
            id: crypto.randomUUID(),
            sender,
            content,
            timestamp: baseTimestamp + offset,
            sources: [DataSourceType.DECRYPTED_DATABASE],
            status,
            hashMD5: "c".repeat(32),
            hashSHA256: "d".repeat(64),
            isUserDeleted: false,
          };

          const result = service.mergeAndDeduplicate([notif], [db]);

          // Should produce exactly one merged record
          expect(result).toHaveLength(1);
          expect(result[0]!.sources).toContain(DataSourceType.NOTIFICATION_LOG);
          expect(result[0]!.sources).toContain(DataSourceType.DECRYPTED_DATABASE);
        }
      ),
      { numRuns: 100 }
    );
  });

  it("non-matching records (different sender) appear separately", () => {
    fc.assert(
      fc.property(
        fc.string({ minLength: 1, maxLength: 25 }),
        fc.string({ minLength: 1, maxLength: 25 }),
        fc.string({ minLength: 1, maxLength: 200 }),
        fc.integer({ min: 1_000_000_000_000, max: 2_000_000_000_000 }),
        fc.constantFrom(MessageStatus.READ, MessageStatus.DELIVERED, MessageStatus.DELETED),
        (sender1, sender2, content, timestamp, status) => {
          // Ensure senders are actually different
          fc.pre(sender1 !== sender2);

          const notif: EvidenceRecord = {
            id: crypto.randomUUID(),
            sender: sender1,
            content,
            timestamp,
            sources: [DataSourceType.NOTIFICATION_LOG],
            status: null,
            hashMD5: "a".repeat(32),
            hashSHA256: "b".repeat(64),
            isUserDeleted: false,
          };

          const db: EvidenceRecord = {
            id: crypto.randomUUID(),
            sender: sender2,
            content,
            timestamp,
            sources: [DataSourceType.DECRYPTED_DATABASE],
            status,
            hashMD5: "c".repeat(32),
            hashSHA256: "d".repeat(64),
            isUserDeleted: false,
          };

          const result = service.mergeAndDeduplicate([notif], [db]);

          expect(result).toHaveLength(2);
          // Each should have only its own source
          const notifResult = result.find((r) =>
            r.sources.length === 1 && r.sources[0] === DataSourceType.NOTIFICATION_LOG
          );
          const dbResult = result.find((r) =>
            r.sources.length === 1 && r.sources[0] === DataSourceType.DECRYPTED_DATABASE
          );
          expect(notifResult).toBeDefined();
          expect(dbResult).toBeDefined();
        }
      ),
      { numRuns: 100 }
    );
  });

  it("non-matching records (different content) appear separately", () => {
    fc.assert(
      fc.property(
        fc.string({ minLength: 1, maxLength: 50 }),
        fc.string({ minLength: 1, maxLength: 100 }),
        fc.string({ minLength: 1, maxLength: 100 }),
        fc.integer({ min: 1_000_000_000_000, max: 2_000_000_000_000 }),
        fc.constantFrom(MessageStatus.READ, MessageStatus.DELIVERED, MessageStatus.DELETED),
        (sender, content1, content2, timestamp, status) => {
          fc.pre(content1 !== content2);

          const notif: EvidenceRecord = {
            id: crypto.randomUUID(),
            sender,
            content: content1,
            timestamp,
            sources: [DataSourceType.NOTIFICATION_LOG],
            status: null,
            hashMD5: "a".repeat(32),
            hashSHA256: "b".repeat(64),
            isUserDeleted: false,
          };

          const db: EvidenceRecord = {
            id: crypto.randomUUID(),
            sender,
            content: content2,
            timestamp,
            sources: [DataSourceType.DECRYPTED_DATABASE],
            status,
            hashMD5: "c".repeat(32),
            hashSHA256: "d".repeat(64),
            isUserDeleted: false,
          };

          const result = service.mergeAndDeduplicate([notif], [db]);

          expect(result).toHaveLength(2);
        }
      ),
      { numRuns: 100 }
    );
  });

  it("non-matching records (timestamp difference > 2000ms) appear separately", () => {
    fc.assert(
      fc.property(
        fc.string({ minLength: 1, maxLength: 50 }),
        fc.string({ minLength: 1, maxLength: 200 }),
        fc.integer({ min: 1_000_000_000_000, max: 1_999_999_990_000 }),
        fc.integer({ min: 2001, max: 10000 }),
        fc.constantFrom(MessageStatus.READ, MessageStatus.DELIVERED, MessageStatus.DELETED),
        (sender, content, baseTimestamp, offset, status) => {
          const notif: EvidenceRecord = {
            id: crypto.randomUUID(),
            sender,
            content,
            timestamp: baseTimestamp,
            sources: [DataSourceType.NOTIFICATION_LOG],
            status: null,
            hashMD5: "a".repeat(32),
            hashSHA256: "b".repeat(64),
            isUserDeleted: false,
          };

          const db: EvidenceRecord = {
            id: crypto.randomUUID(),
            sender,
            content,
            timestamp: baseTimestamp + offset,
            sources: [DataSourceType.DECRYPTED_DATABASE],
            status,
            hashMD5: "c".repeat(32),
            hashSHA256: "d".repeat(64),
            isUserDeleted: false,
          };

          const result = service.mergeAndDeduplicate([notif], [db]);

          expect(result).toHaveLength(2);
        }
      ),
      { numRuns: 100 }
    );
  });
});
