import { describe, it, expect } from "vitest";
import * as fc from "fast-check";
import { AuditTrailServiceImpl } from "@/services/AuditTrailService";
import type { AuditAction } from "@/services/interfaces";
import type { AuditActionType, AuditFilter } from "@/types";

// --- Custom Arbitraries ---

const arbActionType: fc.Arbitrary<AuditActionType> = fc.constantFrom(
  "DATA_LOAD",
  "FILTER_CHANGE",
  "EXPORT",
  "CASE_CREATE",
  "NOTE_ADDED",
  "RECORD_SELECT"
);

const arbAuditAction: fc.Arbitrary<AuditAction> = fc.record({
  userId: fc.string({ minLength: 1, maxLength: 30 }),
  actionType: arbActionType,
  description: fc.string({ minLength: 1, maxLength: 200 }),
});

// Feature: investigators-dashboard, Property 22: Audit trail append-only integrity
describe("Property 22: Audit trail append-only integrity", () => {
  /**
   * Validates: Requirements 9.1, 9.2
   *
   * For any sequence of N auditable actions, the audit trail should contain
   * exactly N entries, each with a valid id, timestamp, userId, actionType,
   * and description. After appending entry N, entries 1 through N-1 should
   * be identical to their state before the append.
   */
  it("audit trail contains exactly N entries after N actions, each with valid fields", () => {
    fc.assert(
      fc.property(
        fc.array(arbAuditAction, { minLength: 1, maxLength: 20 }),
        (actions) => {
          const service = new AuditTrailServiceImpl();

          for (const action of actions) {
            service.logAction(action);
          }

          const entries = service.getEntries();
          expect(entries).toHaveLength(actions.length);

          for (let i = 0; i < entries.length; i++) {
            const entry = entries[i]!;
            const action = actions[i]!;

            // Valid id (non-empty string)
            expect(entry.id).toBeTruthy();
            expect(typeof entry.id).toBe("string");

            // Valid timestamp (positive number)
            expect(entry.timestamp).toBeGreaterThan(0);
            expect(typeof entry.timestamp).toBe("number");

            // Fields match the input action
            expect(entry.userId).toBe(action.userId);
            expect(entry.actionType).toBe(action.actionType);
            expect(entry.description).toBe(action.description);
          }
        }
      ),
      { numRuns: 100 }
    );
  });

  it("appending entry N preserves entries 1 through N-1", () => {
    fc.assert(
      fc.property(
        fc.array(arbAuditAction, { minLength: 2, maxLength: 20 }),
        (actions) => {
          const service = new AuditTrailServiceImpl();

          // Log all but the last action
          for (let i = 0; i < actions.length - 1; i++) {
            service.logAction(actions[i]!);
          }

          // Snapshot entries before the last append
          const entriesBefore = [...service.getEntries()];

          // Append the last action
          service.logAction(actions[actions.length - 1]!);

          const entriesAfter = service.getEntries();

          // Total count should be N
          expect(entriesAfter).toHaveLength(actions.length);

          // Entries 1 through N-1 should be identical
          for (let i = 0; i < entriesBefore.length; i++) {
            expect(entriesAfter[i]!.id).toBe(entriesBefore[i]!.id);
            expect(entriesAfter[i]!.timestamp).toBe(entriesBefore[i]!.timestamp);
            expect(entriesAfter[i]!.userId).toBe(entriesBefore[i]!.userId);
            expect(entriesAfter[i]!.actionType).toBe(entriesBefore[i]!.actionType);
            expect(entriesAfter[i]!.description).toBe(entriesBefore[i]!.description);
          }
        }
      ),
      { numRuns: 100 }
    );
  });

  it("each entry id is unique across the trail", () => {
    fc.assert(
      fc.property(
        fc.array(arbAuditAction, { minLength: 2, maxLength: 20 }),
        (actions) => {
          const service = new AuditTrailServiceImpl();

          for (const action of actions) {
            service.logAction(action);
          }

          const entries = service.getEntries();
          const ids = entries.map((e) => e.id);
          const uniqueIds = new Set(ids);
          expect(uniqueIds.size).toBe(ids.length);
        }
      ),
      { numRuns: 100 }
    );
  });
});


