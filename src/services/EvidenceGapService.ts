import type { EvidenceRecord, EvidenceGap } from "@/types";
import type { EvidenceGapService } from "./interfaces";

export class EvidenceGapServiceImpl implements EvidenceGapService {
  detectGaps(
    notifications: EvidenceRecord[],
    dbRecords: EvidenceRecord[]
  ): EvidenceGap[] {
    const gaps: EvidenceGap[] = [];
    const usedDbIndexes = new Set<number>();

    for (const notif of notifications) {
      const dbIdx = dbRecords.findIndex(
        (db, i) =>
          !usedDbIndexes.has(i) &&
          db.sender === notif.sender &&
          db.content === notif.content &&
          Math.abs(db.timestamp - notif.timestamp) <= 2000
      );

      if (dbIdx !== -1) {
        usedDbIndexes.add(dbIdx);
      } else {
        gaps.push({
          notificationRecordId: notif.id,
          sender: notif.sender,
          content: notif.content,
          notificationTimestamp: notif.timestamp,
        });
      }
    }

    return gaps;
  }
}

export const evidenceGapService = new EvidenceGapServiceImpl();
