import { renderHook, act, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { createElement, type ReactNode } from "react";
import { useDataSources } from "./useDataSources";
import { DataSourceType } from "@/types";
import { auditTrailService } from "@/services/AuditTrailService";

vi.mock("@/services/DataLoaderService", () => ({
  dataLoaderService: {
    loadNotificationLog: vi.fn(),
    loadDecryptedDatabase: vi.fn(),
  },
}));

vi.mock("@/services/AuditTrailService", () => ({
  auditTrailService: {
    logAction: vi.fn(),
  },
}));

import { dataLoaderService } from "@/services/DataLoaderService";

function createWrapper() {
  const queryClient = new QueryClient({
    defaultOptions: { mutations: { retry: false } },
  });
  return function Wrapper({ children }: { children: ReactNode }) {
    return createElement(QueryClientProvider, { client: queryClient }, children);
  };
}

function createMockFile(name: string, content: string): File {
  return new File([content], name, { type: "application/json" });
}

describe("useDataSources", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("starts with empty state", () => {
    const { result } = renderHook(() => useDataSources(), {
      wrapper: createWrapper(),
    });

    expect(result.current.dataSources).toEqual([]);
    expect(result.current.notificationLogEntries).toEqual([]);
    expect(result.current.decryptedDbEntries).toEqual([]);
    expect(result.current.isLoading).toBe(false);
    expect(result.current.error).toBeNull();
  });

  it("loads notification log and updates state", async () => {
    const mockEntries = [
      {
        id: "n1",
        sender: "Alice",
        content: "Hello",
        timestamp: 1700000000000,
        appPackage: "com.whatsapp",
      },
    ];
    vi.mocked(dataLoaderService.loadNotificationLog).mockResolvedValue(
      mockEntries
    );

    const { result } = renderHook(() => useDataSources(), {
      wrapper: createWrapper(),
    });

    const file = createMockFile("notifications.json", "{}");

    act(() => {
      result.current.loadNotificationLog(file);
    });

    await waitFor(() => {
      expect(result.current.dataSources).toHaveLength(1);
    });

    expect(result.current.dataSources[0]!.type).toBe(
      DataSourceType.NOTIFICATION_LOG
    );
    expect(result.current.dataSources[0]!.fileName).toBe("notifications.json");
    expect(result.current.dataSources[0]!.recordCount).toBe(1);
    expect(result.current.notificationLogEntries).toEqual(mockEntries);
    expect(auditTrailService.logAction).toHaveBeenCalledWith(
      expect.objectContaining({
        userId: "system",
        actionType: "DATA_LOAD",
        description: expect.stringContaining("notifications.json"),
      })
    );
  });

  it("loads decrypted database and updates state", async () => {
    const mockEntries = [
      {
        id: "d1",
        sender: "Bob",
        content: "Hi",
        timestamp: 1700000001000,
        status: "READ",
        isDeleted: false,
        readTimestamp: 1700000002000,
        deliveredTimestamp: 1700000001500,
      },
    ];
    vi.mocked(dataLoaderService.loadDecryptedDatabase).mockResolvedValue(
      mockEntries as any
    );

    const { result } = renderHook(() => useDataSources(), {
      wrapper: createWrapper(),
    });

    const file = createMockFile("database.json", "{}");

    act(() => {
      result.current.loadDecryptedDatabase(file);
    });

    await waitFor(() => {
      expect(result.current.dataSources).toHaveLength(1);
    });

    expect(result.current.dataSources[0]!.type).toBe(
      DataSourceType.DECRYPTED_DATABASE
    );
    expect(result.current.dataSources[0]!.fileName).toBe("database.json");
    expect(result.current.dataSources[0]!.recordCount).toBe(1);
    expect(result.current.decryptedDbEntries).toEqual(mockEntries);
    expect(auditTrailService.logAction).toHaveBeenCalledWith(
      expect.objectContaining({
        userId: "system",
        actionType: "DATA_LOAD",
        description: expect.stringContaining("database.json"),
      })
    );
  });

  it("replaces existing data source of same type on reload", async () => {
    const firstEntries = [
      {
        id: "n1",
        sender: "Alice",
        content: "First",
        timestamp: 1700000000000,
        appPackage: "com.whatsapp",
      },
    ];
    const secondEntries = [
      {
        id: "n2",
        sender: "Bob",
        content: "Second",
        timestamp: 1700000001000,
        appPackage: "com.whatsapp",
      },
      {
        id: "n3",
        sender: "Carol",
        content: "Third",
        timestamp: 1700000002000,
        appPackage: "com.whatsapp",
      },
    ];

    vi.mocked(dataLoaderService.loadNotificationLog)
      .mockResolvedValueOnce(firstEntries)
      .mockResolvedValueOnce(secondEntries);

    const { result } = renderHook(() => useDataSources(), {
      wrapper: createWrapper(),
    });

    act(() => {
      result.current.loadNotificationLog(
        createMockFile("first.json", "{}")
      );
    });

    await waitFor(() => {
      expect(result.current.dataSources).toHaveLength(1);
    });

    act(() => {
      result.current.loadNotificationLog(
        createMockFile("second.json", "{}")
      );
    });

    await waitFor(() => {
      expect(result.current.dataSources[0]!.fileName).toBe("second.json");
    });

    // Should still be 1 data source (replaced, not appended)
    expect(result.current.dataSources).toHaveLength(1);
    expect(result.current.dataSources[0]!.recordCount).toBe(2);
    expect(result.current.notificationLogEntries).toEqual(secondEntries);
  });

  it("exposes error when loading fails", async () => {
    vi.mocked(dataLoaderService.loadNotificationLog).mockRejectedValue(
      new Error("Parse failed")
    );

    const { result } = renderHook(() => useDataSources(), {
      wrapper: createWrapper(),
    });

    act(() => {
      result.current.loadNotificationLog(
        createMockFile("bad.json", "invalid")
      );
    });

    await waitFor(() => {
      expect(result.current.error).not.toBeNull();
    });

    expect(result.current.error!.message).toBe("Parse failed");
  });
});
