import { renderHook } from "@testing-library/react";
import { describe, it, expect } from "vitest";
import { useDataGrid } from "./useDataGrid";
import { DataSourceType, MessageStatus } from "@/types";
import type { EvidenceRecord } from "@/types";

const sampleRecords: EvidenceRecord[] = [
  {
    id: "r1",
    sender: "Alice",
    content: "Hello",
    timestamp: 1700000000000,
    sources: [DataSourceType.NOTIFICATION_LOG],
    status: null,
    hashMD5: "abc123",
    hashSHA256: "def456",
    isUserDeleted: false,
  },
  {
    id: "r2",
    sender: "Bob",
    content: "Hi there",
    timestamp: 1700000001000,
    sources: [DataSourceType.DECRYPTED_DATABASE],
    status: MessageStatus.READ,
    hashMD5: "ghi789",
    hashSHA256: "jkl012",
    isUserDeleted: true,
  },
];

describe("useDataGrid", () => {
  it("returns column definitions for all EvidenceRecord fields", () => {
    const { result } = renderHook(() => useDataGrid(sampleRecords));

    const fields = result.current.columnDefs.map((col) => col.field);
    expect(fields).toEqual([
      "id",
      "sender",
      "content",
      "timestamp",
      "sources",
      "status",
      "hashMD5",
      "hashSHA256",
      "isUserDeleted",
    ]);
  });

  it("enables sorting on all columns", () => {
    const { result } = renderHook(() => useDataGrid(sampleRecords));

    for (const col of result.current.columnDefs) {
      expect(col.sortable).toBe(true);
    }
  });

  it("enables filtering on all columns", () => {
    const { result } = renderHook(() => useDataGrid(sampleRecords));

    for (const col of result.current.columnDefs) {
      expect(col.filter).toBe(true);
    }
  });

  it("returns the provided records as rowData", () => {
    const { result } = renderHook(() => useDataGrid(sampleRecords));

    expect(result.current.rowData).toBe(sampleRecords);
  });

  it("returns rowData as empty array when no records provided", () => {
    const { result } = renderHook(() => useDataGrid([]));

    expect(result.current.rowData).toEqual([]);
  });

  it("provides onSortChanged callback", () => {
    const { result } = renderHook(() => useDataGrid(sampleRecords));

    expect(typeof result.current.onSortChanged).toBe("function");
    // No-op; should not throw
    expect(() => result.current.onSortChanged()).not.toThrow();
  });

  it("provides onFilterChanged callback", () => {
    const { result } = renderHook(() => useDataGrid(sampleRecords));

    expect(typeof result.current.onFilterChanged).toBe("function");
    // No-op; should not throw
    expect(() => result.current.onFilterChanged()).not.toThrow();
  });

  it("memoizes columnDefs across re-renders", () => {
    const { result, rerender } = renderHook(
      ({ records }) => useDataGrid(records),
      { initialProps: { records: sampleRecords } }
    );

    const firstDefs = result.current.columnDefs;
    rerender({ records: [...sampleRecords] });
    expect(result.current.columnDefs).toBe(firstDefs);
  });
});
