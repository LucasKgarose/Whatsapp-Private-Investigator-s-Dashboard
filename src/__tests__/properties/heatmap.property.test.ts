import { describe, it, expect, vi, beforeEach } from "vitest";
import * as fc from "fast-check";
import { renderHook, act } from "@testing-library/react";
import { HeatmapServiceImpl } from "@/services/HeatmapService";
import { DataSourceType, MessageStatus } from "@/types";
import type { EvidenceRecord } from "@/types";

vi.mock("@/services/DeduplicationService", () => ({
  deduplicationService: {
    mergeAndDeduplicate: vi.fn(),
  },
}));

import { deduplicationService } from "@/services/DeduplicationService";
import { useTimeline } from "@/hooks/useTimeline";

const service = new HeatmapServiceImpl();

// --- Custom Arbitraries ---

const arbEvidenceRecord: fc.Arbitrary<EvidenceRecord> = fc.record({
  id: fc.uuid(),
  sender: fc.string({ minLength: 1, maxLength: 50 }),
  content: fc.string({ minLength: 1, maxLength: 200 }),
  timestamp: fc.integer({ min: 1_000_000_000_000, max: 2_000_000_000_000 }),
  sources: fc.subarray(
    [DataSourceType.NOTIFICATION_LOG, DataSourceType.DECRYPTED_DATABASE],
    { minLength: 1 }
  ),
  status: fc.constant(null),
  hashMD5: fc.hexaString({ minLength: 32, maxLength: 32 }),
  hashSHA256: fc.hexaString({ minLength: 64, maxLength: 64 }),
  isUserDeleted: fc.boolean(),
});

// Feature: investigators-dashboard, Property 16: Heatmap aggregation correctness
describe("Property 16: Heatmap aggregation correctness", () => {
  /**
   * Validates: Requirements 7.1
   *
   * For any set of EvidenceRecords, the computed heatmap matrix should be a
   * 7×24 grid where each cell (day, hour) count equals the number of records
   * whose timestamp falls on that day-of-week and hour-of-day, and the sum of
   * all cells equals the total record count.
   */
  it("heatmap is a 7×24 grid with correct cell positions, counts, and total", () => {
    fc.assert(
      fc.property(
        fc.array(arbEvidenceRecord, { minLength: 0, maxLength: 30 }),
        (records) => {
          const matrix = service.computeHeatmapData(records);

          // 1. Matrix is 7×24
          expect(matrix).toHaveLength(7);
          for (const row of matrix) {
            expect(row).toHaveLength(24);
          }

          // 2. Each cell's dayOfWeek and hourOfDay match its position
          for (let day = 0; day < 7; day++) {
            for (let hour = 0; hour < 24; hour++) {
              const cell = matrix[day]![hour]!;
              expect(cell.dayOfWeek).toBe(day);
              expect(cell.hourOfDay).toBe(hour);
            }
          }

          // 3. Sum of all cell counts equals total record count
          let totalCount = 0;
          for (const row of matrix) {
            for (const cell of row) {
              totalCount += cell.count;
            }
          }
          expect(totalCount).toBe(records.length);

          // 4. Each cell count matches the number of records falling on that day/hour (UTC)
          const expectedCounts = Array.from({ length: 7 }, () =>
            Array.from({ length: 24 }, () => 0)
          );
          for (const rec of records) {
            const date = new Date(rec.timestamp);
            const day = date.getUTCDay();
            const hour = date.getUTCHours();
            expectedCounts[day]![hour]!++;
          }

          for (let day = 0; day < 7; day++) {
            for (let hour = 0; hour < 24; hour++) {
              expect(matrix[day]![hour]!.count).toBe(expectedCounts[day]![hour]);
            }
          }
        }
      ),
      { numRuns: 100 }
    );
  });
});


// Feature: investigators-dashboard, Property 17: Heatmap click filters timeline
describe("Property 17: Heatmap click filters timeline", () => {
  /**
   * Validates: Requirements 7.3
   *
   * For any heatmap cell (day, hour) click, the resulting filtered timeline
   * should contain only EvidenceRecords whose timestamp falls on that
   * day-of-week and hour-of-day.
   */

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("filterByTimeSlot returns only records matching the clicked day and hour", () => {
    fc.assert(
      fc.property(
        fc.array(arbEvidenceRecord, { minLength: 1, maxLength: 30 }),
        fc.integer({ min: 0, max: 6 }),
        fc.integer({ min: 0, max: 23 }),
        (records, day, hour) => {
          const sorted = [...records].sort((a, b) => a.timestamp - b.timestamp);

          vi.mocked(deduplicationService.mergeAndDeduplicate).mockReturnValue(sorted);

          const { result } = renderHook(() => useTimeline([], []));

          act(() => {
            result.current.filterByTimeSlot(day, hour);
          });

          const displayed = result.current.records;

          // Every displayed record must fall on the specified day-of-week and hour-of-day
          for (const record of displayed) {
            const date = new Date(record.timestamp);
            expect(date.getUTCDay()).toBe(day);
            expect(date.getUTCHours()).toBe(hour);
          }

          // Completeness: every record from sorted that matches should be displayed
          const expected = sorted.filter((r) => {
            const d = new Date(r.timestamp);
            return d.getUTCDay() === day && d.getUTCHours() === hour;
          });
          expect(displayed).toHaveLength(expected.length);
        }
      ),
      { numRuns: 100 }
    );
  });
});
