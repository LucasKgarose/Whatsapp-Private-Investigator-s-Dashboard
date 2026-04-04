import { useState, useCallback } from "react";
import type { CaseInfo, CreateCaseInput } from "@/types";

export function useCaseData() {
  const [caseInfo, setCaseInfo] = useState<CaseInfo | null>(null);

  const createCase = useCallback((input: CreateCaseInput) => {
    const newCase: CaseInfo = {
      caseNumber: crypto.randomUUID(),
      createdAt: Date.now(),
      investigatorId: input.investigatorId,
      deviceIMEI: input.deviceIMEI,
      osVersion: input.osVersion,
      notes: [],
      dataSources: [],
    };
    setCaseInfo(newCase);
  }, []);

  const addNote = useCallback((note: string) => {
    setCaseInfo((prev) => {
      if (!prev) return prev;
      return { ...prev, notes: [...prev.notes, note] };
    });
  }, []);

  const restoreCase = useCallback((restored: CaseInfo) => {
    setCaseInfo(restored);
  }, []);

  return { caseInfo, createCase, addNote, restoreCase };
}
