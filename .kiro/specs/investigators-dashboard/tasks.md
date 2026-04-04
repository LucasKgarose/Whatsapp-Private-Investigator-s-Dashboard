# Implementation Plan: Investigators Dashboard (Phase 1)

## Overview

Incremental build of the React.js forensic investigation dashboard frontend. Each task builds on the previous, starting with project scaffolding and core types, then services, hooks, context, and UI components — wiring everything together at the end. All code is TypeScript. Mock JSON data files are used in place of a backend. Testing uses Vitest + fast-check.

## Tasks

- [x] 1. Project scaffolding and core type definitions
  - [x] 1.1 Initialize React + TypeScript project with Vite, install dependencies (react, react-dom, @tanstack/react-query, ag-grid-react, ag-grid-community, chart.js, chartjs-chart-matrix, js-md5, vitest, fast-check, @testing-library/react, @testing-library/jest-dom, jsdom)
    - Configure `vitest.config.ts` with jsdom environment
    - Configure `tsconfig.json` with strict mode
    - _Requirements: 10.1, 10.2, 10.7_

  - [x] 1.2 Define all core domain types and enums
    - Create `src/types/index.ts` with `DataSourceType`, `MessageStatus`, `NotificationLogEntry`, `DecryptedDbEntry`, `EvidenceRecord`, `EvidenceGap`, `CaseInfo`, `CreateCaseInput`, `DataSourceSummary`, `HeatmapCell`, `AuditActionType`, `AuditEntry`, `AuditFilter` as specified in the design
    - _Requirements: 3.1, 3.2, 4.1, 8.1_

  - [x] 1.3 Define service interfaces
    - Create `src/services/interfaces.ts` with `DataLoaderService`, `HashService`, `DeduplicationService`, `EvidenceGapService`, `AuditTrailService`, `HeatmapService` interfaces as specified in the design
    - _Requirements: 10.1_

- [x] 2. Create mock JSON data files
  - [x] 2.1 Create `src/mocks/mockNotificationLog.json` with 50+ entries spanning 4+ days-of-week and 8+ hours-of-day, realistic senders and message content
    - _Requirements: 11.1, 11.6_

  - [x] 2.2 Create `src/mocks/mockDecryptedDatabase.json` with 50+ entries including varied statuses (READ, DELIVERED, DELETED), at least 3 DELETED records
    - Ensure at least 5 entries match notification log entries (same sender, content, timestamp within 2s) for deduplication testing
    - Ensure at least 5 notification log entries have no match in this file for evidence gap testing
    - _Requirements: 11.2, 11.3, 11.4, 11.5_

  - [x] 2.3 Create `src/mocks/mockMalformedFile.json` with invalid JSON that fails schema validation
    - _Requirements: 11.7_

