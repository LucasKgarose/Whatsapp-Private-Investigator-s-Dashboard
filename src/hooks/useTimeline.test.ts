import { renderHook, act } from "@testing-library/react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { useTimeline } from "./useTimeline";
import { DataSourceType } from "@/types";
import type { EvidenceRecord } from "@/types";

vi.mock("@/services/DeduplicationService", () => ({
  deduplicationService: {
    mergeAndDeduplicate: vi.fn(),
  },
}));

import { deduplicationService } from "@/services/DeduplicationService";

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

describe("useTimeline", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns merged and deduplicated records from the service", () => {
    const merged = [
      makeRecord({ id: "r1", timestamp: 1700000000000 }),
      makeRecord({ id: "r2", timestamp: 1700000001000 }),
    ];
    vi.mocked(deduplicationService.mergeAndDeduplicate).mockReturnValue(merged);

    const { result } = renderHook(() => useTimeline([], []));

    expect(deduplicationService.mergeAndDeduplicate).toHaveBeenCalledWith([], []);
    expect(result.current.records).toEqual(merged);
  });

  it("starts with no active filter", () => {
    vi.mocked(deduplicationService.mergeAndDeduplicate).mockReturnValue([]);

    const { result } = renderHook(() => useTimeline([], []));

    expect(result.current.activeFilter).toBeNull();
  });

  it("filters records by source when activeFilter is set", () => {
    const notifOnly = makeRecord({
      id: "r1",
      sources: [DataSourceType.NOTIFICATION_LOG],
    });
    const dbOnly = makeRecord({
      id: "r2",
      sources: [DataSourceType.DECRYPTED_DATABASE],
    });
    const both = makeRecord({
      id: "r3",
      sources: [DataSourceType.NOTIFICATION_LOG, DataSourceType.DECRYPTED_DATABASE],
    });

    vi.mocked(deduplicationService.mergeAndDeduplicate).mockReturnValue([
      notifOnly,
      dbOnly,
      both,
    ]);

    const { result } = renderHook(() => useTimeline([], []));

    act(() => {
      result.current.setFilter(DataSourceType.NOTIFICATION_LOG);
    });

    expect(result.current.activeFilter).toBe(DataSourceType.NOTIFICATION_LOG);
    expect(result.current.records).toHaveLength(2);
    expect(result.current.records.map((r) => r.id)).toEqual(["r1", "r3"]);
  });

  it("shows all records when filter is cleared", () => {
    const records = [
      makeRecord({ id: "r1", sources: [DataSourceType.NOTIFICATION_LOG] }),
      makeRecord({ id: "r2", sources: [DataSourceType.DECRYPTED_DATABASE] }),
    ];
    vi.mocked(deduplicationService.mergeAndDeduplicate).mockReturnValue(records);

    const { result } = renderHook(() => useTimeline([], []));

    act(() => {
      result.current.setFilter(DataSourceType.NOTIFICATION_LOG);
    });
    expect(result.current.records).toHaveLength(1);

    act(() => {
      result.current.setFilter(null);
    });
    expect(result.current.records).toHaveLength(2);
  });

  it("filters records by time slot (UTC day-of-week and hour)", () => {
    // 2023-11-14 is a Tuesday (day=2), set hours to 10:00 UTC
    const tuesdayAt10 = new Date(Date.UTC(2023, 10, 14, 10, 30, 0));
    // 2023-11-15 is a Wednesday (day=3), set hours to 10:00 UTC
    const wednesdayAt10 = new Date(Date.UTC(2023, 10, 15, 10, 15, 0));
    // 2023-11-14 is a Tuesday (day=2), set hours to 14:00 UTC
    const tuesdayAt14 = new Date(Date.UTC(2023, 10, 14, 14, 0, 0));

    const records = [
      makeRecord({ id: "r1", timestamp: tuesdayAt10.getTime() }),
      makeRecord({ id: "r2", timestamp: wednesdayAt10.getTime() }),
      makeRecord({ id: "r3", timestamp: tuesdayAt14.getTime() }),
    ];
    vi.mocked(deduplicationService.mergeAndDeduplicate).mockReturnValue(records);

    const { result } = renderHook(() => useTimeline([], []));

    // Filter to Tuesday (day=2), hour=10
    act(() => {
      result.current.filterByTimeSlot(2, 10);
    });

    expect(result.current.records).toHaveLength(1);
    expect(result.current.records[0]!.id).toBe("r1");
  });

  it("applies both source filter and time slot filter together", () => {
    const tuesdayAt10 = new Date(Date.UTC(2023, 10, 14, 10, 30, 0));

    const records = [
      makeRecord({
        id: "r1",
        timestamp: tuesdayAt10.getTime(),
        sources: [DataSourceType.NOTIFICATION_LOG],
      }),
      makeRecord({
        id: "r2",
        timestamp: tuesdayAt10.getTime(),
        sources: [DataSourceType.DECRYPTED_DATABASE],
      }),
    ];
    vi.mocked(deduplicationService.mergeAndDeduplicate).mockReturnValue(records);

    const { result } = renderHook(() => useTimeline([], []));

    act(() => {
      result.current.setFilter(DataSourceType.NOTIFICATION_LOG);
    });
    act(() => {
      result.current.filterByTimeSlot(2, 10);
    });

    expect(result.current.records).toHaveLength(1);
    expect(result.current.records[0]!.id).toBe("r1");
  });

  it("returns empty array when no records match filters", () => {
    const records = [
      makeRecord({
        id: "r1",
        sources: [DataSourceType.NOTIFICATION_LOG],
        timestamp: new Date(Date.UTC(2023, 10, 14, 10, 0, 0)).getTime(),
      }),
    ];
    vi.mocked(deduplicationService.mergeAndDeduplicate).mockReturnValue(records);

    const { result } = renderHook(() => useTimeline([], []));

    act(() => {
      result.current.setFilter(DataSourceType.DECRYPTED_DATABASE);
    });

    expect(result.current.records).toHaveLength(0);
  });

  it("passes notificationRecords and dbRecords to deduplication service", () => {
    const notifs = [makeRecord({ id: "n1" })];
    const dbs = [makeRecord({ id: "d1" })];
    vi.mocked(deduplicationService.mergeAndDeduplicate).mockReturnValue([]);

    renderHook(() => useTimeline(notifs, dbs));

    expect(deduplicationService.mergeAndDeduplicate).toHaveBeenCalledWith(
      notifs,
      dbs
    );
  });
});
