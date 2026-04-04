import { AuditTrailServiceImpl } from "./AuditTrailService";
import { describe, it, expect } from "vitest";

describe("AuditTrailService", () => {
  it("should append entries and freeze them", () => {
    const service = new AuditTrailServiceImpl();
    service.logAction({ userId: "user1", actionType: "DATA_LOAD", description: "Loaded file" });
    const entries = service.getEntries();
    expect(entries).toHaveLength(1);
    expect(Object.isFrozen(entries[0])).toBe(true);
    expect(entries[0]!.actionType).toBe("DATA_LOAD");
    expect(entries[0]!.userId).toBe("user1");
  });

  it("should be append-only — previous entries unchanged after new append", () => {
    const service = new AuditTrailServiceImpl();
    service.logAction({ userId: "user1", actionType: "DATA_LOAD", description: "First" });
    const firstEntry = service.getEntries()[0]!;
    const firstId = firstEntry.id;

    service.logAction({ userId: "user1", actionType: "CASE_CREATE", description: "Second" });
    expect(service.getEntries()).toHaveLength(2);
    expect(service.getEntries()[0]!.id).toBe(firstId);
    expect(service.getEntries()[0]!.description).toBe("First");
  });

  it("should filter by action type", () => {
    const service = new AuditTrailServiceImpl();
    service.logAction({ userId: "user1", actionType: "DATA_LOAD", description: "Load 1" });
    service.logAction({ userId: "user1", actionType: "CASE_CREATE", description: "Create" });
    service.logAction({ userId: "user1", actionType: "DATA_LOAD", description: "Load 2" });

    const filtered = service.getFilteredEntries({ actionType: "DATA_LOAD" });
    expect(filtered).toHaveLength(2);
    expect(filtered.every((e) => e.actionType === "DATA_LOAD")).toBe(true);
  });

  it("should filter by date range", () => {
    const service = new AuditTrailServiceImpl();
    service.logAction({ userId: "user1", actionType: "DATA_LOAD", description: "Load" });

    const now = Date.now();
    const filtered = service.getFilteredEntries({ startDate: now - 5000, endDate: now + 5000 });
    expect(filtered).toHaveLength(1);

    const empty = service.getFilteredEntries({ startDate: now + 10000 });
    expect(empty).toHaveLength(0);
  });
});
