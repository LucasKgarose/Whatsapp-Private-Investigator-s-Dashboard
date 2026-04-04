import { useState } from "react";
import { CaseContextProvider, useCaseContext } from "@/contexts/CaseContext";
import { NavigationPane } from "@/components/NavigationPane";
import { ThreadPane } from "@/components/ThreadPane";
import { MetadataPane } from "@/components/MetadataPane";
import { DataGridView } from "@/components/DataGridView";
import { HeatmapView } from "@/components/HeatmapView";
import { AuditTrailView } from "@/components/AuditTrailView";
import { useHeatmap } from "@/hooks/useHeatmap";
import { useAuditTrail } from "@/hooks/useAuditTrail";

type ToggleableView = "heatmap" | "datagrid" | "audittrail";

export function CasePage() {
  return (
    <CaseContextProvider>
      <CasePageInner />
    </CaseContextProvider>
  );
}

function CasePageInner() {
  const [activeViews, setActiveViews] = useState<Set<ToggleableView>>(new Set());
  const { timelineRecords, selectedRecord, actions } = useCaseContext();
  const { heatmapData, onCellClick } = useHeatmap(timelineRecords, actions.filterByTimeSlot);
  const { entries: filteredAuditEntries, filter: filterAudit } = useAuditTrail();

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
          <ThreadPane records={timelineRecords} selectedRecord={selectedRecord} onSelectRecord={actions.selectRecord} />
          <MetadataPane selectedRecord={selectedRecord} />
        </div>

        {/* Toggleable views */}
        {activeViews.has("heatmap") && <HeatmapView heatmapData={heatmapData} onCellClick={onCellClick} />}
        {activeViews.has("datagrid") && <DataGridView records={timelineRecords} />}
        {activeViews.has("audittrail") && <AuditTrailView entries={filteredAuditEntries} onFilter={filterAudit} />}
      </div>
  );
}
