export function SourceLegend() {
  return (
    <div data-testid="source-legend" style={{ display: "flex", gap: "1rem", padding: "0.5rem", borderTop: "1px solid #ddd" }}>
      <div style={{ display: "flex", alignItems: "center", gap: "0.25rem" }}>
        <span style={{ width: 16, height: 16, backgroundColor: "#FFC107", display: "inline-block", borderRadius: 2 }} />
        <span>Notification Log</span>
      </div>
      <div style={{ display: "flex", alignItems: "center", gap: "0.25rem" }}>
        <span style={{ width: 16, height: 16, backgroundColor: "#4CAF50", display: "inline-block", borderRadius: 2 }} />
        <span>Decrypted Database</span>
      </div>
    </div>
  );
}
