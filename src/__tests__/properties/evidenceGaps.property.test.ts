import { describe, it, expect } from "vitest";
import * as fc from "fast-check";
import { EvidenceGapServiceImpl } from "@/services/EvidenceGapService";
import { DataSourceType, MessageStatus } from "@/types";
import type { EvidenceRecord } from "@/types";

const service = new EvidenceGapServiceImpl();

// --- Custom Arbitraries ---

const arbNotificationRecord: fc.Arbitrary<EvidenceRecord> = fc.record({
  id: fc.uuid(),
  sender: fc.string({ minLength: 1, maxLength: 50 }),
  content: fc.string({ minLength: 1, maxLength: 200 }),
  timestamp: fc.integer({ min: 1_000_000_000_000, max: 2_000_000_000_000 }),
  sources: fc.constant([DataSourceType.NOTIFICATION_LOG]),
  status: fc.constant(null),
  hashMD5: fc.hexaString({ minLength: 32, maxLength: 32 }),
  hashSHA256: fc.hexaString({ minLength: 64, maxLength: 64 }),
  isUserDeleted: fc.constant(false),
});

const arbDbRecord: fc.Arbitrary<EvidenceRecord> = fc.record({
  id: fc.uuid(),
  sender: fc.string({ minLength: 1, maxLength: 50 }),
  content: fc.string({ minLength: 1, maxLength: 200 }),
  timestamp: fc.integer({ min: 1_000_000_000_000, max: 2_000_000_000_000 }),
  sources: fc.constant([DataSourceType.DECRYPTED_DATABASE]),
  status: fc.constantFrom(MessageStatus.READ, MessageStatus.DELIVERED, MessageStatus.DELETED),
  hashMD5: fc.hexaString({ minLength: 32, maxLength: 32 }),
  hashSHA256: fc.hexaString({ minLength: 64, maxLength: 64 }),
  isUserDeleted: fc.constant(false),
});

/**
 * Helper: checks if a notification record matches any DB record using
 * the deduplication matching criteria (same sender, same content,
 * timestamp within 2000ms). Uses greedy matching with tracking to
 * mirror the service implementation.
 */
function computeExpectedGaps(
  notifications: EvidenceRecord[],
  dbRecords: EvidenceRecord[]
): Set<string> {
  const usedDbIndexes = new Set<number>();
  const gapIds = new Set<string>();

  for (const notif of notifications) {
    const matchIdx = dbRecords.findIndex(
      (db, i) =>
        !usedDbIndexes.has(i) &&
        db.sender === notif.sender &&
        db.content === notif.content &&
        Math.abs(db.timestamp - notif.timestamp) <= 2000
    );

    if (matchIdx !== -1) {
      usedDbIndexes.add(matchIdx);
    } else {
      gapIds.add(notif.id);
    }
  }

  return gapIds;
}

