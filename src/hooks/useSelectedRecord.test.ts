import { renderHook, act } from "@testing-library/react";
import { describe, it, expect } from "vitest";
import { useSelectedRecord } from "./useSelectedRecord";
import { DataSourceType } from "@/types";
import type { EvidenceRecord } from "@/types";

function makeRecord(overrides: Partial<EvidenceRecord> = {}): EvidenceRecord {
  return {
    id: "r1",
    sender: "Alice",
    content: "Hello",
    timestamp: 1700000000000,
    sources: [DataSourceType.NOTIFICATION_LOG],
    status: null,
    hashMD5: "abc123",
    hashSHA256: "def456",
    isUserDeleted: false,
    ...overrides,
  };
}

describe("useSelectedRecord", () => {
  it("starts with no selected record", () => {
    const records = [makeRecord({ id: "r1" })];
    const { result } = renderHook(() => useSelectedRecord(records));

    expect(result.current.selectedRecord).toBeNull();
  });

  it("selects a record by ID", () => {
    const records = [
      makeRecord({ id: "r1", sender: "Alice" }),
      makeRecord({ id: "r2", sender: "Bob" }),
    ];
    const { result } = renderHook(() => useSelectedRecord(records));

    act(() => {
      result.current.selectRecord("r2");
    });

    expect(result.current.selectedRecord).not.toBeNull();
    expect(result.current.selectedRecord!.id).toBe("r2");
    expect(result.current.selectedRecord!.sender).toBe("Bob");
  });

  it("returns null when selected ID does not match any record", () => {
    const records = [makeRecord({ id: "r1" })];
    const { result } = renderHook(() => useSelectedRecord(records));

    act(() => {
      result.current.selectRecord("nonexistent");
    });

    expect(result.current.selectedRecord).toBeNull();
  });

  it("updates selected record when records array changes", () => {
    const initialRecords = [makeRecord({ id: "r1", content: "Original" })];
    const { result, rerender } = renderHook(
      ({ records }) => useSelectedRecord(records),
      { initialProps: { records: initialRecords } }
    );

    act(() => {
      result.current.selectRecord("r1");
    });
    expect(result.current.selectedRecord!.content).toBe("Original");

    const updatedRecords = [makeRecord({ id: "r1", content: "Updated" })];
    rerender({ records: updatedRecords });

    expect(result.current.selectedRecord!.content).toBe("Updated");
  });

  it("returns null if selected record is removed from the array", () => {
    const records = [
      makeRecord({ id: "r1" }),
      makeRecord({ id: "r2" }),
    ];
    const { result, rerender } = renderHook(
      ({ records }) => useSelectedRecord(records),
      { initialProps: { records } }
    );

    act(() => {
      result.current.selectRecord("r2");
    });
    expect(result.current.selectedRecord).not.toBeNull();

    rerender({ records: [makeRecord({ id: "r1" })] });
    expect(result.current.selectedRecord).toBeNull();
  });

  it("works with an empty records array", () => {
    const { result } = renderHook(() => useSelectedRecord([]));

    act(() => {
      result.current.selectRecord("any-id");
    });

    expect(result.current.selectedRecord).toBeNull();
  });

  it("allows changing selection between records", () => {
    const records = [
      makeRecord({ id: "r1", sender: "Alice" }),
      makeRecord({ id: "r2", sender: "Bob" }),
      makeRecord({ id: "r3", sender: "Charlie" }),
    ];
    const { result } = renderHook(() => useSelectedRecord(records));

    act(() => {
      result.current.selectRecord("r1");
    });
    expect(result.current.selectedRecord!.sender).toBe("Alice");

    act(() => {
      result.current.selectRecord("r3");
    });
    expect(result.current.selectedRecord!.sender).toBe("Charlie");
  });
});