// Feature: investigators-dashboard, Property 23: Audit trail filtering
describe("Property 23: Audit trail filtering", () => {
  /**
   * Validates: Requirements 9.3
   *
   * For any audit trail with entries and for any filter combination (action
   * type, date range), the filtered results should contain only entries
   * matching all active filter criteria, and should be in chronological order.
   */
  it("filtered entries match all active filter criteria", () => {
    fc.assert(
      fc.property(
        fc.array(arbAuditAction, { minLength: 1, maxLength: 20 }),
        fc.option(arbActionType),
        (actions, filterActionType) => {
          const service = new AuditTrailServiceImpl();

          for (const action of actions) {
            service.logAction(action);
          }

          const filter: AuditFilter = {};
          if (filterActionType !== null) {
            filter.actionType = filterActionType;
          }

          const filtered = service.getFilteredEntries(filter);
          const allEntries = service.getEntries();

          // Every filtered entry must match the filter criteria
          for (const entry of filtered) {
            if (filter.actionType) {
              expect(entry.actionType).toBe(filter.actionType);
            }
          }

          // Filtered results should be a subset of all entries
          expect(filtered.length).toBeLessThanOrEqual(allEntries.length);

          // All matching entries from the full list should be in filtered
          const expectedCount = allEntries.filter((e) => {
            if (filter.actionType && e.actionType !== filter.actionType) return false;
            return true;
          }).length;
          expect(filtered.length).toBe(expectedCount);
        }
      ),
      { numRuns: 100 }
    );
  });

  it("date range filtering returns only entries within the range", () => {
    fc.assert(
      fc.property(
        fc.array(arbAuditAction, { minLength: 1, maxLength: 20 }),
        fc.integer({ min: 1_000_000_000_000, max: 1_500_000_000_000 }),
        fc.integer({ min: 1_500_000_000_001, max: 2_000_000_000_000 }),
        (actions, startDate, endDate) => {
          const service = new AuditTrailServiceImpl();

          for (const action of actions) {
            service.logAction(action);
          }

          const filter: AuditFilter = { startDate, endDate };
          const filtered = service.getFilteredEntries(filter);

          // Every filtered entry must be within the date range
          for (const entry of filtered) {
            expect(entry.timestamp).toBeGreaterThanOrEqual(startDate);
            expect(entry.timestamp).toBeLessThanOrEqual(endDate);
          }
        }
      ),
      { numRuns: 100 }
    );
  });

  it("filtered results are in chronological order", () => {
    fc.assert(
      fc.property(
        fc.array(arbAuditAction, { minLength: 2, maxLength: 20 }),
        fc.option(arbActionType),
        (actions, filterActionType) => {
          const service = new AuditTrailServiceImpl();

          for (const action of actions) {
            service.logAction(action);
          }

          const filter: AuditFilter = {};
          if (filterActionType !== null) {
            filter.actionType = filterActionType;
          }

          const filtered = service.getFilteredEntries(filter);

          // Verify chronological order
          for (let i = 1; i < filtered.length; i++) {
            expect(filtered[i]!.timestamp).toBeGreaterThanOrEqual(
              filtered[i - 1]!.timestamp
            );
          }
        }
      ),
      { numRuns: 100 }
    );
  });

  it("combined action type and date range filter works correctly", () => {
    fc.assert(
      fc.property(
        fc.array(arbAuditAction, { minLength: 1, maxLength: 20 }),
        arbActionType,
        fc.integer({ min: 1_000_000_000_000, max: 1_500_000_000_000 }),
        fc.integer({ min: 1_500_000_000_001, max: 2_000_000_000_000 }),
        (actions, actionType, startDate, endDate) => {
          const service = new AuditTrailServiceImpl();

          for (const action of actions) {
            service.logAction(action);
          }

          const filter: AuditFilter = { actionType, startDate, endDate };
          const filtered = service.getFilteredEntries(filter);

          // Every filtered entry must match ALL criteria
          for (const entry of filtered) {
            expect(entry.actionType).toBe(actionType);
            expect(entry.timestamp).toBeGreaterThanOrEqual(startDate);
            expect(entry.timestamp).toBeLessThanOrEqual(endDate);
          }

          // Verify completeness: all entries matching all criteria are included
          const allEntries = service.getEntries();
          const expectedFiltered = allEntries.filter((e) => {
            if (e.actionType !== actionType) return false;
            if (e.timestamp < startDate) return false;
            if (e.timestamp > endDate) return false;
            return true;
          });
          expect(filtered.length).toBe(expectedFiltered.length);
        }
      ),
      { numRuns: 100 }
    );
  });

  it("empty filter returns all entries", () => {
    fc.assert(
      fc.property(
        fc.array(arbAuditAction, { minLength: 0, maxLength: 20 }),
        (actions) => {
          const service = new AuditTrailServiceImpl();

          for (const action of actions) {
            service.logAction(action);
          }

          const filtered = service.getFilteredEntries({});
          const allEntries = service.getEntries();

          expect(filtered.length).toBe(allEntries.length);
        }
      ),
      { numRuns: 100 }
    );
  });
});

