import { useMemo, useCallback } from "react";
import type { ColDef } from "ag-grid-community";
import type { EvidenceRecord } from "@/types";

export function useDataGrid(records: EvidenceRecord[]) {
  const columnDefs = useMemo<ColDef<EvidenceRecord>[]>(
    () => [
      { field: "id", headerName: "ID", sortable: true, filter: true },
      { field: "sender", headerName: "Sender", sortable: true, filter: true },
      { field: "content", headerName: "Content", sortable: true, filter: true },
      {
        field: "timestamp",
        headerName: "Timestamp",
        sortable: true,
        filter: true,
      },
      {
        field: "sources",
        headerName: "Sources",
        sortable: true,
        filter: true,
        valueFormatter: (params) =>
          params.value ? params.value.join(", ") : "",
      },
      { field: "status", headerName: "Status", sortable: true, filter: true },
      {
        field: "hashMD5",
        headerName: "MD5 Hash",
        sortable: true,
        filter: true,
      },
      {
        field: "hashSHA256",
        headerName: "SHA-256 Hash",
        sortable: true,
        filter: true,
      },
      {
        field: "isUserDeleted",
        headerName: "User Deleted",
        sortable: true,
        filter: true,
      },
    ],
    []
  );

  const onSortChanged = useCallback(() => {
    // AG Grid handles sorting internally; no-op callback
  }, []);

  const onFilterChanged = useCallback(() => {
    // AG Grid handles filtering internally; no-op callback
  }, []);

  return {
    columnDefs,
    rowData: records,
    onSortChanged,
    onFilterChanged,
  };
}
