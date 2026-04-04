import { describe, it, expect } from "vitest";
import * as fc from "fast-check";
import { renderHook } from "@testing-library/react";
import { useDataGrid } from "@/hooks/useDataGrid";
import type { EvidenceRecord } from "@/types";
import { DataSourceType, MessageStatus } from "@/types";

// --- Custom Arbitraries ---

const arbEvidenceRecord: fc.Arbitrary<EvidenceRecord> = fc.record({
  id: fc.uuid(),
  sender: fc.string({ minLength: 1, maxLength: 50 }),
  content: fc.string({ minLength: 1, maxLength: 500 }),
  timestamp: fc.integer({ min: 1_000_000_000_000, max: 2_000_000_000_000 }),
  sources: fc.subarray(
    [DataSourceType.NOTIFICATION_LOG, DataSourceType.DECRYPTED_DATABASE],
    { minLength: 1 }
  ),
  status: fc.option(fc.constantFrom(MessageStatus.READ, MessageStatus.DELIVERED, MessageStatus.DELETED)),
  hashMD5: fc.hexaString({ minLength: 32, maxLength: 32 }),
  hashSHA256: fc.hexaString({ minLength: 64, maxLength: 64 }),
  isUserDeleted: fc.boolean(),
});

// Feature: investigators-dashboard, Property 15: Data grid sorting and filtering
describe("Property 15: Data grid sorting and filtering", () => {
  /**
   * Validates: Requirements 6.2
   *
   * For any set of EvidenceRecords, the useDataGrid hook should provide
   * correct column defs with sortable and filter enabled for all columns,
   * and rowData should match the input records.
   */
  it("all column defs have sortable and filter enabled", () => {
    fc.assert(
      fc.property(
        fc.array(arbEvidenceRecord, { minLength: 0, maxLength: 30 }),
        (records) => {
          const { result } = renderHook(() => useDataGrid(records));

          const { columnDefs } = result.current;

          // Every column should have sortable and filter enabled
          for (const colDef of columnDefs) {
            expect(colDef.sortable).toBe(true);
            expect(colDef.filter).toBe(true);
          }
        }
      ),
      { numRuns: 100 }
    );
  });

  it("rowData matches input records exactly", () => {
    fc.assert(
      fc.property(
        fc.array(arbEvidenceRecord, { minLength: 0, maxLength: 30 }),
        (records) => {
          const { result } = renderHook(() => useDataGrid(records));

          const { rowData } = result.current;

          expect(rowData).toHaveLength(records.length);
          expect(rowData).toEqual(records);
        }
      ),
      { numRuns: 100 }
    );
  });

  it("column defs cover all EvidenceRecord fields", () => {
    fc.assert(
      fc.property(
        fc.array(arbEvidenceRecord, { minLength: 1, maxLength: 5 }),
        (records) => {
          const { result } = renderHook(() => useDataGrid(records));

          const { columnDefs } = result.current;
          const fieldNames = columnDefs.map((col) => col.field).filter(Boolean);

          // All key EvidenceRecord fields should have a column
          const requiredFields = [
            "id",
            "sender",
            "content",
            "timestamp",
            "sources",
            "status",
            "hashMD5",
            "hashSHA256",
            "isUserDeleted",
          ];

          for (const field of requiredFields) {
            expect(fieldNames).toContain(field);
          }
        }
      ),
      { numRuns: 100 }
    );
  });
});