- [x] 3. Implement service layer
  - [x] 3.1 Implement `HashService` in `src/services/HashService.ts`
    - Use `js-md5` for MD5 and Web Crypto API for SHA-256
    - Compute hashes from a canonical string representation of record content (sender + content + timestamp)
    - _Requirements: 3.3_

  - [x] 3.2 Write property test for HashService
    - **Property 7: Hash computation determinism**
    - **Validates: Requirements 3.3**

  - [x] 3.3 Implement `DataLoaderService` in `src/services/DataLoaderService.ts`
    - Parse Notification Log JSON via FileReader API, validate schema, return `NotificationLogEntry[]`
    - Parse Decrypted Database JSON via FileReader API, validate schema, return `DecryptedDbEntry[]`
    - Return structured `LoadError` on malformed/invalid input
    - _Requirements: 3.1, 3.2, 3.4_

  - [x] 3.4 Write property tests for DataLoaderService
    - **Property 5: Notification Log parsing preserves all entries**
    - **Property 6: Decrypted Database parsing preserves entries and status metadata**
    - **Property 8: Malformed JSON produces error**
    - **Validates: Requirements 3.1, 3.2, 3.4**

  - [x] 3.5 Implement `DeduplicationService` in `src/services/DeduplicationService.ts`
    - Match records by sender (exact), content (exact), timestamp within 2000ms
    - Merge matched records into single `EvidenceRecord` with both sources, status from DB record, timestamp from DB record
    - Compute hashes on merged records using `HashService`
    - Sort final timeline by timestamp ascending
    - _Requirements: 5.1, 5.2, 5.3_

  - [x] 3.6 Write property tests for DeduplicationService
    - **Property 13: Timeline sorting invariant**
    - **Property 14: Deduplication correctness**
    - **Validates: Requirements 5.1, 5.2, 5.3**

  - [x] 3.7 Implement `EvidenceGapService` in `src/services/EvidenceGapService.ts`
    - Cross-reference notification records against DB records using deduplication matching criteria
    - Flag unmatched notification records with `isUserDeleted: true`
    - Return `EvidenceGap[]` and gap count
    - _Requirements: 4.1, 4.4_

  - [x] 3.8 Write property test for EvidenceGapService
    - **Property 10: Evidence gap detection correctness**
    - **Validates: Requirements 4.1, 4.4**

  - [x] 3.9 Implement `AuditTrailService` in `src/services/AuditTrailService.ts`
    - Append-only in-memory log with `Object.freeze()` on each entry
    - Expose entries as `ReadonlyArray<AuditEntry>`
    - Support filtering by action type and date range
    - _Requirements: 9.1, 9.2, 9.3_

  - [x] 3.10 Write property tests for AuditTrailService
    - **Property 22: Audit trail append-only integrity**
    - **Property 23: Audit trail filtering**
    - **Validates: Requirements 9.1, 9.2, 9.3**

  - [x] 3.11 Implement `HeatmapService` in `src/services/HeatmapService.ts`
    - Compute 7×24 matrix from `EvidenceRecord[]` timestamps
    - Each cell count equals number of records falling on that day-of-week and hour-of-day
    - _Requirements: 7.1_

  - [x] 3.12 Write property test for HeatmapService
    - **Property 16: Heatmap aggregation correctness**
    - **Validates: Requirements 7.1**

- [x] 4. Checkpoint - Ensure all service tests pass
  - Ensure all tests pass, ask the user if questions arise.

- [x] 5. Implement Context and Domain Hooks
  - [x] 5.1 Create `CaseContext` in `src/contexts/CaseContext.tsx`
    - Define `CaseContextValue` interface with all fields and actions as specified in the design
    - Create `CaseContextProvider` component that instantiates all domain hooks and provides values to descendants
    - _Requirements: 10.3, 10.4_

  - [x] 5.2 Implement `useCaseData` hook in `src/hooks/useCaseData.ts`
    - Manage case creation with `crypto.randomUUID()` for case numbers
    - Support adding notes without modifying evidence records
    - Consume `CaseContext`
    - _Requirements: 8.1, 8.2, 8.4_

  - [x] 5.3 Write property tests for case management
    - **Property 18: Case creation uniqueness**
    - **Property 21: Adding notes preserves evidence records**
    - **Validates: Requirements 8.1, 8.4**

  - [x] 5.4 Implement `useDataSources` hook in `src/hooks/useDataSources.ts`
    - Use React Query mutations for file loading via `DataLoaderService`
    - Log data load actions to `AuditTrailService`
    - Track loaded data sources as `DataSourceSummary[]`
    - _Requirements: 3.1, 3.2, 3.5, 10.2, 10.6_

  - [x] 5.5 Write property test for data load audit logging
    - **Property 9: Data load creates audit entry**
    - **Validates: Requirements 3.5**

  - [x] 5.6 Implement `useTimeline` hook in `src/hooks/useTimeline.ts`
    - Merge and deduplicate records using `DeduplicationService`
    - Apply source filter and time slot filter
    - Return sorted `EvidenceRecord[]`
    - _Requirements: 1.3, 1.4, 5.1, 5.2, 5.3_

  - [x] 5.7 Write property test for source filtering
    - **Property 2: Source filtering correctness**
    - **Validates: Requirements 1.3, 1.4**

  - [x] 5.8 Implement `useSelectedRecord` hook in `src/hooks/useSelectedRecord.ts`
    - Track selected `EvidenceRecord` by ID
    - _Requirements: 1.5_

  - [x] 5.9 Implement `useEvidenceGaps` hook in `src/hooks/useEvidenceGaps.ts`
    - Run `EvidenceGapService` when both data sources are loaded
    - Expose `gaps` and `gapCount`
    - _Requirements: 4.1, 4.4_

  - [x] 5.10 Implement `useHeatmap` hook in `src/hooks/useHeatmap.ts`
    - Compute heatmap data from timeline records using `HeatmapService`
    - Expose `onCellClick` that triggers timeline filtering by time slot
    - _Requirements: 7.1, 7.3_

  - [x] 5.11 Write property test for heatmap click filtering
    - **Property 17: Heatmap click filters timeline**
    - **Validates: Requirements 7.3**

  - [x] 5.12 Implement `useAuditTrail` hook in `src/hooks/useAuditTrail.ts`
    - Read and filter the append-only audit log via `AuditTrailService`
    - _Requirements: 9.1, 9.3_

  - [x] 5.13 Implement `useDataGrid` hook in `src/hooks/useDataGrid.ts`
    - Configure AG Grid column definitions for `EvidenceRecord` fields
    - Wire sort and filter event handlers
    - _Requirements: 6.2_

