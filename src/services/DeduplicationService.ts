import type { EvidenceRecord } from "@/types";
import { DataSourceType } from "@/types";
import { hashService, buildCanonicalString } from "./HashService";
import type { DeduplicationService } from "./interfaces";

export class DeduplicationServiceImpl implements DeduplicationService {
  mergeAndDeduplicate(
    notifications: EvidenceRecord[],
    dbRecords: EvidenceRecord[]
  ): EvidenceRecord[] {
    const result: EvidenceRecord[] = [];
    const usedDbIndexes = new Set<number>();
    const usedNotifIndexes = new Set<number>();

    // Match notification records to DB records
    for (let ni = 0; ni < notifications.length; ni++) {
      const notif = notifications[ni]!;
      const dbIdx = dbRecords.findIndex(
        (db, i) =>
          !usedDbIndexes.has(i) &&
          db.sender === notif.sender &&
          db.content === notif.content &&
          Math.abs(db.timestamp - notif.timestamp) <= 2000
      );

      if (dbIdx !== -1) {
        usedDbIndexes.add(dbIdx);
        usedNotifIndexes.add(ni);
        const db = dbRecords[dbIdx]!;
        const canonical = buildCanonicalString(db.sender, db.content, db.timestamp);
        result.push({
          id: db.id,
          sender: db.sender,
          content: db.content,
          timestamp: db.timestamp,
          sources: [DataSourceType.NOTIFICATION_LOG, DataSourceType.DECRYPTED_DATABASE],
          status: db.status,
          hashMD5: hashService.computeMD5(canonical),
          hashSHA256: "",
          isUserDeleted: false,
        });
      }
    }

    // Add unmatched notification records
    for (let ni = 0; ni < notifications.length; ni++) {
      if (!usedNotifIndexes.has(ni)) {
        const notif = notifications[ni]!;
        const canonical = buildCanonicalString(notif.sender, notif.content, notif.timestamp);
        result.push({
          id: notif.id,
          sender: notif.sender,
          content: notif.content,
          timestamp: notif.timestamp,
          sources: [DataSourceType.NOTIFICATION_LOG],
          status: null,
          hashMD5: hashService.computeMD5(canonical),
          hashSHA256: "",
          isUserDeleted: false,
        });
      }
    }

    // Add unmatched DB records
    for (let di = 0; di < dbRecords.length; di++) {
      if (!usedDbIndexes.has(di)) {
        const db = dbRecords[di]!;
        const canonical = buildCanonicalString(db.sender, db.content, db.timestamp);
        result.push({
          id: db.id,
          sender: db.sender,
          content: db.content,
          timestamp: db.timestamp,
          sources: [DataSourceType.DECRYPTED_DATABASE],
          status: db.status,
          hashMD5: hashService.computeMD5(canonical),
          hashSHA256: "",
          isUserDeleted: false,
        });
      }
    }

    result.sort((a, b) => a.timestamp - b.timestamp);
    return result;
  }
}

export const deduplicationService = new DeduplicationServiceImpl();
