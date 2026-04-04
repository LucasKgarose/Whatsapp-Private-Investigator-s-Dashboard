import { EvidenceGapServiceImpl } from "./EvidenceGapService";
import { DataSourceType, MessageStatus } from "@/types";
import type { EvidenceRecord } from "@/types";
import { describe, it, expect } from "vitest";

function makeRecord(
  overrides: Partial<EvidenceRecord> & { sender: string; content: string; timestamp: number }
): EvidenceRecord {
  return {
    id: overrides.id ?? crypto.randomUUID(),
    sender: overrides.sender,
    content: overrides.content,
    timestamp: overrides.timestamp,
    sources: overrides.sources ?? [DataSourceType.NOTIFICATION_LOG],
    status: overrides.status ?? null,
    hashMD5: overrides.hashMD5 ?? "",
    hashSHA256: overrides.hashSHA256 ?? "",
    isUserDeleted: overrides.isUserDeleted ?? false,
  };
}

describe("EvidenceGapService", () => {
  const service = new EvidenceGapServiceImpl();

  it("should detect gaps for unmatched notification records", () => {
    const notifications = [
      makeRecord({ id: "n1", sender: "A", content: "foo", timestamp: 1000 }),
      makeRecord({ id: "n2", sender: "B", content: "bar", timestamp: 2000 }),
    ];
    const dbRecords = [
      makeRecord({ sender: "A", content: "foo", timestamp: 1001, sources: [DataSourceType.DECRYPTED_DATABASE], status: MessageStatus.READ }),
    ];
    const gaps = service.detectGaps(notifications, dbRecords);
    expect(gaps).toHaveLength(1);
    expect(gaps[0]!.sender).toBe("B");
    expect(gaps[0]!.notificationRecordId).toBe("n2");
    expect(gaps[0]!.notificationTimestamp).toBe(2000);
  });

  it("should return empty array when all notifications match", () => {
    const notifications = [
      makeRecord({ sender: "A", content: "foo", timestamp: 1000 }),
    ];
    const dbRecords = [
      makeRecord({ sender: "A", content: "foo", timestamp: 1500, sources: [DataSourceType.DECRYPTED_DATABASE], status: MessageStatus.READ }),
    ];
    const gaps = service.detectGaps(notifications, dbRecords);
    expect(gaps).toHaveLength(0);
  });

  it("should flag all notifications as gaps when DB is empty", () => {
    const notifications = [
      makeRecord({ id: "n1", sender: "A", content: "foo", timestamp: 1000 }),
      makeRecord({ id: "n2", sender: "B", content: "bar", timestamp: 2000 }),
    ];
    const gaps = service.detectGaps(notifications, []);
    expect(gaps).toHaveLength(2);
  });

  it("should not match records with timestamp difference > 2000ms", () => {
    const notifications = [
      makeRecord({ id: "n1", sender: "A", content: "foo", timestamp: 1000 }),
    ];
    const dbRecords = [
      makeRecord({ sender: "A", content: "foo", timestamp: 4000, sources: [DataSourceType.DECRYPTED_DATABASE], status: MessageStatus.READ }),
    ];
    const gaps = service.detectGaps(notifications, dbRecords);
    expect(gaps).toHaveLength(1);
  });
});
