import { useState, useMemo, useCallback } from "react";
import type { AuditEntry, AuditFilter } from "@/types";
import { auditTrailService } from "@/services/AuditTrailService";

export function useAuditTrail() {
  const [activeFilter, setActiveFilter] = useState<AuditFilter | null>(null);

  const entries = useMemo<ReadonlyArray<AuditEntry>>(() => {
    if (activeFilter) {
      return auditTrailService.getFilteredEntries(activeFilter);
    }
    return auditTrailService.getEntries();
  }, [activeFilter]);

  const filter = useCallback((f: AuditFilter) => {
    setActiveFilter(f);
  }, []);

  return { entries, filter };
}
