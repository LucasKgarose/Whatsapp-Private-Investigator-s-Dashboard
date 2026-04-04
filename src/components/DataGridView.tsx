import { AgGridReact } from "ag-grid-react";
import { useDataGrid } from "@/hooks/useDataGrid";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import type { EvidenceRecord } from "@/types";

interface DataGridViewProps {
  records: EvidenceRecord[];
}

function DataGridViewInner({ records }: DataGridViewProps) {
  const { columnDefs, rowData, onSortChanged, onFilterChanged } = useDataGrid(records);

  return (
    <section data-testid="data-grid-view" aria-label="Data Grid View" style={{ padding: "1rem" }}>
      <h2>Data Grid</h2>
      <div style={{ height: 500, width: "100%" }}>
        <AgGridReact
          columnDefs={columnDefs}
          rowData={rowData}
          onSortChanged={onSortChanged}
          onFilterChanged={onFilterChanged}
          defaultColDef={{ resizable: true }}
        />
      </div>
    </section>
  );
}

export function DataGridView({ records }: DataGridViewProps) {
  return (
    <ErrorBoundary
      fallbackRender={(error, retry) => (
        <section data-testid="data-grid-error" role="alert" style={{ padding: "1rem" }}>
          <h2>Data Grid</h2>
          <p>Failed to render data grid: {error.message}</p>
          <button type="button" onClick={retry} data-testid="data-grid-retry">
            Retry
          </button>
        </section>
      )}
    >
      <DataGridViewInner records={records} />
    </ErrorBoundary>
  );
}