- [x] 6. Checkpoint - Ensure all hook and service tests pass
  - Ensure all tests pass, ask the user if questions arise.

- [x] 7. Implement UI components
  - [x] 7.1 Create `App` component in `src/App.tsx`
    - Wrap application in `QueryClientProvider`
    - Render `CasePage` as main route
    - _Requirements: 10.2_

  - [x] 7.2 Create `CasePage` component in `src/pages/CasePage.tsx`
    - Instantiate `CaseContextProvider` wrapping the three-pane layout
    - Render `NavigationPane`, `ThreadPane`, `MetadataPane` in a CSS grid/flex three-column layout
    - Include `HeatmapView`, `DataGridView`, `AuditTrailView` as toggleable views
    - _Requirements: 1.1, 10.3, 10.4_

  - [x] 7.3 Create `NavigationPane` component in `src/components/NavigationPane.tsx`
    - Display device IMEI, OS version, case number, data source list
    - Display evidence gap count
    - Include `FileLoaderButton` for loading JSON files
    - Include `CaseCreationDialog` trigger
    - Consume data via `useCaseData`, `useDataSources`, `useEvidenceGaps` hooks
    - _Requirements: 1.2, 4.4, 10.5_

  - [x] 7.4 Write property test for NavigationPane field display
    - **Property 1: Navigation Pane displays all required case fields**
    - **Validates: Requirements 1.2**

  - [x] 7.5 Create `ThreadPane` component in `src/components/ThreadPane.tsx`
    - Render chronological feed of `EvidenceRecordRow` components
    - Apply Amber background for `NOTIFICATION_LOG` source, Green for `DECRYPTED_DATABASE`
    - Show "User Deleted" indicator on gap-flagged records
    - Include `SourceLegend` component
    - Consume data via `useTimeline`, `useSelectedRecord` hooks
    - _Requirements: 1.3, 1.4, 2.1, 2.2, 2.3, 4.2_

  - [x] 7.6 Write property tests for ThreadPane display
    - **Property 4: Source-based color mapping**
    - **Property 11: Evidence gap UI marking**
    - **Validates: Requirements 2.1, 2.2, 4.2**

  - [x] 7.7 Create `MetadataPane` component in `src/components/MetadataPane.tsx`
    - Display sender ID, Unix epoch timestamp, UTC-formatted timestamp, message status, MD5 hash, SHA-256 hash
    - For user-deleted records: show notification source timestamp, absence confirmation, hash value
    - Consume data via `useSelectedRecord` hook
    - _Requirements: 1.5, 4.3_

  - [x] 7.8 Write property tests for MetadataPane display
    - **Property 3: Metadata Pane displays all required record fields**
    - **Property 12: User-deleted record metadata display**
    - **Validates: Requirements 1.5, 4.3**

  - [x] 7.9 Create `EvidenceRecordRow` component in `src/components/EvidenceRecordRow.tsx`
    - Render single evidence record with source-based background color
    - Show "User Deleted" badge when `isUserDeleted` is true
    - Handle click to select record
    - _Requirements: 2.1, 2.2, 4.2_

  - [x] 7.10 Create `SourceLegend` component in `src/components/SourceLegend.tsx`
    - Static component mapping Amber to Notification Log, Green to Decrypted Database
    - _Requirements: 2.3_

  - [x] 7.11 Create `DataGridView` component in `src/components/DataGridView.tsx`
    - Wrap AG Grid with `useDataGrid` hook
    - Wrap in React Error Boundary with fallback UI
    - _Requirements: 6.1, 6.2, 6.3_

  - [x] 7.12 Write property test for data grid sorting and filtering
    - **Property 15: Data grid sorting and filtering**
    - **Validates: Requirements 6.2**

  - [x] 7.13 Create `HeatmapView` component in `src/components/HeatmapView.tsx`
    - Render Chart.js matrix heatmap using `chartjs-chart-matrix` plugin
    - Show tooltip with exact message count on hover
    - Handle cell click to filter timeline
    - Wrap in React Error Boundary with fallback UI
    - _Requirements: 7.1, 7.2, 7.3_

  - [x] 7.14 Create `AuditTrailView` component in `src/components/AuditTrailView.tsx`
    - Display chronological audit log with filtering by action type and date range
    - Consume data via `useAuditTrail` hook
    - Wrap in React Error Boundary with fallback UI
    - _Requirements: 9.1, 9.3_

  - [x] 7.15 Create `CaseCreationDialog` component in `src/components/CaseCreationDialog.tsx`
    - Form for investigator ID, device IMEI, OS version
    - On submit, call `createCase` from `useCaseData`
    - _Requirements: 8.1_

  - [x] 7.16 Create `FileLoaderButton` component in `src/components/FileLoaderButton.tsx`
    - File input accepting `.json` files
    - Trigger `loadNotificationLog` or `loadDecryptedDatabase` from `useDataSources`
    - _Requirements: 3.1, 3.2_

  - [x] 7.17 Create `ErrorBoundary` component in `src/components/ErrorBoundary.tsx`
    - Generic React Error Boundary with customizable fallback UI and retry action
    - Log errors to audit trail when possible
    - _Requirements: 10.1_

