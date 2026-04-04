import { renderHook } from "@testing-library/react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { useEvidenceGaps } from "./useEvidenceGaps";
import { DataSourceType } from "@/types";
import type { EvidenceRecord, EvidenceGap } from "@/types";

vi.mock("@/services/EvidenceGapService", () => ({
  evidenceGapService: {
    detectGaps: vi.fn(),
  },
}));

import { evidenceGapService } from "@/services/EvidenceGapService";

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

describe("useEvidenceGaps", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns empty gaps when notification records are empty", () => {
    const dbRecords = [makeRecord({ id: "d1" })];

    const { result } = renderHook(() => useEvidenceGaps([], dbRecords));

    expect(evidenceGapService.detectGaps).not.toHaveBeenCalled();
    expect(result.current.gaps).toEqual([]);
    expect(result.current.gapCount).toBe(0);
  });

  it("returns empty gaps when db records are empty", () => {
    const notifRecords = [makeRecord({ id: "n1" })];

    const { result } = renderHook(() => useEvidenceGaps(notifRecords, []));

    expect(evidenceGapService.detectGaps).not.toHaveBeenCalled();
    expect(result.current.gaps).toEqual([]);
    expect(result.current.gapCount).toBe(0);
  });

  it("returns empty gaps when both arrays are empty", () => {
    const { result } = renderHook(() => useEvidenceGaps([], []));

    expect(evidenceGapService.detectGaps).not.toHaveBeenCalled();
    expect(result.current.gaps).toEqual([]);
    expect(result.current.gapCount).toBe(0);
  });

  it("calls detectGaps when both arrays are non-empty", () => {
    const notifs = [makeRecord({ id: "n1" })];
    const dbs = [makeRecord({ id: "d1" })];
    const mockGaps: EvidenceGap[] = [];
    vi.mocked(evidenceGapService.detectGaps).mockReturnValue(mockGaps);

    const { result } = renderHook(() => useEvidenceGaps(notifs, dbs));

    expect(evidenceGapService.detectGaps).toHaveBeenCalledWith(notifs, dbs);
    expect(result.current.gaps).toEqual([]);
    expect(result.current.gapCount).toBe(0);
  });

  it("returns detected gaps and correct gap count", () => {
    const notifs = [
      makeRecord({ id: "n1", sender: "Alice", content: "Hi" }),
      makeRecord({ id: "n2", sender: "Bob", content: "Hey" }),
    ];
    const dbs = [makeRecord({ id: "d1", sender: "Alice", content: "Hi" })];
    const mockGaps: EvidenceGap[] = [
      {
        notificationRecordId: "n2",
        sender: "Bob",
        content: "Hey",
        notificationTimestamp: 1700000000000,
      },
    ];
    vi.mocked(evidenceGapService.detectGaps).mockReturnValue(mockGaps);

    const { result } = renderHook(() => useEvidenceGaps(notifs, dbs));

    expect(result.current.gaps).toEqual(mockGaps);
    expect(result.current.gapCount).toBe(1);
  });

  it("recomputes gaps when inputs change", () => {
    const notifs1 = [makeRecord({ id: "n1" })];
    const dbs1 = [makeRecord({ id: "d1" })];
    vi.mocked(evidenceGapService.detectGaps).mockReturnValue([]);

    const { result, rerender } = renderHook(
      ({ notifs, dbs }) => useEvidenceGaps(notifs, dbs),
      { initialProps: { notifs: notifs1, dbs: dbs1 } }
    );

    expect(result.current.gapCount).toBe(0);

    const notifs2 = [
      makeRecord({ id: "n1" }),
      makeRecord({ id: "n2", sender: "Bob" }),
    ];
    const newGap: EvidenceGap = {
      notificationRecordId: "n2",
      sender: "Bob",
      content: "Hello",
      notificationTimestamp: 1700000000000,
    };
    vi.mocked(evidenceGapService.detectGaps).mockReturnValue([newGap]);

    rerender({ notifs: notifs2, dbs: dbs1 });

    expect(result.current.gaps).toEqual([newGap]);
    expect(result.current.gapCount).toBe(1);
  });
});
