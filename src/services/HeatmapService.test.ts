import { HeatmapServiceImpl } from "./HeatmapService";
import { DataSourceType } from "@/types";
import type { EvidenceRecord } from "@/types";
import { describe, it, expect } from "vitest";

function makeRecord(timestamp: number): EvidenceRecord {
  return {
    id: crypto.randomUUID(),
    sender: "A",
    content: "test",
    timestamp,
    sources: [DataSourceType.NOTIFICATION_LOG],
    status: null,
    hashMD5: "",
    hashSHA256: "",
    isUserDeleted: false,
  };
}

describe("HeatmapService", () => {
  const service = new HeatmapServiceImpl();

  it("should produce a 7x24 matrix", () => {
    const matrix = service.computeHeatmapData([]);
    expect(matrix).toHaveLength(7);
    for (const row of matrix) {
      expect(row).toHaveLength(24);
    }
  });

  it("should use dayOfWeek and hourOfDay field names", () => {
    const matrix = service.computeHeatmapData([]);
    expect(matrix[0]![0]).toHaveProperty("dayOfWeek", 0);
    expect(matrix[0]![0]).toHaveProperty("hourOfDay", 0);
    expect(matrix[0]![0]).toHaveProperty("count", 0);
  });

  it("should aggregate records into correct heatmap cells", () => {
    // Jan 1, 2023 00:00 UTC is a Sunday (day 0)
    const records = [
      makeRecord(Date.UTC(2023, 0, 1, 0)),  // Sunday 00:00
      makeRecord(Date.UTC(2023, 0, 1, 0)),  // Sunday 00:00
      makeRecord(Date.UTC(2023, 0, 1, 1)),  // Sunday 01:00
    ];
    const matrix = service.computeHeatmapData(records);
    expect(matrix[0]![0]!.count).toBe(2); // Sunday 00:00
    expect(matrix[0]![1]!.count).toBe(1); // Sunday 01:00
  });

  it("should have total cell counts equal to total records", () => {
    const records = [
      makeRecord(Date.UTC(2023, 0, 2, 10)), // Monday 10:00
      makeRecord(Date.UTC(2023, 0, 3, 15)), // Tuesday 15:00
      makeRecord(Date.UTC(2023, 0, 4, 20)), // Wednesday 20:00
    ];
    const matrix = service.computeHeatmapData(records);
    const totalCount = matrix.flat().reduce((sum, cell) => sum + cell.count, 0);
    expect(totalCount).toBe(3);
  });
});