- [x] 8. Wire everything together and case persistence
  - [x] 8.1 Wire `CaseContextProvider` to orchestrate all domain hooks and pass values through context
    - Ensure all hooks are instantiated at the provider level and exposed via context value
    - Ensure components only access data through domain hooks, never importing context directly
    - _Requirements: 10.3, 10.4, 10.5, 10.6, 10.8_

  - [x] 8.2 Implement case state save/restore using localStorage
    - Save case metadata, data sources, evidence records, and notes
    - Restore full three-pane layout state when opening an existing case
    - _Requirements: 8.2, 8.3_

  - [x] 8.3 Write property tests for case persistence
    - **Property 19: Case-data association invariant**
    - **Property 20: Case state round-trip**
    - **Validates: Requirements 8.2, 8.3**

- [x] 9. Final checkpoint - Ensure all tests pass
  - Ensure all tests pass, ask the user if questions arise.

## Notes

- Tasks marked with `*` are optional and can be skipped for faster MVP
- Each task references specific requirements for traceability
- Checkpoints ensure incremental validation
- Property tests validate universal correctness properties from the design document
- Unit tests validate specific examples and edge cases
- The design uses TypeScript throughout — all implementations use TypeScript
- AG Grid handles virtualized rendering for 100k+ rows (Requirement 6.1)
- Phase 1 uses mock JSON files only — no backend dependencies
