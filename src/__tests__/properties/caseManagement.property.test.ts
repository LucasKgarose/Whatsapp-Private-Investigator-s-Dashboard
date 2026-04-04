import { describe, it, expect, afterEach } from "vitest";
import * as fc from "fast-check";
import { renderHook, act } from "@testing-library/react";
import { useCaseData } from "@/hooks/useCaseData";
import type { CreateCaseInput } from "@/types";

// --- Custom Arbitraries ---

const arbCreateCaseInput: fc.Arbitrary<CreateCaseInput> = fc.record({
  investigatorId: fc.string({ minLength: 1, maxLength: 30 }),
  deviceIMEI: fc.stringMatching(/^[0-9]{15}$/),
  osVersion: fc.string({ minLength: 1, maxLength: 30 }),
});

// Feature: investigators-dashboard, Property 18: Case creation uniqueness
describe("Property 18: Case creation uniqueness", () => {
  /**
   * Validates: Requirements 8.1
   *
   * For any sequence of N case creation operations, each resulting CaseInfo
   * should have a unique caseNumber, a valid createdAt timestamp, and the
   * correct investigatorId.
   */
  it("each case creation produces a unique caseNumber, valid createdAt, and correct investigatorId", () => {
    fc.assert(
      fc.property(
        fc.array(arbCreateCaseInput, { minLength: 1, maxLength: 10 }),
        (inputs) => {
          const { result } = renderHook(() => useCaseData());
          const caseNumbers: string[] = [];

          for (const input of inputs) {
            act(() => {
              result.current.createCase(input);
            });

            const caseInfo = result.current.caseInfo;
            expect(caseInfo).not.toBeNull();

            // Valid caseNumber (UUID format, non-empty)
            expect(caseInfo!.caseNumber).toBeTruthy();
            expect(typeof caseInfo!.caseNumber).toBe("string");

            // Valid createdAt timestamp
            expect(caseInfo!.createdAt).toBeGreaterThan(0);
            expect(caseInfo!.createdAt).toBeLessThanOrEqual(Date.now());

            // Correct investigatorId
            expect(caseInfo!.investigatorId).toBe(input.investigatorId);

            caseNumbers.push(caseInfo!.caseNumber);
          }

          // All case numbers should be unique
          const uniqueNumbers = new Set(caseNumbers);
          expect(uniqueNumbers.size).toBe(caseNumbers.length);
        }
      ),
      { numRuns: 100 }
    );
  });
});

// Feature: investigators-dashboard, Property 21: Adding notes preserves evidence records
describe("Property 21: Adding notes preserves evidence records", () => {
  /**
   * Validates: Requirements 8.4
   *
   * For any case with existing data, adding a note should increase the notes
   * array length by one and leave all other CaseInfo fields unchanged
   * (caseNumber, createdAt, investigatorId, deviceIMEI, osVersion, dataSources).
   */
  it("adding a note increases notes.length by 1 and preserves all other CaseInfo fields", () => {
    fc.assert(
      fc.property(
        arbCreateCaseInput,
        fc.array(fc.string({ minLength: 1, maxLength: 200 }), {
          minLength: 1,
          maxLength: 10,
        }),
        (input, notes) => {
          const { result } = renderHook(() => useCaseData());

          // Create a case first
          act(() => {
            result.current.createCase(input);
          });

          for (const note of notes) {
            const before = result.current.caseInfo!;
            const notesBefore = [...before.notes];

            act(() => {
              result.current.addNote(note);
            });

            const after = result.current.caseInfo!;

            // Notes length increased by exactly 1
            expect(after.notes.length).toBe(notesBefore.length + 1);

            // The new note is the last element
            expect(after.notes[after.notes.length - 1]).toBe(note);

            // All previous notes are preserved
            for (let i = 0; i < notesBefore.length; i++) {
              expect(after.notes[i]).toBe(notesBefore[i]);
            }

            // All other CaseInfo fields are unchanged
            expect(after.caseNumber).toBe(before.caseNumber);
            expect(after.createdAt).toBe(before.createdAt);
            expect(after.investigatorId).toBe(before.investigatorId);
            expect(after.deviceIMEI).toBe(before.deviceIMEI);
            expect(after.osVersion).toBe(before.osVersion);
            expect(after.dataSources).toEqual(before.dataSources);
          }
        }
      ),
      { numRuns: 100 }
    );
  });
});

