import { createContext, useContext, type ReactNode } from "react";
import type {
  CaseInfo,
  CreateCaseInput,
  DataSourceSummary,
  DataSourceType,
  EvidenceRecord,
  EvidenceGap,
  AuditEntry,
} from "@/types";

export interface CaseContextValue {
  caseInfo: CaseInfo | null;
  dataSources: DataSourceSummary[];
  timelineRecords: EvidenceRecord[];
  selectedRecord: EvidenceRecord | null;
  evidenceGaps: EvidenceGap[];
  auditEntries: ReadonlyArray<AuditEntry>;
  actions: {
    createCase: (input: CreateCaseInput) => void;
    loadFile: (file: File, type: DataSourceType) => void;
    selectRecord: (id: string) => void;
    setSourceFilter: (source: DataSourceType | null) => void;
    filterByTimeSlot: (day: number, hour: number) => void;
    addNote: (note: string) => void;
  };
}

const CaseContext = createContext<CaseContextValue | undefined>(undefined);

const defaultActions: CaseContextValue["actions"] = {
  createCase: () => {},
  loadFile: () => {},
  selectRecord: () => {},
  setSourceFilter: () => {},
  filterByTimeSlot: () => {},
  addNote: () => {},
};

const defaultValue: CaseContextValue = {
  caseInfo: null,
  dataSources: [],
  timelineRecords: [],
  selectedRecord: null,
  evidenceGaps: [],
  auditEntries: [],
  actions: defaultActions,
};

export function CaseContextProvider({ children }: { children: ReactNode }) {
  // Stub provider — actual hook wiring happens in task 8.1
  return (
    <CaseContext.Provider value={defaultValue}>{children}</CaseContext.Provider>
  );
}

export function useCaseContext(): CaseContextValue {
  const context = useContext(CaseContext);
  if (context === undefined) {
    throw new Error("useCaseContext must be used within a CaseContextProvider");
  }
  return context;
}