// Feature: investigators-dashboard, Property 9: Data load creates audit entry
describe("Property 9: Data load creates audit entry", () => {
  /**
   * Validates: Requirements 3.5
   *
   * For any successful data load operation, the audit trail should contain
   * a new entry with actionType of DATA_LOAD, a valid timestamp, and the
   * file identifier in the description.
   */
  it("logging a DATA_LOAD action creates an entry with correct actionType, valid timestamp, and file identifier in description", () => {
    fc.assert(
      fc.property(
        fc.string({ minLength: 1, maxLength: 100 }).filter((s) => s.trim().length > 0),
        fc.integer({ min: 1, max: 100_000 }),
        fc.string({ minLength: 1, maxLength: 30 }),
        (fileName, recordCount, userId) => {
          const service = new AuditTrailServiceImpl();
          const description = `Loaded file ${fileName} with ${recordCount} records`;

          const beforeTimestamp = Date.now();

          service.logAction({
            userId,
            actionType: "DATA_LOAD",
            description,
          });

          const afterTimestamp = Date.now();
          const entries = service.getEntries();

          // Exactly one entry should exist
          expect(entries).toHaveLength(1);

          const entry = entries[0]!;

          // actionType must be DATA_LOAD
          expect(entry.actionType).toBe("DATA_LOAD");

          // timestamp must be valid and within the execution window
          expect(entry.timestamp).toBeGreaterThanOrEqual(beforeTimestamp);
          expect(entry.timestamp).toBeLessThanOrEqual(afterTimestamp);

          // description must contain the file identifier
          expect(entry.description).toContain(fileName);

          // userId must match
          expect(entry.userId).toBe(userId);

          // id must be a non-empty string
          expect(entry.id).toBeTruthy();
          expect(typeof entry.id).toBe("string");
        }
      ),
      { numRuns: 100 }
    );
  });

  it("multiple data loads each create a separate audit entry", () => {
    fc.assert(
      fc.property(
        fc.array(
          fc.string({ minLength: 1, maxLength: 80 }).filter((s) => s.trim().length > 0),
          { minLength: 1, maxLength: 10 }
        ),
        fc.string({ minLength: 1, maxLength: 30 }),
        (fileNames, userId) => {
          const service = new AuditTrailServiceImpl();

          for (const fileName of fileNames) {
            service.logAction({
              userId,
              actionType: "DATA_LOAD",
              description: `Loaded file ${fileName}`,
            });
          }

          const entries = service.getEntries();

          // Should have one entry per file loaded
          expect(entries).toHaveLength(fileNames.length);

          // Every entry should be DATA_LOAD with the corresponding file name
          for (let i = 0; i < fileNames.length; i++) {
            const entry = entries[i]!;
            expect(entry.actionType).toBe("DATA_LOAD");
            expect(entry.description).toContain(fileNames[i]!);
            expect(entry.timestamp).toBeGreaterThan(0);
          }

          // Entries should be in chronological order
          for (let i = 1; i < entries.length; i++) {
            expect(entries[i]!.timestamp).toBeGreaterThanOrEqual(entries[i - 1]!.timestamp);
          }
        }
      ),
      { numRuns: 100 }
    );
  });
});



