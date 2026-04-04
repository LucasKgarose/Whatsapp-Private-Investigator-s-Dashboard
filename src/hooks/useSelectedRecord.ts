import { useState, useMemo, useCallback } from "react";
import type { EvidenceRecord } from "@/types";

export function useSelectedRecord(records: EvidenceRecord[]) {
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const selectRecord = useCallback((id: string) => {
    setSelectedId(id);
  }, []);

  const selectedRecord = useMemo(
    () => records.find((r) => r.id === selectedId) ?? null,
    [records, selectedId]
  );

  return { selectedRecord, selectRecord };
}
