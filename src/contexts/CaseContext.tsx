import { createContext, useContext, useMemo, useCallback, useEffect, useRef, type ReactNode } from "react";
import type {
  CaseInfo,
  CreateCaseInput,
  DataSourceSummary,
  DataSourceType,
  EvidenceRecord,
  EvidenceGap,
  AuditEntry,
  NotificationLogEntry,
  DecryptedDbEntry,
} from "@/types";
import { DataSourceType as DSType, MessageStatus } from "@/types";
import { useCaseData } from "@/hooks/useCaseData";
import { useDataSources } from "@/hooks/useDataSources";
import { useTimeline } from "@/hooks/useTimeline";
import { useSelectedRecord } from "@/hooks/useSelectedRecord";
import { useEvidenceGaps } from "@/hooks/useEvidenceGaps";
import { useAuditTrail } from "@/hooks/useAuditTrail";
import { hashService, buildCanonicalString } from "@/services/HashService";
import { saveCaseState, loadCaseState, type PersistedCaseState } from "@/services/CasePersistenceService";

export interface CaseContextValue {
  caseInfo: CaseInfo | null;
  dataSources: DataSourceSummary[];
  timelineRecords: EvidenceRecord[];
  selectedRecord: EvidenceRecord | null;
  evidenceGaps: EvidenceGap[];
  auditEntries: ReadonlyArray<AuditEntry>;
  actions: {
    createCase: (input: CreateCaseInput) => void;
    loadFile: (file: File, type: DataSourceType) => void;
    selectRecord: (id: string) => void;
    setSourceFilter: (source: DataSourceType | null) => void;
    filterByTimeSlot: (day: number, hour: number) => void;
    addNote: (note: string) => void;
    loadCase: (caseNumber: string) => void;
  };
}

const CaseContext = createContext<CaseContextValue | undefined>(undefined);

/**
 * Convert NotificationLogEntry[] to EvidenceRecord[] for use by domain hooks.
 */
export function convertNotificationEntries(
  entries: NotificationLogEntry[]
): EvidenceRecord[] {
  return entries.map((entry) => {
    const canonical = buildCanonicalString(entry.sender, entry.content, entry.timestamp);
    return {
      id: entry.id,
      sender: entry.sender,
      content: entry.content,
      timestamp: entry.timestamp,
      sources: [DSType.NOTIFICATION_LOG],
      status: null,
      hashMD5: hashService.computeMD5(canonical),
      hashSHA256: "",
      isUserDeleted: false,
    };
  });
}

/**
 * Convert DecryptedDbEntry[] to EvidenceRecord[] for use by domain hooks.
 */
export function convertDecryptedDbEntries(
  entries: DecryptedDbEntry[]
): EvidenceRecord[] {
  return entries.map((entry) => {
    const canonical = buildCanonicalString(entry.sender, entry.content, entry.timestamp);
    return {
      id: entry.id,
      sender: entry.sender,
      content: entry.content,
      timestamp: entry.timestamp,
      sources: [DSType.DECRYPTED_DATABASE],
      status: entry.status,
      hashMD5: hashService.computeMD5(canonical),
      hashSHA256: "",
      isUserDeleted: false,
    };
  });
}

export function CaseContextProvider({ children }: { children: ReactNode }) {
  const { caseInfo, createCase, addNote, restoreCase } = useCaseData();
  const {
    loadNotificationLog,
    loadDecryptedDatabase,
    dataSources,
    notificationLogEntries,
    decryptedDbEntries,
    isLoading: _isLoading,
    error: _error,
    restoreDataSources,
  } = useDataSources();

  // Convert raw entries to EvidenceRecord[] for downstream hooks
  const notificationRecords = useMemo(
    () => convertNotificationEntries(notificationLogEntries),
    [notificationLogEntries]
  );
  const dbRecords = useMemo(
    () => convertDecryptedDbEntries(decryptedDbEntries),
    [decryptedDbEntries]
  );

  const { records: timelineRecords, activeFilter: _activeFilter, setFilter, filterByTimeSlot } =
    useTimeline(notificationRecords, dbRecords);

  const { selectedRecord, selectRecord } = useSelectedRecord(timelineRecords);

  const { gaps: evidenceGaps } = useEvidenceGaps(notificationRecords, dbRecords);

  const { entries: auditEntries } = useAuditTrail();

  const loadFile = useCallback(
    (file: File, type: DataSourceType) => {
      if (type === DSType.NOTIFICATION_LOG) {
        loadNotificationLog(file);
      } else {
        loadDecryptedDatabase(file);
      }
    },
    [loadNotificationLog, loadDecryptedDatabase]
  );

  // --- localStorage persistence ---
  // Track whether we're currently restoring to avoid save loops
  const isRestoringRef = useRef(false);

  // Save case state to localStorage whenever relevant data changes
  useEffect(() => {
    if (isRestoringRef.current || !caseInfo) return;
    const state: PersistedCaseState = {
      caseInfo: { ...caseInfo, dataSources },
      dataSources,
      evidenceRecords: timelineRecords,
    };
    saveCaseState(state);
  }, [caseInfo, dataSources, timelineRecords]);

  // Load case from localStorage
  const loadCase = useCallback(
    (caseNumber: string) => {
      const persisted = loadCaseState(caseNumber);
      if (!persisted) return;

      isRestoringRef.current = true;

      restoreCase(persisted.caseInfo);

      // Separate records by source for the data sources hook
      const notifRecords = persisted.evidenceRecords.filter((r) =>
        r.sources.includes(DSType.NOTIFICATION_LOG) && r.sources.length === 1
      );
      const dbRecs = persisted.evidenceRecords.filter((r) =>
        r.sources.includes(DSType.DECRYPTED_DATABASE) && r.sources.length === 1
      );

      // Convert EvidenceRecords back to raw entries for the hooks
      const restoredNotifEntries: NotificationLogEntry[] = notifRecords.map((r) => ({
        id: r.id,
        sender: r.sender,
        content: r.content,
        timestamp: r.timestamp,
        appPackage: "",
      }));
      const restoredDbEntries: DecryptedDbEntry[] = dbRecs.map((r) => ({
        id: r.id,
        sender: r.sender,
        content: r.content,
        timestamp: r.timestamp,
        status: r.status ?? MessageStatus.READ,
        isDeleted: r.isUserDeleted,
        readTimestamp: null,
        deliveredTimestamp: null,
      }));

      restoreDataSources(persisted.dataSources, restoredNotifEntries, restoredDbEntries);

      // Allow saves again on next tick
      setTimeout(() => {
        isRestoringRef.current = false;
      }, 0);
    },
    [restoreCase, restoreDataSources]
  );

  const value = useMemo<CaseContextValue>(
    () => ({
      caseInfo,
      dataSources,
      timelineRecords,
      selectedRecord,
      evidenceGaps,
      auditEntries,
      actions: {
        createCase,
        loadFile,
        selectRecord,
        setSourceFilter: setFilter,
        filterByTimeSlot,
        addNote,
        loadCase,
      },
    }),
    [
      caseInfo,
      dataSources,
      timelineRecords,
      selectedRecord,
      evidenceGaps,
      auditEntries,
      createCase,
      loadFile,
      selectRecord,
      setFilter,
      filterByTimeSlot,
      addNote,
      loadCase,
    ]
  );

  return (
    <CaseContext.Provider value={value}>{children}</CaseContext.Provider>
  );
}

export function useCaseContext(): CaseContextValue {
  const context = useContext(CaseContext);
  if (context === undefined) {
    throw new Error("useCaseContext must be used within a CaseContextProvider");
  }
  return context;
}
