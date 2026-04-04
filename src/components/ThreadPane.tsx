import { EvidenceRecordRow } from "@/components/EvidenceRecordRow";
import { SourceLegend } from "@/components/SourceLegend";
import type { EvidenceRecord } from "@/types";

interface ThreadPaneProps {
  records: EvidenceRecord[];
  selectedRecord: EvidenceRecord | null;
  onSelectRecord: (id: string) => void;
}

export function ThreadPane({ records, selectedRecord, onSelectRecord }: ThreadPaneProps) {
  return (
    <section
      aria-label="Thread Pane"
      data-testid="thread-pane"
      style={{ flex: 2, borderLeft: "1px solid #ddd", borderRight: "1px solid #ddd", padding: "1rem", overflowY: "auto", display: "flex", flexDirection: "column" }}
    >
      <h2>Thread Pane</h2>
      <SourceLegend />
      <div data-testid="thread-feed" style={{ flex: 1, overflowY: "auto", marginTop: "0.5rem" }}>
        {records.length === 0 ? (
          <p>No evidence records to display.</p>
        ) : (
          records.map((record) => (
            <EvidenceRecordRow
              key={record.id}
              record={record}
              onClick={onSelectRecord}
              isSelected={selectedRecord?.id === record.id}
            />
          ))
        )}
      </div>
    </section>
  );
}
