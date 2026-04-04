import { describe, it, expect } from "vitest";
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
