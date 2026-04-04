import type { EvidenceRecord, HeatmapCell } from "@/types";
import type { HeatmapService } from "./interfaces";

export class HeatmapServiceImpl implements HeatmapService {
  computeHeatmapData(records: EvidenceRecord[]): HeatmapCell[][] {
    // 7 days x 24 hours
    const matrix: HeatmapCell[][] = Array.from({ length: 7 }, (_, day) =>
      Array.from({ length: 24 }, (_, hour) => ({
        dayOfWeek: day,
        hourOfDay: hour,
        count: 0,
      }))
    );

    for (const rec of records) {
      const date = new Date(rec.timestamp);
      const day = date.getUTCDay();
      const hour = date.getUTCHours();
      matrix[day]![hour]!.count++;
    }

    return matrix;
  }
}

export const heatmapService = new HeatmapServiceImpl();
