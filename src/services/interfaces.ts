import type {
  NotificationLogEntry,
  DecryptedDbEntry,
  EvidenceRecord,
  EvidenceGap,
  AuditActionType,
  AuditEntry,
  AuditFilter,
  HeatmapCell,
} from "@/types";

export interface AuditAction {
  userId: string;
  actionType: AuditActionType;
  description: string;
}

export interface DataLoaderService {
  loadNotificationLog(file: File): Promise<NotificationLogEntry[]>;
  loadDecryptedDatabase(file: File): Promise<DecryptedDbEntry[]>;
}

export interface HashService {
  computeMD5(content: string): string;
  computeSHA256(content: string): Promise<string>;
}

export interface DeduplicationService {
  mergeAndDeduplicate(
    notifications: EvidenceRecord[],
    dbRecords: EvidenceRecord[]
  ): EvidenceRecord[];
}

export interface EvidenceGapService {
  detectGaps(
    notifications: EvidenceRecord[],
    dbRecords: EvidenceRecord[]
  ): EvidenceGap[];
}

export interface AuditTrailService {
  logAction(action: AuditAction): void;
  getEntries(): ReadonlyArray<AuditEntry>;
  getFilteredEntries(filter: AuditFilter): ReadonlyArray<AuditEntry>;
}

export interface HeatmapService {
  computeHeatmapData(records: EvidenceRecord[]): HeatmapCell[][];
}
