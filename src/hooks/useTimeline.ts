import { useState, useMemo, useCallback } from "react";
import type { EvidenceRecord, DataSourceType } from "@/types";
import { deduplicationService } from "@/services/DeduplicationService";

interface TimeSlotFilter {
  day: number;
  hour: number;
}

export function useTimeline(
  notificationRecords: EvidenceRecord[],
  dbRecords: EvidenceRecord[]
) {
  const [activeFilter, setActiveFilter] = useState<DataSourceType | null>(null);
  const [timeSlotFilter, setTimeSlotFilter] = useState<TimeSlotFilter | null>(
    null
  );

  const mergedRecords = useMemo(
    () => deduplicationService.mergeAndDeduplicate(notificationRecords, dbRecords),
    [notificationRecords, dbRecords]
  );

  const records = useMemo(() => {
    let filtered = mergedRecords;

    if (activeFilter !== null) {
      filtered = filtered.filter((r) => r.sources.includes(activeFilter));
    }

    if (timeSlotFilter !== null) {
      filtered = filtered.filter((r) => {
        const date = new Date(r.timestamp);
        return (
          date.getUTCDay() === timeSlotFilter.day &&
          date.getUTCHours() === timeSlotFilter.hour
        );
      });
    }

    return filtered;
  }, [mergedRecords, activeFilter, timeSlotFilter]);

  const setFilter = useCallback((source: DataSourceType | null) => {
    setActiveFilter(source);
  }, []);

  const filterByTimeSlot = useCallback((day: number, hour: number) => {
    setTimeSlotFilter({ day, hour });
  }, []);

  return {
    records,
    activeFilter,
    setFilter,
    filterByTimeSlot,
  };
}
