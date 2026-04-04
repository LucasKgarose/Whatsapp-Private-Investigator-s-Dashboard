import { useState } from "react";
import type { CreateCaseInput } from "@/types";

interface CaseCreationDialogProps {
  onCreateCase: (input: CreateCaseInput) => void;
  onClose: () => void;
}

export function CaseCreationDialog({ onCreateCase, onClose }: CaseCreationDialogProps) {
  const [investigatorId, setInvestigatorId] = useState("");
  const [deviceIMEI, setDeviceIMEI] = useState("");
  const [osVersion, setOsVersion] = useState("");

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!investigatorId.trim() || !deviceIMEI.trim() || !osVersion.trim()) return;
    onCreateCase({ investigatorId: investigatorId.trim(), deviceIMEI: deviceIMEI.trim(), osVersion: osVersion.trim() });
    onClose();
  };

  return (
    <div data-testid="case-creation-dialog" role="dialog" aria-label="Create New Case" style={{ padding: "1rem", border: "1px solid #ddd", borderRadius: "4px", backgroundColor: "#fff" }}>
      <h3>Create New Case</h3>
      <form onSubmit={handleSubmit} data-testid="case-creation-form">
        <div style={{ marginBottom: "0.5rem" }}>
          <label htmlFor="investigatorId">Investigator ID</label>
          <input
            id="investigatorId"
            data-testid="input-investigator-id"
            type="text"
            value={investigatorId}
            onChange={(e) => setInvestigatorId(e.target.value)}
            required
          />
        </div>
        <div style={{ marginBottom: "0.5rem" }}>
          <label htmlFor="deviceIMEI">Device IMEI</label>
          <input
            id="deviceIMEI"
            data-testid="input-device-imei"
            type="text"
            value={deviceIMEI}
            onChange={(e) => setDeviceIMEI(e.target.value)}
            required
          />
        </div>
        <div style={{ marginBottom: "0.5rem" }}>
          <label htmlFor="osVersion">OS Version</label>
          <input
            id="osVersion"
            data-testid="input-os-version"
            type="text"
            value={osVersion}
            onChange={(e) => setOsVersion(e.target.value)}
            required
          />
        </div>
        <div style={{ display: "flex", gap: "0.5rem" }}>
          <button type="submit" data-testid="case-create-submit">Create Case</button>
          <button type="button" onClick={onClose} data-testid="case-create-cancel">Cancel</button>
        </div>
      </form>
    </div>
  );
}
