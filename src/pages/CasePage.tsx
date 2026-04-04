import { useState } from "react";
import { CaseContextProvider } from "@/contexts/CaseContext";
import { NavigationPane } from "@/components/NavigationPane";

// Placeholder components — implemented in later tasks
function ThreadPane() {
  return (
    <section aria-label="Thread Pane" style={{ flex: 2, borderLeft: "1px solid #ddd", borderRight: "1px solid #ddd", padding: "1rem", overflowY: "auto" }}>
      <h2>Thread Pane</h2>
      <p>Chronological message feed will appear here.</p>
    </section>
  );
}

function MetadataPane() {
  return (
    <section aria-label="Metadata Pane" style={{ flex: 1, padding: "1rem", overflowY: "auto" }}>
      <h2>Metadata Pane</h2>
      <p>Select a message to view forensic metadata.</p>
    </section>
  );
}

function HeatmapView() {
  return (
    <section aria-label="Heatmap View" style={{ padding: "1rem" }}>
      <h2>Activity Heatmap</h2>
      <p>Heatmap visualization will appear here.</p>
    </section>
  );
}

function DataGridView() {
  return (
    <section aria-label="Data Grid View" style={{ padding: "1rem" }}>
      <h2>Data Grid</h2>
      <p>AG Grid high-volume data view will appear here.</p>
    </section>
  );
}

function AuditTrailView() {
  return (
    <section aria-label="Audit Trail View" style={{ padding: "1rem" }}>
      <h2>Audit Trail</h2>
      <p>Chain of custody log will appear here.</p>
    </section>
  );
}

type ToggleableView = "heatmap" | "datagrid" | "audittrail";

export function CasePage() {
  const [activeViews, setActiveViews] = useState<Set<ToggleableView>>(new Set());

  const toggleView = (view: ToggleableView) => {
    setActiveViews((prev) => {
      const next = new Set(prev);
      if (next.has(view)) {
        next.delete(view);
      } else {
        next.add(view);
      }
      return next;
    });
  };

  return (
    <CaseContextProvider>
      <div style={{ display: "flex", flexDirection: "column", height: "100vh" }}>
        {/* View toggle toolbar */}
        <nav aria-label="View toggles" style={{ display: "flex", gap: "0.5rem", padding: "0.5rem 1rem", borderBottom: "1px solid #ddd" }}>
          <button
            type="button"
            aria-pressed={activeViews.has("heatmap")}
            onClick={() => toggleView("heatmap")}
          >
            Heatmap
          </button>
          <button
            type="button"
            aria-pressed={activeViews.has("datagrid")}
            onClick={() => toggleView("datagrid")}
          >
            Data Grid
          </button>
          <button
            type="button"
            aria-pressed={activeViews.has("audittrail")}
            onClick={() => toggleView("audittrail")}
          >
            Audit Trail
          </button>
        </nav>

        {/* Three-pane layout */}
        <div style={{ display: "flex", flex: 1, overflow: "hidden" }}>
          <NavigationPane />
          <ThreadPane />
          <MetadataPane />
        </div>

        {/* Toggleable views */}
        {activeViews.has("heatmap") && <HeatmapView />}
        {activeViews.has("datagrid") && <DataGridView />}
        {activeViews.has("audittrail") && <AuditTrailView />}
      </div>
    </CaseContextProvider>
  );
}
