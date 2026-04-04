import type {
  CaseInfo,
  DataSourceSummary,
  EvidenceRecord,
} from "@/types";

export interface PersistedCaseState {
  caseInfo: CaseInfo;
  dataSources: DataSourceSummary[];
  evidenceRecords: EvidenceRecord[];
}

const STORAGE_KEY_PREFIX = "investigators-dashboard-case-";

function storageKey(caseNumber: string): string {
  return `${STORAGE_KEY_PREFIX}${caseNumber}`;
}

export function saveCaseState(state: PersistedCaseState): void {
  try {
    const json = JSON.stringify(state);
    localStorage.setItem(storageKey(state.caseInfo.caseNumber), json);
  } catch {
    // Silently fail on quota exceeded or serialization errors
  }
}

export function loadCaseState(caseNumber: string): PersistedCaseState | null {
  try {
    const json = localStorage.getItem(storageKey(caseNumber));
    if (!json) return null;
    return JSON.parse(json) as PersistedCaseState;
  } catch {
    return null;
  }
}

export function deleteCaseState(caseNumber: string): void {
  localStorage.removeItem(storageKey(caseNumber));
}