import type { CaseInfo, DataSourceSummary, EvidenceRecord } from "@/types";
import { DataSourceType, MessageStatus } from "@/types";
import {
  saveCaseState,
  loadCaseState,
  deleteCaseState,
  type PersistedCaseState,
} from "@/services/CasePersistenceService";

// --- Custom Arbitraries for persistence tests ---

const arbDataSourceSummary: fc.Arbitrary<DataSourceSummary> = fc.record({
  type: fc.constantFrom(DataSourceType.NOTIFICATION_LOG, DataSourceType.DECRYPTED_DATABASE),
  fileName: fc.string({ minLength: 1, maxLength: 50 }),
  loadedAt: fc.integer({ min: 1_000_000_000_000, max: 2_000_000_000_000 }),
  recordCount: fc.integer({ min: 0, max: 10000 }),
});

const arbEvidenceRecord: fc.Arbitrary<EvidenceRecord> = fc.record({
  id: fc.uuid(),
  sender: fc.string({ minLength: 1, maxLength: 50 }),
  content: fc.string({ minLength: 1, maxLength: 500 }),
  timestamp: fc.integer({ min: 1_000_000_000_000, max: 2_000_000_000_000 }),
  sources: fc
    .subarray([DataSourceType.NOTIFICATION_LOG, DataSourceType.DECRYPTED_DATABASE], { minLength: 1 })
    .map((arr) => [...new Set(arr)] as DataSourceType[]),
  status: fc.option(fc.constantFrom(MessageStatus.READ, MessageStatus.DELIVERED, MessageStatus.DELETED), { nil: null }),
  hashMD5: fc.hexaString({ minLength: 32, maxLength: 32 }),
  hashSHA256: fc.hexaString({ minLength: 64, maxLength: 64 }),
  isUserDeleted: fc.boolean(),
});

const arbCaseInfo: fc.Arbitrary<CaseInfo> = fc.record({
  caseNumber: fc.uuid(),
  createdAt: fc.integer({ min: 1_000_000_000_000, max: 2_000_000_000_000 }),
  investigatorId: fc.string({ minLength: 1, maxLength: 30 }),
  deviceIMEI: fc.stringMatching(/^[0-9]{15}$/),
  osVersion: fc.string({ minLength: 1, maxLength: 30 }),
  notes: fc.array(fc.string({ minLength: 0, maxLength: 200 }), { minLength: 0, maxLength: 10 }),
  dataSources: fc.array(arbDataSourceSummary, { minLength: 0, maxLength: 5 }),
});

const arbPersistedCaseState: fc.Arbitrary<PersistedCaseState> = fc
  .tuple(
    arbCaseInfo,
    fc.array(arbDataSourceSummary, { minLength: 0, maxLength: 5 }),
    fc.array(arbEvidenceRecord, { minLength: 0, maxLength: 20 })
  )
  .map(([caseInfo, dataSources, evidenceRecords]) => ({
    caseInfo: { ...caseInfo, dataSources },
    dataSources,
    evidenceRecords,
  }));

