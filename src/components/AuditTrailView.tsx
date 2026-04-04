import { useState } from "react";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import type { AuditEntry, AuditFilter, AuditActionType } from "@/types";

const ACTION_TYPES: AuditActionType[] = [
  "DATA_LOAD",
  "FILTER_CHANGE",
  "EXPORT",
  "CASE_CREATE",
  "NOTE_ADDED",
  "RECORD_SELECT",
];

interface AuditTrailViewProps {
  entries: ReadonlyArray<AuditEntry>;
  onFilter: (filter: AuditFilter) => void;
}

function AuditTrailViewInner({ entries, onFilter }: AuditTrailViewProps) {
  const [actionType, setActionType] = useState<AuditActionType | "">("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");

  const handleApplyFilter = () => {
    const filter: AuditFilter = {};
    if (actionType) filter.actionType = actionType;
    if (startDate) filter.startDate = new Date(startDate).getTime();
    if (endDate) filter.endDate = new Date(endDate).getTime();
    onFilter(filter);
  };

  return (
    <section data-testid="audit-trail-view" aria-label="Audit Trail View" style={{ padding: "1rem" }}>
      <h2>Audit Trail</h2>

      <div data-testid="audit-filters" style={{ display: "flex", gap: "0.5rem", marginBottom: "1rem", flexWrap: "wrap" }}>
        <select
          data-testid="audit-action-type-filter"
          value={actionType}
          onChange={(e) => setActionType(e.target.value as AuditActionType | "")}
          aria-label="Filter by action type"
        >
          <option value="">All Actions</option>
          {ACTION_TYPES.map((type) => (
            <option key={type} value={type}>{type}</option>
          ))}
        </select>

        <input
          type="datetime-local"
          data-testid="audit-start-date"
          value={startDate}
          onChange={(e) => setStartDate(e.target.value)}
          aria-label="Start date"
        />

        <input
          type="datetime-local"
          data-testid="audit-end-date"
          value={endDate}
          onChange={(e) => setEndDate(e.target.value)}
          aria-label="End date"
        />

        <button type="button" onClick={handleApplyFilter} data-testid="audit-apply-filter">
          Apply Filter
        </button>
      </div>

      <table data-testid="audit-entries-table" style={{ width: "100%", borderCollapse: "collapse" }}>
        <thead>
          <tr>
            <th style={{ textAlign: "left", padding: "0.5rem", borderBottom: "1px solid #ddd" }}>Timestamp</th>
            <th style={{ textAlign: "left", padding: "0.5rem", borderBottom: "1px solid #ddd" }}>User</th>
            <th style={{ textAlign: "left", padding: "0.5rem", borderBottom: "1px solid #ddd" }}>Action</th>
            <th style={{ textAlign: "left", padding: "0.5rem", borderBottom: "1px solid #ddd" }}>Description</th>
          </tr>
        </thead>
        <tbody>
          {entries.map((entry) => (
            <tr key={entry.id} data-testid={`audit-entry-${entry.id}`}>
              <td style={{ padding: "0.5rem", borderBottom: "1px solid #eee" }}>
                {new Date(entry.timestamp).toISOString()}
              </td>
              <td style={{ padding: "0.5rem", borderBottom: "1px solid #eee" }}>{entry.userId}</td>
              <td style={{ padding: "0.5rem", borderBottom: "1px solid #eee" }}>{entry.actionType}</td>
              <td style={{ padding: "0.5rem", borderBottom: "1px solid #eee" }}>{entry.description}</td>
            </tr>
          ))}
        </tbody>
      </table>

      {entries.length === 0 && (
        <p data-testid="audit-empty-message">No audit entries found.</p>
      )}
    </section>
  );
}

export function AuditTrailView({ entries, onFilter }: AuditTrailViewProps) {
  return (
    <ErrorBoundary
      fallbackRender={(error, retry) => (
        <section data-testid="audit-trail-error" role="alert" style={{ padding: "1rem" }}>
          <h2>Audit Trail</h2>
          <p>Failed to render audit trail: {error.message}</p>
          <button type="button" onClick={retry} data-testid="audit-trail-retry">
            Retry
          </button>
        </section>
      )}
    >
      <AuditTrailViewInner entries={entries} onFilter={onFilter} />
    </ErrorBoundary>
  );
}
