import type { EvidenceRecord } from "@/types";
import { DataSourceType } from "@/types";

interface EvidenceRecordRowProps {
  record: EvidenceRecord;
  onClick: (id: string) => void;
  isSelected?: boolean;
}

const SOURCE_COLORS: Record<string, string> = {
  [DataSourceType.NOTIFICATION_LOG]: "#FFC107",
  [DataSourceType.DECRYPTED_DATABASE]: "#4CAF50",
};

function getBackgroundColor(sources: DataSourceType[]): string {
  if (sources.includes(DataSourceType.NOTIFICATION_LOG)) {
    return SOURCE_COLORS[DataSourceType.NOTIFICATION_LOG];
  }
  if (sources.includes(DataSourceType.DECRYPTED_DATABASE)) {
    return SOURCE_COLORS[DataSourceType.DECRYPTED_DATABASE];
  }
  return "transparent";
}

export function EvidenceRecordRow({ record, onClick, isSelected }: EvidenceRecordRowProps) {
  const bgColor = getBackgroundColor(record.sources);

  return (
    <div
      data-testid="evidence-record-row"
      role="button"
      tabIndex={0}
      onClick={() => onClick(record.id)}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") onClick(record.id);
      }}
      style={{
        backgroundColor: bgColor,
        padding: "0.5rem",
        marginBottom: "0.25rem",
        cursor: "pointer",
        border: isSelected ? "2px solid #1976D2" : "1px solid #ccc",
        borderRadius: "4px",
      }}
    >
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <strong data-testid="record-sender">{record.sender}</strong>
        {record.isUserDeleted && (
          <span data-testid="user-deleted-badge" style={{ color: "#D32F2F", fontWeight: "bold", fontSize: "0.8rem" }}>
            User Deleted
          </span>
        )}
      </div>
      <p data-testid="record-content" style={{ margin: "0.25rem 0" }}>{record.content}</p>
      <small data-testid="record-timestamp">{new Date(record.timestamp).toISOString()}</small>
    </div>
  );
}
