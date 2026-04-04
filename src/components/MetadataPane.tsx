import type { EvidenceRecord } from "@/types";

interface MetadataPaneProps {
  selectedRecord: EvidenceRecord | null;
}

export function MetadataPane({ selectedRecord }: MetadataPaneProps) {
  if (!selectedRecord) {
    return (
      <section aria-label="Metadata Pane" data-testid="metadata-pane" style={{ flex: 1, padding: "1rem", overflowY: "auto" }}>
        <h2>Metadata Pane</h2>
        <p>Select a message to view forensic metadata.</p>
      </section>
    );
  }

  const utcFormatted = new Date(selectedRecord.timestamp).toUTCString();

  return (
    <section aria-label="Metadata Pane" data-testid="metadata-pane" style={{ flex: 1, padding: "1rem", overflowY: "auto" }}>
      <h2>Metadata Pane</h2>
      <dl>
        <dt>Sender ID</dt>
        <dd data-testid="meta-sender">{selectedRecord.sender}</dd>

        <dt>Timestamp (Unix Epoch)</dt>
        <dd data-testid="meta-timestamp-epoch">{selectedRecord.timestamp}</dd>

        <dt>Timestamp (UTC)</dt>
        <dd data-testid="meta-timestamp-utc">{utcFormatted}</dd>

        <dt>Message Status</dt>
        <dd data-testid="meta-status">{selectedRecord.status ?? "N/A"}</dd>

        <dt>MD5 Hash</dt>
        <dd data-testid="meta-hash-md5">{selectedRecord.hashMD5}</dd>

        <dt>SHA-256 Hash</dt>
        <dd data-testid="meta-hash-sha256">{selectedRecord.hashSHA256}</dd>
      </dl>

      {selectedRecord.isUserDeleted && (
        <div data-testid="meta-user-deleted-section" style={{ marginTop: "1rem", padding: "0.5rem", border: "1px solid #D32F2F", borderRadius: 4, backgroundColor: "#FFEBEE" }}>
          <h3>User Deleted Record</h3>
          <dl>
            <dt>Notification Source Timestamp</dt>
            <dd data-testid="meta-notification-timestamp">{selectedRecord.timestamp}</dd>

            <dt>Absence Confirmation</dt>
            <dd data-testid="meta-absence-confirmation">Record absent from Decrypted Database</dd>

            <dt>Hash Value</dt>
            <dd data-testid="meta-deleted-hash">{selectedRecord.hashSHA256}</dd>
          </dl>
        </div>
      )}
    </section>
  );
}
