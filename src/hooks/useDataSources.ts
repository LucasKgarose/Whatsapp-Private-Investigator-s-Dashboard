import { useState, useCallback } from "react";
import { useMutation } from "@tanstack/react-query";
import { dataLoaderService } from "@/services/DataLoaderService";
import { auditTrailService } from "@/services/AuditTrailService";
import type {
  DataSourceSummary,
  NotificationLogEntry,
  DecryptedDbEntry,
} from "@/types";
import { DataSourceType } from "@/types";

export function useDataSources() {
  const [dataSources, setDataSources] = useState<DataSourceSummary[]>([]);
  const [notificationLogEntries, setNotificationLogEntries] = useState<
    NotificationLogEntry[]
  >([]);
  const [decryptedDbEntries, setDecryptedDbEntries] = useState<
    DecryptedDbEntry[]
  >([]);

  const notificationMutation = useMutation({
    mutationFn: (file: File) => dataLoaderService.loadNotificationLog(file),
    onSuccess: (entries, file) => {
      const summary: DataSourceSummary = {
        type: DataSourceType.NOTIFICATION_LOG,
        fileName: file.name,
        loadedAt: Date.now(),
        recordCount: entries.length,
      };
      setDataSources((prev) => [
        ...prev.filter((ds) => ds.type !== DataSourceType.NOTIFICATION_LOG),
        summary,
      ]);
      setNotificationLogEntries(entries);
      auditTrailService.logAction({
        userId: "system",
        actionType: "DATA_LOAD",
        description: `Loaded notification log: ${file.name} (${entries.length} records)`,
      });
    },
  });

  const decryptedDbMutation = useMutation({
    mutationFn: (file: File) => dataLoaderService.loadDecryptedDatabase(file),
    onSuccess: (entries, file) => {
      const summary: DataSourceSummary = {
        type: DataSourceType.DECRYPTED_DATABASE,
        fileName: file.name,
        loadedAt: Date.now(),
        recordCount: entries.length,
      };
      setDataSources((prev) => [
        ...prev.filter((ds) => ds.type !== DataSourceType.DECRYPTED_DATABASE),
        summary,
      ]);
      setDecryptedDbEntries(entries);
      auditTrailService.logAction({
        userId: "system",
        actionType: "DATA_LOAD",
        description: `Loaded decrypted database: ${file.name} (${entries.length} records)`,
      });
    },
  });

  const loadNotificationLog = useCallback(
    (file: File) => {
      notificationMutation.mutate(file);
    },
    [notificationMutation]
  );

  const loadDecryptedDatabase = useCallback(
    (file: File) => {
      decryptedDbMutation.mutate(file);
    },
    [decryptedDbMutation]
  );

  const isLoading =
    notificationMutation.isPending || decryptedDbMutation.isPending;

  const error =
    (notificationMutation.error as Error | null) ??
    (decryptedDbMutation.error as Error | null);

  const restoreDataSources = useCallback(
    (
      sources: DataSourceSummary[],
      notifEntries: NotificationLogEntry[],
      dbEntries: DecryptedDbEntry[]
    ) => {
      setDataSources(sources);
      setNotificationLogEntries(notifEntries);
      setDecryptedDbEntries(dbEntries);
    },
    []
  );

  return {
    loadNotificationLog,
    loadDecryptedDatabase,
    dataSources,
    notificationLogEntries,
    decryptedDbEntries,
    isLoading,
    error,
    restoreDataSources,
  };
}
