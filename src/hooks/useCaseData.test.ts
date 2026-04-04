import { renderHook, act } from "@testing-library/react";
import { describe, it, expect } from "vitest";
import { useCaseData } from "./useCaseData";

describe("useCaseData", () => {
  it("starts with null caseInfo", () => {
    const { result } = renderHook(() => useCaseData());
    expect(result.current.caseInfo).toBeNull();
  });

  it("creates a case with a unique caseNumber and correct fields", () => {
    const { result } = renderHook(() => useCaseData());

    act(() => {
      result.current.createCase({
        investigatorId: "INV-001",
        deviceIMEI: "123456789012345",
        osVersion: "Android 13",
      });
    });

    const caseInfo = result.current.caseInfo;
    expect(caseInfo).not.toBeNull();
    expect(caseInfo!.caseNumber).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
    );
    expect(caseInfo!.investigatorId).toBe("INV-001");
    expect(caseInfo!.deviceIMEI).toBe("123456789012345");
    expect(caseInfo!.osVersion).toBe("Android 13");
    expect(caseInfo!.notes).toEqual([]);
    expect(caseInfo!.dataSources).toEqual([]);
    expect(caseInfo!.createdAt).toBeLessThanOrEqual(Date.now());
  });

  it("adds a note to an existing case", () => {
    const { result } = renderHook(() => useCaseData());

    act(() => {
      result.current.createCase({
        investigatorId: "INV-002",
        deviceIMEI: "999888777666555",
        osVersion: "Android 14",
      });
    });

    act(() => {
      result.current.addNote("First observation note");
    });

    expect(result.current.caseInfo!.notes).toEqual(["First observation note"]);

    act(() => {
      result.current.addNote("Second observation note");
    });

    expect(result.current.caseInfo!.notes).toEqual([
      "First observation note",
      "Second observation note",
    ]);
  });

  it("addNote does nothing when no case exists", () => {
    const { result } = renderHook(() => useCaseData());

    act(() => {
      result.current.addNote("Should be ignored");
    });

    expect(result.current.caseInfo).toBeNull();
  });

  it("creating a new case replaces the previous one", () => {
    const { result } = renderHook(() => useCaseData());

    act(() => {
      result.current.createCase({
        investigatorId: "INV-A",
        deviceIMEI: "111",
        osVersion: "Android 12",
      });
    });

    const firstCaseNumber = result.current.caseInfo!.caseNumber;

    act(() => {
      result.current.createCase({
        investigatorId: "INV-B",
        deviceIMEI: "222",
        osVersion: "Android 13",
      });
    });

    expect(result.current.caseInfo!.caseNumber).not.toBe(firstCaseNumber);
    expect(result.current.caseInfo!.investigatorId).toBe("INV-B");
  });
});
