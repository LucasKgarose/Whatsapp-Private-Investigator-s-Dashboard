import { DeduplicationServiceImpl } from "./DeduplicationService";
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

describe("DeduplicationService", () => {
  const service = new DeduplicationServiceImpl();

  it("should sort timeline by timestamp ascending", () => {
    const notifications = [
      makeRecord({ sender: "A", content: "foo", timestamp: 3000 }),
      makeRecord({ sender: "B", content: "bar", timestamp: 1000 }),
    ];
    const dbRecords = [
      makeRecord({ sender: "C", content: "baz", timestamp: 500, sources: [DataSourceType.DECRYPTED_DATABASE], status: MessageStatus.DELIVERED }),
    ];
    const result = service.mergeAndDeduplicate(notifications, dbRecords);
    for (let i = 1; i < result.length; i++) {
      expect(result[i]!.timestamp).toBeGreaterThanOrEqual(result[i - 1]!.timestamp);
    }
  });

  it("should deduplicate matching records into single entry with both sources", () => {
    const notifications = [
      makeRecord({ sender: "A", content: "foo", timestamp: 1000 }),
      makeRecord({ sender: "B", content: "bar", timestamp: 2000 }),
    ];
    const dbRecords = [
      makeRecord({ sender: "A", content: "foo", timestamp: 1001, sources: [DataSourceType.DECRYPTED_DATABASE], status: MessageStatus.READ }),
      makeRecord({ sender: "B", content: "bar", timestamp: 2001, sources: [DataSourceType.DECRYPTED_DATABASE], status: MessageStatus.DELETED }),
    ];
    const result = service.mergeAndDeduplicate(notifications, dbRecords);
    expect(result).toHaveLength(2);
    expect(result[0]!.sources).toContain(DataSourceType.NOTIFICATION_LOG);
    expect(result[0]!.sources).toContain(DataSourceType.DECRYPTED_DATABASE);
    expect(result[1]!.sources).toContain(DataSourceType.NOTIFICATION_LOG);
    expect(result[1]!.sources).toContain(DataSourceType.DECRYPTED_DATABASE);
  });

  it("should keep unmatched records separate", () => {
    const notifications = [
      makeRecord({ sender: "A", content: "foo", timestamp: 1000 }),
    ];
    const dbRecords = [
      makeRecord({ sender: "B", content: "bar", timestamp: 5000, sources: [DataSourceType.DECRYPTED_DATABASE], status: MessageStatus.READ }),
    ];
    const result = service.mergeAndDeduplicate(notifications, dbRecords);
    expect(result).toHaveLength(2);
    expect(result[0]!.sources).toEqual([DataSourceType.NOTIFICATION_LOG]);
    expect(result[1]!.sources).toEqual([DataSourceType.DECRYPTED_DATABASE]);
  });

  it("should use DB record timestamp and status for merged records", () => {
    const notifications = [
      makeRecord({ sender: "A", content: "hello", timestamp: 1000 }),
    ];
    const dbRecords = [
      makeRecord({ sender: "A", content: "hello", timestamp: 1500, sources: [DataSourceType.DECRYPTED_DATABASE], status: MessageStatus.READ }),
    ];
    const result = service.mergeAndDeduplicate(notifications, dbRecords);
    expect(result).toHaveLength(1);
    expect(result[0]!.timestamp).toBe(1500);
    expect(result[0]!.status).toBe(MessageStatus.READ);
  });

  it("should not match records with timestamp difference > 2000ms", () => {
    const notifications = [
      makeRecord({ sender: "A", content: "foo", timestamp: 1000 }),
    ];
    const dbRecords = [
      makeRecord({ sender: "A", content: "foo", timestamp: 4000, sources: [DataSourceType.DECRYPTED_DATABASE], status: MessageStatus.READ }),
    ];
    const result = service.mergeAndDeduplicate(notifications, dbRecords);
    expect(result).toHaveLength(2);
  });

  it("should handle empty inputs", () => {
    expect(service.mergeAndDeduplicate([], [])).toEqual([]);
    const notifs = [makeRecord({ sender: "A", content: "x", timestamp: 1000 })];
    expect(service.mergeAndDeduplicate(notifs, [])).toHaveLength(1);
    const dbs = [makeRecord({ sender: "A", content: "x", timestamp: 1000, sources: [DataSourceType.DECRYPTED_DATABASE], status: MessageStatus.READ })];
    expect(service.mergeAndDeduplicate([], dbs)).toHaveLength(1);
  });
});
