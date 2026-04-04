import { useMemo } from "react";
import type { EvidenceRecord, EvidenceGap } from "@/types";
import { evidenceGapService } from "@/services/EvidenceGapService";

export function useEvidenceGaps(
  notificationRecords: EvidenceRecord[],
  dbRecords: EvidenceRecord[]
) {
  const gaps = useMemo<EvidenceGap[]>(() => {
    if (notificationRecords.length === 0 || dbRecords.length === 0) {
      return [];
    }
    return evidenceGapService.detectGaps(notificationRecords, dbRecords);
  }, [notificationRecords, dbRecords]);

  const gapCount = gaps.length;

  return { gaps, gapCount };
}