// Feature: investigators-dashboard, Property 10: Evidence gap detection correctness
describe("Property 10: Evidence gap detection correctness", () => {
  /**
   * Validates: Requirements 4.1, 4.4
   *
   * For any pair of Notification Log records and Decrypted Database records,
   * the gap detection algorithm should identify exactly those notification
   * records that have no matching database record (using the deduplication
   * matching criteria), and the gap count should equal the number of
   * identified gaps.
   */

  it("every gap corresponds to a notification record with no matching DB record", () => {
    fc.assert(
      fc.property(
        fc.array(arbNotificationRecord, { minLength: 0, maxLength: 20 }),
        fc.array(arbDbRecord, { minLength: 0, maxLength: 20 }),
        (notifications, dbRecords) => {
          const gaps = service.detectGaps(notifications, dbRecords);
          const expectedGapIds = computeExpectedGaps(notifications, dbRecords);

          // Every returned gap must be an unmatched notification
          for (const gap of gaps) {
            expect(expectedGapIds.has(gap.notificationRecordId)).toBe(true);
          }

          // Every returned gap must reference a real notification record
          const notifIds = new Set(notifications.map((n) => n.id));
          for (const gap of gaps) {
            expect(notifIds.has(gap.notificationRecordId)).toBe(true);
          }
        }
      ),
      { numRuns: 100 }
    );
  });

  it("gap count equals the number of unmatched notification records", () => {
    fc.assert(
      fc.property(
        fc.array(arbNotificationRecord, { minLength: 0, maxLength: 20 }),
        fc.array(arbDbRecord, { minLength: 0, maxLength: 20 }),
        (notifications, dbRecords) => {
          const gaps = service.detectGaps(notifications, dbRecords);
          const expectedGapIds = computeExpectedGaps(notifications, dbRecords);

          expect(gaps.length).toBe(expectedGapIds.size);
        }
      ),
      { numRuns: 100 }
    );
  });

  it("when all notifications have matching DB records, gaps should be empty", () => {
    fc.assert(
      fc.property(
        fc.array(
          fc.record({
            sender: fc.string({ minLength: 1, maxLength: 50 }),
            content: fc.string({ minLength: 1, maxLength: 200 }),
            baseTimestamp: fc.integer({ min: 1_000_000_000_000, max: 1_999_999_998_000 }),
            offset: fc.integer({ min: 0, max: 2000 }),
            status: fc.constantFrom(MessageStatus.READ, MessageStatus.DELIVERED, MessageStatus.DELETED),
          }),
          { minLength: 1, maxLength: 15 }
        ),
        (pairs) => {
          const notifications: EvidenceRecord[] = pairs.map((p, i) => ({
            id: `notif-${i}`,
            sender: p.sender,
            content: p.content,
            timestamp: p.baseTimestamp,
            sources: [DataSourceType.NOTIFICATION_LOG],
            status: null,
            hashMD5: "a".repeat(32),
            hashSHA256: "b".repeat(64),
            isUserDeleted: false,
          }));

          const dbRecords: EvidenceRecord[] = pairs.map((p, i) => ({
            id: `db-${i}`,
            sender: p.sender,
            content: p.content,
            timestamp: p.baseTimestamp + p.offset,
            sources: [DataSourceType.DECRYPTED_DATABASE],
            status: p.status,
            hashMD5: "c".repeat(32),
            hashSHA256: "d".repeat(64),
            isUserDeleted: false,
          }));

          const gaps = service.detectGaps(notifications, dbRecords);
          expect(gaps).toHaveLength(0);
        }
      ),
      { numRuns: 100 }
    );
  });

  it("when no notifications match any DB records, all notifications should be gaps", () => {
    fc.assert(
      fc.property(
        fc.array(
          fc.record({
            sender: fc.string({ minLength: 1, maxLength: 50 }),
            content: fc.string({ minLength: 1, maxLength: 200 }),
            timestamp: fc.integer({ min: 1_000_000_000_000, max: 1_500_000_000_000 }),
          }),
          { minLength: 1, maxLength: 15 }
        ),
        fc.array(
          fc.record({
            sender: fc.string({ minLength: 1, maxLength: 50 }),
            content: fc.string({ minLength: 1, maxLength: 200 }),
            timestamp: fc.integer({ min: 1_700_000_000_000, max: 2_000_000_000_000 }),
          }),
          { minLength: 1, maxLength: 15 }
        ),
        (notifData, dbData) => {
          // Timestamps are in non-overlapping ranges (gap > 2000ms guaranteed)
          const notifications: EvidenceRecord[] = notifData.map((n, i) => ({
            id: `notif-${i}`,
            sender: n.sender,
            content: n.content,
            timestamp: n.timestamp,
            sources: [DataSourceType.NOTIFICATION_LOG],
            status: null,
            hashMD5: "a".repeat(32),
            hashSHA256: "b".repeat(64),
            isUserDeleted: false,
          }));

          const dbRecords: EvidenceRecord[] = dbData.map((d, i) => ({
            id: `db-${i}`,
            sender: d.sender,
            content: d.content,
            timestamp: d.timestamp,
            sources: [DataSourceType.DECRYPTED_DATABASE],
            status: MessageStatus.READ,
            hashMD5: "c".repeat(32),
            hashSHA256: "d".repeat(64),
            isUserDeleted: false,
          }));

          const gaps = service.detectGaps(notifications, dbRecords);

          // All notifications should be gaps since timestamps don't overlap
          expect(gaps).toHaveLength(notifications.length);

          // Each gap should reference a notification record
          const gapIds = new Set(gaps.map((g) => g.notificationRecordId));
          for (const notif of notifications) {
            expect(gapIds.has(notif.id)).toBe(true);
          }
        }
      ),
      { numRuns: 100 }
    );
  });
});
