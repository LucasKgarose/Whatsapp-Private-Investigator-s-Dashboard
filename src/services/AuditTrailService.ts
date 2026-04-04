import type { AuditEntry, AuditFilter } from "@/types";
import type { AuditTrailService, AuditAction } from "./interfaces";

export class AuditTrailServiceImpl implements AuditTrailService {
  private entries: AuditEntry[] = [];

  logAction(action: AuditAction): void {
    const entry: AuditEntry = Object.freeze({
      id: crypto.randomUUID(),
      timestamp: Date.now(),
      userId: action.userId,
      actionType: action.actionType,
      description: action.description,
    });
    this.entries.push(entry);
  }

  getEntries(): ReadonlyArray<AuditEntry> {
    return this.entries;
  }

  getFilteredEntries(filter: AuditFilter): ReadonlyArray<AuditEntry> {
    return this.entries.filter((e) => {
      if (filter.actionType && e.actionType !== filter.actionType) return false;
      if (filter.startDate !== undefined && e.timestamp < filter.startDate) return false;
      if (filter.endDate !== undefined && e.timestamp > filter.endDate) return false;
      return true;
    });
  }
}

export const auditTrailService = new AuditTrailServiceImpl();