// Feature: investigators-dashboard, Property 9: Data load creates audit entry
describe("Property 9: Data load creates audit entry", () => {
  /**
   * Validates: Requirements 3.5
   *
   * For any successful data load operation, the audit trail should contain
   * a new entry with actionType of DATA_LOAD, a valid timestamp, and the
   * file identifier in the description.
   */
  it("logging a DATA_LOAD action creates an entry with correct actionType, valid timestamp, and file identifier in description", () => {
    fc.assert(
      fc.property(
        fc.string({ minLength: 1, maxLength: 100 }).filter((s) => s.trim().length > 0),
        fc.integer({ min: 1, max: 100000 }),
        fc.string({ minLength: 1, maxLength: 30 }),
        (fileName, recordCount, userId) => {
          const service = new AuditTrailServiceImpl();
          const description = `Loaded file ${fileName} with ${recordCount} records`;

          const beforeTimestamp = Date.now();

          service.logAction({
            userId,
            actionType: "DATA_LOAD",
            description,
          });

          const afterTimestamp = Date.now();
          const entries = service.getEntries();

          // Exactly one entry should exist
          expect(entries).toHaveLength(1);

          const entry = entries[0]!;

          // actionType must be DATA_LOAD
          expect(entry.actionType).toBe("DATA_LOAD");

          // timestamp must be valid and within the execution window
          expect(entry.timestamp).toBeGreaterThanOrEqual(beforeTimestamp);
          expect(entry.timestamp).toBeLessThanOrEqual(afterTimestamp);

          // description must contain the file identifier
          expect(entry.description).toContain(fileName);

          // userId must match
          expect(entry.userId).toBe(userId);

          // id must be a non-empty string
          expect(entry.id).toBeTruthy();
          expect(typeof entry.id).toBe("string");
        }
      ),
      { numRuns: 100 }
    );
  });

  it("multiple data loads each create a separate audit entry", () => {
    fc.assert(
      fc.property(
        fc.array(
          fc.string({ minLength: 1, maxLength: 80 }).filter((s) => s.trim().length > 0),
          { minLength: 1, maxLength: 10 }
        ),
        fc.string({ minLength: 1, maxLength: 30 }),
        (fileNames, userId) => {
          const service = new AuditTrailServiceImpl();

          for (const fileName of fileNames) {
            service.logAction({
              userId,
              actionType: "DATA_LOAD",
              description: `Loaded file ${fileName}`,
            });
          }

          const entries = service.getEntries();

          // Should have one entry per file loaded
          expect(entries).toHaveLength(fileNames.length);

          // Every entry should be DATA_LOAD with the corresponding file name
          for (let i = 0; i < fileNames.length; i++) {
            const entry = entries[i]!;
            expect(entry.actionType).toBe("DATA_LOAD");
            expect(entry.description).toContain(fileNames[i]!);
            expect(entry.timestamp).toBeGreaterThan(0);
          }

          // Entries should be in chronological order
          for (let i = 1; i < entries.length; i++) {
            expect(entries[i]!.timestamp).toBeGreaterThanOrEqual(entries[i - 1]!.timestamp);
          }
        }
      ),
      { numRuns: 100 }
    );
  });
});
