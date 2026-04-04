import { renderHook, act } from "@testing-library/react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { useHeatmap } from "./useHeatmap";
import { DataSourceType } from "@/types";
import type { EvidenceRecord } from "@/types";

vi.mock("@/services/HeatmapService", () => ({
  heatmapService: {
    computeHeatmapData: vi.fn(),
  },
}));

import { heatmapService } from "@/services/HeatmapService";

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

function makeEmptyMatrix() {
  return Array.from({ length: 7 }, (_, day) =>
    Array.from({ length: 24 }, (_, hour) => ({
      dayOfWeek: day,
      hourOfDay: hour,
      count: 0,
    }))
  );
}

describe("useHeatmap", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("computes heatmap data from records via HeatmapService", () => {
    const records = [makeRecord({ id: "r1" }), makeRecord({ id: "r2" })];
    const mockMatrix = makeEmptyMatrix();
    mockMatrix[2]![14]!.count = 2;
    vi.mocked(heatmapService.computeHeatmapData).mockReturnValue(mockMatrix);

    const filterByTimeSlot = vi.fn();
    const { result } = renderHook(() => useHeatmap(records, filterByTimeSlot));

    expect(heatmapService.computeHeatmapData).toHaveBeenCalledWith(records);
    expect(result.current.heatmapData).toBe(mockMatrix);
  });

  it("returns empty 7x24 matrix when records are empty", () => {
    const emptyMatrix = makeEmptyMatrix();
    vi.mocked(heatmapService.computeHeatmapData).mockReturnValue(emptyMatrix);

    const filterByTimeSlot = vi.fn();
    const { result } = renderHook(() => useHeatmap([], filterByTimeSlot));

    expect(heatmapService.computeHeatmapData).toHaveBeenCalledWith([]);
    expect(result.current.heatmapData).toEqual(emptyMatrix);
  });

  it("onCellClick calls filterByTimeSlot with day and hour", () => {
    vi.mocked(heatmapService.computeHeatmapData).mockReturnValue(makeEmptyMatrix());

    const filterByTimeSlot = vi.fn();
    const { result } = renderHook(() => useHeatmap([], filterByTimeSlot));

    act(() => {
      result.current.onCellClick(3, 14);
    });

    expect(filterByTimeSlot).toHaveBeenCalledWith(3, 14);
  });

  it("recomputes heatmap data when records change", () => {
    const records1 = [makeRecord({ id: "r1" })];
    const matrix1 = makeEmptyMatrix();
    matrix1[0]![10]!.count = 1;
    vi.mocked(heatmapService.computeHeatmapData).mockReturnValue(matrix1);

    const filterByTimeSlot = vi.fn();
    const { result, rerender } = renderHook(
      ({ recs }) => useHeatmap(recs, filterByTimeSlot),
      { initialProps: { recs: records1 } }
    );

    expect(result.current.heatmapData).toBe(matrix1);

    const records2 = [makeRecord({ id: "r1" }), makeRecord({ id: "r2" })];
    const matrix2 = makeEmptyMatrix();
    matrix2[0]![10]!.count = 2;
    vi.mocked(heatmapService.computeHeatmapData).mockReturnValue(matrix2);

    rerender({ recs: records2 });

    expect(heatmapService.computeHeatmapData).toHaveBeenCalledWith(records2);
    expect(result.current.heatmapData).toBe(matrix2);
  });

  it("onCellClick forwards different day/hour combinations", () => {
    vi.mocked(heatmapService.computeHeatmapData).mockReturnValue(makeEmptyMatrix());

    const filterByTimeSlot = vi.fn();
    const { result } = renderHook(() => useHeatmap([], filterByTimeSlot));

    act(() => {
      result.current.onCellClick(0, 0);
    });
    expect(filterByTimeSlot).toHaveBeenCalledWith(0, 0);

    act(() => {
      result.current.onCellClick(6, 23);
    });
    expect(filterByTimeSlot).toHaveBeenCalledWith(6, 23);
  });
});