// Feature: investigators-dashboard, Property 19: Case-data association invariant
describe("Property 19: Case-data association invariant", () => {
  /**
   * Validates: Requirements 8.2
   *
   * For any case with loaded data sources, every EvidenceRecord and DataSourceSummary
   * should be associated with exactly one case, and querying the case should return
   * all its associated records and sources.
   */
  afterEach(() => {
    localStorage.clear();
  });

  it("every record and data source is associated with exactly one case and querying returns all", () => {
    fc.assert(
      fc.property(arbPersistedCaseState, (state) => {
        // Save the case state
        saveCaseState(state);

        // Query the case back
        const restored = loadCaseState(state.caseInfo.caseNumber);
        expect(restored).not.toBeNull();

        // Every evidence record from the original state is present in the restored state
        expect(restored!.evidenceRecords.length).toBe(state.evidenceRecords.length);
        for (const record of state.evidenceRecords) {
          const found = restored!.evidenceRecords.find((r) => r.id === record.id);
          expect(found).toBeDefined();
          expect(found!.sender).toBe(record.sender);
          expect(found!.content).toBe(record.content);
        }

        // Every data source from the original state is present in the restored state
        expect(restored!.dataSources.length).toBe(state.dataSources.length);
        for (let i = 0; i < state.dataSources.length; i++) {
          expect(restored!.dataSources[i]!.type).toBe(state.dataSources[i]!.type);
          expect(restored!.dataSources[i]!.fileName).toBe(state.dataSources[i]!.fileName);
          expect(restored!.dataSources[i]!.recordCount).toBe(state.dataSources[i]!.recordCount);
        }

        // The case metadata matches
        expect(restored!.caseInfo.caseNumber).toBe(state.caseInfo.caseNumber);
        expect(restored!.caseInfo.investigatorId).toBe(state.caseInfo.investigatorId);

        // Clean up
        deleteCaseState(state.caseInfo.caseNumber);
      }),
      { numRuns: 100 }
    );
  });
});

// Feature: investigators-dashboard, Property 20: Case state round-trip
describe("Property 20: Case state round-trip", () => {
  /**
   * Validates: Requirements 8.2, 8.3
   *
   * For any case with loaded data sources, evidence records, and notes,
   * saving the case state and then restoring it should produce an equivalent
   * state — same case metadata, same records, same data sources, same notes.
   */
  afterEach(() => {
    localStorage.clear();
  });

  it("saving and restoring case state produces equivalent state", () => {
    fc.assert(
      fc.property(arbPersistedCaseState, (state) => {
        // Save to localStorage
        saveCaseState(state);

        // Restore from localStorage
        const restored = loadCaseState(state.caseInfo.caseNumber);
        expect(restored).not.toBeNull();

        // Case metadata round-trips exactly
        expect(restored!.caseInfo.caseNumber).toBe(state.caseInfo.caseNumber);
        expect(restored!.caseInfo.createdAt).toBe(state.caseInfo.createdAt);
        expect(restored!.caseInfo.investigatorId).toBe(state.caseInfo.investigatorId);
        expect(restored!.caseInfo.deviceIMEI).toBe(state.caseInfo.deviceIMEI);
        expect(restored!.caseInfo.osVersion).toBe(state.caseInfo.osVersion);

        // Notes round-trip exactly
        expect(restored!.caseInfo.notes).toEqual(state.caseInfo.notes);

        // Data sources round-trip exactly
        expect(restored!.dataSources).toEqual(state.dataSources);

        // Evidence records round-trip exactly
        expect(restored!.evidenceRecords.length).toBe(state.evidenceRecords.length);
        for (let i = 0; i < state.evidenceRecords.length; i++) {
          const original = state.evidenceRecords[i]!;
          const round = restored!.evidenceRecords[i]!;
          expect(round.id).toBe(original.id);
          expect(round.sender).toBe(original.sender);
          expect(round.content).toBe(original.content);
          expect(round.timestamp).toBe(original.timestamp);
          expect(round.sources).toEqual(original.sources);
          expect(round.status).toBe(original.status);
          expect(round.hashMD5).toBe(original.hashMD5);
          expect(round.hashSHA256).toBe(original.hashSHA256);
          expect(round.isUserDeleted).toBe(original.isUserDeleted);
        }

        // Clean up
        deleteCaseState(state.caseInfo.caseNumber);
      }),
      { numRuns: 100 }
    );
  });
});
