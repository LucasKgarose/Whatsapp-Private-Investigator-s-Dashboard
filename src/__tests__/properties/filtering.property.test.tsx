import { describe, it, expect, vi, beforeEach } from "vitest";
import * as fc from "fast-check";
import { renderHook, act } from "@testing-library/react";
import { DataSourceType, MessageStatus } from "@/types";
import type { EvidenceRecord } from "@/types";

vi.mock("@/services/DeduplicationService", () => ({
  deduplicationService: {
    mergeAndDeduplicate: vi.fn(),
  },
}));

import { deduplicationService } from "@/services/DeduplicationService";
import { useTimeline } from "@/hooks/useTimeline";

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
  status: fc.option(
    fc.constantFrom(MessageStatus.READ, MessageStatus.DELIVERED, MessageStatus.DELETED),
    { nil: null }
  ),
  hashMD5: fc.hexaString({ minLength: 32, maxLength: 32 }),
  hashSHA256: fc.hexaString({ minLength: 64, maxLength: 64 }),
  isUserDeleted: fc.boolean(),
});

const arbSourceFilter: fc.Arbitrary<DataSourceType | null> = fc.constantFrom(
  null,
  DataSourceType.NOTIFICATION_LOG,
  DataSourceType.DECRYPTED_DATABASE
);

// Feature: investigators-dashboard, Property 2: Source filtering correctness
describe("Property 2: Source filtering correctness", () => {
  /**
   * Validates: Requirements 1.3, 1.4
   *
   * For any set of EvidenceRecords from mixed sources and for any source filter
   * (including null/no filter), the displayed records should satisfy:
   * (a) if a filter is active, every displayed record has that source in its sources array;
   * (b) if no filter is active, all records are displayed;
   * (c) in both cases, records are sorted by timestamp ascending.
   */

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("filtered records match source filter, unfiltered shows all, and results are always sorted by timestamp", () => {
    fc.assert(
      fc.property(
        fc.array(arbEvidenceRecord, { minLength: 0, maxLength: 20 }),
        arbSourceFilter,
        (records, sourceFilter) => {
          // Sort records by timestamp ascending (as deduplication service would)
          const sorted = [...records].sort((a, b) => a.timestamp - b.timestamp);

          vi.mocked(deduplicationService.mergeAndDeduplicate).mockReturnValue(sorted);

          const { result } = renderHook(() => useTimeline([], []));

          // Apply the source filter
          act(() => {
            result.current.setFilter(sourceFilter);
          });

          const displayed = result.current.records;

          if (sourceFilter !== null) {
            // (a) Every displayed record has the filter source in its sources array
            for (const record of displayed) {
              expect(record.sources).toContain(sourceFilter);
            }

            // Also verify completeness: every record from sorted that matches the filter is displayed
            const expected = sorted.filter((r) => r.sources.includes(sourceFilter));
            expect(displayed).toHaveLength(expected.length);
          } else {
            // (b) No filter active — all records are displayed
            expect(displayed).toHaveLength(sorted.length);
          }

          // (c) Records are sorted by timestamp ascending
          for (let i = 1; i < displayed.length; i++) {
            expect(displayed[i]!.timestamp).toBeGreaterThanOrEqual(
              displayed[i - 1]!.timestamp
            );
          }
        }
      ),
      { numRuns: 100 }
    );
  });
});

import { render, screen } from "@testing-library/react";
import { EvidenceRecordRow } from "@/components/EvidenceRecordRow";

// Feature: investigators-dashboard, Property 4: Source-based color mapping
describe("Property 4: Source-based color mapping", () => {
  /**
   * Validates: Requirements 2.1, 2.2
   *
   * For any EvidenceRecord, the rendered row background color should be Amber (#FFC107)
   * when the record's primary source is NOTIFICATION_LOG and Green (#4CAF50) when the
   * primary source is DECRYPTED_DATABASE.
   */
  it("renders Amber background for NOTIFICATION_LOG and Green for DECRYPTED_DATABASE", () => {
    fc.assert(
      fc.property(
        arbEvidenceRecord,
        (record) => {
          const onClick = vi.fn();
          const { unmount } = render(
            <EvidenceRecordRow record={record} onClick={onClick} />
          );

          const row = screen.getByTestId("evidence-record-row");
          const bgColor = row.style.backgroundColor;

          if (record.sources.includes(DataSourceType.NOTIFICATION_LOG)) {
            // Amber: #FFC107 — browsers may normalize to rgb
            expect(bgColor).toMatch(/rgb\(255,\s*193,\s*7\)|#FFC107/i);
          } else if (record.sources.includes(DataSourceType.DECRYPTED_DATABASE)) {
            // Green: #4CAF50 — browsers may normalize to rgb
            expect(bgColor).toMatch(/rgb\(76,\s*175,\s*80\)|#4CAF50/i);
          }

          unmount();
        }
      ),
      { numRuns: 100 }
    );
  });
});

// Feature: investigators-dashboard, Property 11: Evidence gap UI marking
describe("Property 11: Evidence gap UI marking", () => {
  /**
   * Validates: Requirements 4.2
   *
   * For any EvidenceRecord where isUserDeleted is true, the rendered row should
   * contain a visible "User Deleted" indicator.
   */
  it("shows 'User Deleted' badge when isUserDeleted is true, hides it when false", () => {
    fc.assert(
      fc.property(
        arbEvidenceRecord,
        (record) => {
          const onClick = vi.fn();
          const { unmount } = render(
            <EvidenceRecordRow record={record} onClick={onClick} />
          );

          const badge = screen.queryByTestId("user-deleted-badge");

          if (record.isUserDeleted) {
            expect(badge).not.toBeNull();
            expect(badge!.textContent).toContain("User Deleted");
          } else {
            expect(badge).toBeNull();
          }

          unmount();
        }
      ),
      { numRuns: 100 }
    );
  });
});
