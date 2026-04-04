import { useMemo, useCallback } from "react";
import type { EvidenceRecord, HeatmapCell } from "@/types";
import { heatmapService } from "@/services/HeatmapService";

export function useHeatmap(
  records: EvidenceRecord[],
  filterByTimeSlot: (day: number, hour: number) => void
) {
  const heatmapData = useMemo<HeatmapCell[][]>(
    () => heatmapService.computeHeatmapData(records),
    [records]
  );

  const onCellClick = useCallback(
    (day: number, hour: number) => {
      filterByTimeSlot(day, hour);
    },
    [filterByTimeSlot]
  );

  return { heatmapData, onCellClick };
}
