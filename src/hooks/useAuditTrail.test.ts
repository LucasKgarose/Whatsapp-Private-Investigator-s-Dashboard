import { renderHook, act } from "@testing-library/react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import type { AuditEntry, AuditFilter } from "@/types";

vi.mock("@/services/AuditTrailService", () => ({
  auditTrailService: {
    getEntries: vi.fn(),
    getFilteredEntries: vi.fn(),
  },
}));

import { auditTrailService } from "@/services/AuditTrailService";
import { useAuditTrail } from "./useAuditTrail";

const sampleEntries: AuditEntry[] = [
  {
    id: "a1",
    timestamp: 1700000000000,
    userId: "inv-1",
    actionType: "DATA_LOAD",
    description: "Loaded notification log",
  },
  {
    id: "a2",
    timestamp: 1700000060000,
    userId: "inv-1",
    actionType: "FILTER_CHANGE",
    description: "Applied source filter",
  },
  {
    id: "a3",
    timestamp: 1700000120000,
    userId: "inv-2",
    actionType: "CASE_CREATE",
    description: "Created case",
  },
];

describe("useAuditTrail", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns all entries when no filter is set", () => {
    vi.mocked(auditTrailService.getEntries).mockReturnValue(sampleEntries);

    const { result } = renderHook(() => useAuditTrail());

    expect(auditTrailService.getEntries).toHaveBeenCalled();
    expect(auditTrailService.getFilteredEntries).not.toHaveBeenCalled();
    expect(result.current.entries).toBe(sampleEntries);
  });

  it("returns filtered entries when filter is applied", () => {
    vi.mocked(auditTrailService.getEntries).mockReturnValue(sampleEntries);
    const filtered = [sampleEntries[0]!];
    vi.mocked(auditTrailService.getFilteredEntries).mockReturnValue(filtered);

    const { result } = renderHook(() => useAuditTrail());

    const filterValue: AuditFilter = { actionType: "DATA_LOAD" };
    act(() => {
      result.current.filter(filterValue);
    });

    expect(auditTrailService.getFilteredEntries).toHaveBeenCalledWith(filterValue);
    expect(result.current.entries).toBe(filtered);
  });

  it("returns empty array when service has no entries", () => {
    vi.mocked(auditTrailService.getEntries).mockReturnValue([]);

    const { result } = renderHook(() => useAuditTrail());

    expect(result.current.entries).toEqual([]);
  });

  it("applies date range filter correctly", () => {
    vi.mocked(auditTrailService.getEntries).mockReturnValue(sampleEntries);
    const filtered = [sampleEntries[0]!, sampleEntries[1]!];
    vi.mocked(auditTrailService.getFilteredEntries).mockReturnValue(filtered);

    const { result } = renderHook(() => useAuditTrail());

    const dateFilter: AuditFilter = {
      startDate: 1700000000000,
      endDate: 1700000060000,
    };
    act(() => {
      result.current.filter(dateFilter);
    });

    expect(auditTrailService.getFilteredEntries).toHaveBeenCalledWith(dateFilter);
    expect(result.current.entries).toBe(filtered);
  });

  it("applies combined action type and date range filter", () => {
    vi.mocked(auditTrailService.getEntries).mockReturnValue(sampleEntries);
    const filtered = [sampleEntries[0]!];
    vi.mocked(auditTrailService.getFilteredEntries).mockReturnValue(filtered);

    const { result } = renderHook(() => useAuditTrail());

    const combinedFilter: AuditFilter = {
      actionType: "DATA_LOAD",
      startDate: 1700000000000,
      endDate: 1700000060000,
    };
    act(() => {
      result.current.filter(combinedFilter);
    });

    expect(auditTrailService.getFilteredEntries).toHaveBeenCalledWith(combinedFilter);
    expect(result.current.entries).toBe(filtered);
  });
});
