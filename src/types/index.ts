export enum DataSourceType {
  NOTIFICATION_LOG = "NOTIFICATION_LOG",
  DECRYPTED_DATABASE = "DECRYPTED_DATABASE",
}

export enum MessageStatus {
  READ = "READ",
  DELIVERED = "DELIVERED",
  DELETED = "DELETED",
}

export interface NotificationLogEntry {
  id: string;
  sender: string;
  content: string;
  timestamp: number; // Unix epoch ms
  appPackage: string;
}

export interface DecryptedDbEntry {
  id: string;
  sender: string;
  content: string;
  timestamp: number; // Unix epoch ms
  status: MessageStatus;
  isDeleted: boolean;
  readTimestamp: number | null;
  deliveredTimestamp: number | null;
}

export interface EvidenceRecord {
  id: string;
  sender: string;
  content: string;
  timestamp: number; // Unix epoch ms
  sources: DataSourceType[]; // one or both
  status: MessageStatus | null; // null if only from notification log
  hashMD5: string;
  hashSHA256: string;
  isUserDeleted: boolean; // true if flagged as evidence gap
}

export interface EvidenceGap {
  notificationRecordId: string;
  sender: string;
  content: string;
  notificationTimestamp: number;
}

export interface CaseInfo {
  caseNumber: string;
  createdAt: number;
  investigatorId: string;
  deviceIMEI: string;
  osVersion: string;
  notes: string[];
  dataSources: DataSourceSummary[];
}

export interface CreateCaseInput {
  investigatorId: string;
  deviceIMEI: string;
  osVersion: string;
}

export interface DataSourceSummary {
  type: DataSourceType;
  fileName: string;
  loadedAt: number;
  recordCount: number;
}

export interface HeatmapCell {
  dayOfWeek: number; // 0 (Sunday) - 6 (Saturday)
  hourOfDay: number; // 0 - 23
  count: number;
}

export type AuditActionType =
  | "DATA_LOAD"
  | "FILTER_CHANGE"
  | "EXPORT"
  | "CASE_CREATE"
  | "NOTE_ADDED"
  | "RECORD_SELECT";

export interface AuditEntry {
  readonly id: string;
  readonly timestamp: number;
  readonly userId: string;
  readonly actionType: AuditActionType;
  readonly description: string;
}

export interface AuditFilter {
  actionType?: AuditActionType;
  startDate?: number;
  endDate?: number;
}
