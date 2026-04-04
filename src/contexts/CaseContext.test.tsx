import { describe, it, expect } from "vitest";
import { renderHook } from "@testing-library/react";
import { CaseContextProvider, useCaseContext } from "./CaseContext";

describe("CaseContext", () => {
  it("throws when useCaseContext is used outside CaseContextProvider", () => {
    expect(() => renderHook(() => useCaseContext())).toThrow(
      "useCaseContext must be used within a CaseContextProvider"
    );
  });

  it("provides default values when used inside CaseContextProvider", () => {
    const { result } = renderHook(() => useCaseContext(), {
      wrapper: CaseContextProvider,
    });

    expect(result.current.caseInfo).toBeNull();
    expect(result.current.dataSources).toEqual([]);
    expect(result.current.timelineRecords).toEqual([]);
    expect(result.current.selectedRecord).toBeNull();
    expect(result.current.evidenceGaps).toEqual([]);
    expect(result.current.auditEntries).toEqual([]);
    expect(result.current.actions).toBeDefined();
    expect(typeof result.current.actions.createCase).toBe("function");
    expect(typeof result.current.actions.loadFile).toBe("function");
    expect(typeof result.current.actions.selectRecord).toBe("function");
    expect(typeof result.current.actions.setSourceFilter).toBe("function");
    expect(typeof result.current.actions.filterByTimeSlot).toBe("function");
    expect(typeof result.current.actions.addNote).toBe("function");
  });
});
