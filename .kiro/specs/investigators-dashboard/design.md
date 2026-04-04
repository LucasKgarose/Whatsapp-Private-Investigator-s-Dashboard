# Design Document: Investigators Dashboard (Phase 1)

## Overview

The Investigators Dashboard is a React.js single-page application providing a forensic investigation interface for PI company employees. Phase 1 delivers a fully functional frontend that loads evidence data from JSON mock files, merges and deduplicates records into a unified timeline, detects evidence gaps, and presents everything through a three-pane layout with high-volume data grid and activity heatmap visualizations.

The application follows SOLID principles throughout, uses React Context as a provide/inject pattern (pages are Context Providers, children consume via Domain Hooks), and relies exclusively on React Query (TanStack Query) for data fetching and caching. No external state management libraries are used.

### Key Design Decisions

| Decision | Rationale |
|---|---|
| React Query for all data fetching | Provides caching, deduplication, and stale-while-revalidate out of the box; eliminates need for Redux/Zustand |
| React Context as provide/inject | Mirrors Vue.js provide/inject; keeps domain data scoped to page-level providers |
| AG Grid for Data_Grid | Handles 100k+ rows with virtualized rendering; built-in sort, filter, search |
| Chart.js for Activity Heatmap | Lighter weight than D3 for a grid-based heatmap; `chartjs-chart-matrix` plugin provides matrix chart type |
| JSON file loading via FileReader API | Phase 1 has no backend; browser FileReader + React Query `queryFn` wrapping keeps the pattern consistent |
| MD5 + SHA-256 via Web Crypto API + js-md5 | Web Crypto provides native SHA-256; js-md5 covers MD5 (not in Web Crypto) |
| Append-only in-memory audit log | Chain of custody stored as a frozen-entry array; entries are immutable once appended |

## Architecture

### High-Level Component Architecture

```mermaid
graph TD
    App[App - QueryClientProvider]
    App --> CasePage[CasePage - CaseContextProvider]
    CasePage --> NavPane[NavigationPane]
    CasePage --> ThreadPane[ThreadPane]
    CasePage --> MetaPane[MetadataPane]
    CasePage --> HeatmapView[HeatmapView]
    CasePage --> DataGridView[DataGridView]
    CasePage --> AuditTrailView[AuditTrailView]

    NavPane --> useCase[useCaseData hook]
    NavPane --> useDataSources[useDataSources hook]
    ThreadPane --> useTimeline[useTimeline hook]
    ThreadPane --> useEvidenceGaps[useEvidenceGaps hook]
    MetaPane --> useSelectedRecord[useSelectedRecord hook]
    HeatmapView --> useHeatmap[useHeatmap hook]
    DataGridView --> useDataGrid[useDataGrid hook]
    AuditTrailView --> useAuditTrail[useAuditTrail hook]
```

### Data Flow Architecture

```mermaid
flowchart LR
    JSON[JSON Files] -->|FileReader API| Loader[DataLoaderService]
    Loader -->|queryFn| RQ[React Query Cache]
    RQ -->|useQuery| DH[Domain Hooks]
    DH -->|Context| CP[Context Providers]
    CP -->|consume via hooks| UI[UI Components]

    subgraph "Audit Trail"
        UI -->|actions| AT[AuditTrailService]
        AT -->|append-only log| MEM[In-Memory Store]
    end
```

### Provide/Inject Pattern

Each page-level component acts as a Context Provider. Child components never import Context directly — they access data exclusively through Domain Hooks.

```mermaid
flowchart TD
    CasePage["CasePage (Provider)"]
    CasePage -->|"provides CaseContext"| NavPane
    CasePage -->|"provides CaseContext"| ThreadPane
    CasePage -->|"provides CaseContext"| MetaPane

    NavPane -->|"useCaseData()"| CaseCtx[CaseContext]
    ThreadPane -->|"useTimeline()"| CaseCtx
    MetaPane -->|"useSelectedRecord()"| CaseCtx
```

## Components and Interfaces

### Service Layer

```typescript
// services/DataLoaderService.ts
interface DataLoaderService {
  loadNotificationLog(file: File): Promise<NotificationLogEntry[]>;
  loadDecryptedDatabase(file: File): Promise<DecryptedDbEntry[]>;
}

// services/HashService.ts
interface HashService {
  computeMD5(content: string): string;
  computeSHA256(content: string): Promise<string>;
}

// services/DeduplicationService.ts
interface DeduplicationService {
  mergeAndDeduplicate(
    notifications: EvidenceRecord[],
    dbRecords: EvidenceRecord[]
  ): EvidenceRecord[];
}

// services/EvidenceGapService.ts
interface EvidenceGapService {
  detectGaps(
    notifications: EvidenceRecord[],
    dbRecords: EvidenceRecord[]
  ): EvidenceGap[];
}

// services/AuditTrailService.ts
interface AuditTrailService {
  logAction(action: AuditAction): void;
  getEntries(): ReadonlyArray<AuditEntry>;
  getFilteredEntries(filter: AuditFilter): ReadonlyArray<AuditEntry>;
}

// services/HeatmapService.ts
interface HeatmapService {
  computeHeatmapData(records: EvidenceRecord[]): HeatmapCell[][];
}
```

### Domain Hooks

```typescript
// hooks/useCaseData.ts
// Consumes CaseContext; exposes case metadata, CRUD operations
function useCaseData(): {
  caseInfo: CaseInfo | null;
  createCase: (input: CreateCaseInput) => void;
  addNote: (note: string) => void;
};

// hooks/useDataSources.ts
// Manages JSON file loading via React Query mutations
function useDataSources(): {
  loadNotificationLog: (file: File) => void;
  loadDecryptedDatabase: (file: File) => void;
  dataSources: DataSourceSummary[];
  isLoading: boolean;
  error: Error | null;
};

// hooks/useTimeline.ts
// Merges, deduplicates, sorts records; applies source filter
function useTimeline(): {
  records: EvidenceRecord[];
  activeFilter: DataSourceType | null;
  setFilter: (source: DataSourceType | null) => void;
  filterByTimeSlot: (day: number, hour: number) => void;
};

// hooks/useSelectedRecord.ts
// Tracks which Evidence_Record is selected for metadata display
function useSelectedRecord(): {
  selectedRecord: EvidenceRecord | null;
  selectRecord: (id: string) => void;
};

// hooks/useEvidenceGaps.ts
// Runs gap detection, exposes gap count and flagged records
function useEvidenceGaps(): {
  gaps: EvidenceGap[];
  gapCount: number;
};

// hooks/useHeatmap.ts
// Computes heatmap matrix from timeline records
function useHeatmap(): {
  heatmapData: HeatmapCell[][];
  onCellClick: (day: number, hour: number) => void;
};

// hooks/useAuditTrail.ts
// Reads and filters the append-only audit log
function useAuditTrail(): {
  entries: ReadonlyArray<AuditEntry>;
  filter: (filter: AuditFilter) => void;
};

// hooks/useDataGrid.ts
// Configures AG Grid column defs, row data, and event handlers
function useDataGrid(): {
  columnDefs: ColDef[];
  rowData: EvidenceRecord[];
  onSortChanged: (event: SortChangedEvent) => void;
  onFilterChanged: (event: FilterChangedEvent) => void;
};
```

### Context Providers

```typescript
// contexts/CaseContext.tsx
interface CaseContextValue {
  caseInfo: CaseInfo | null;
  dataSources: DataSourceSummary[];
  timelineRecords: EvidenceRecord[];
  selectedRecord: EvidenceRecord | null;
  evidenceGaps: EvidenceGap[];
  auditEntries: ReadonlyArray<AuditEntry>;
  actions: {
    createCase: (input: CreateCaseInput) => void;
    loadFile: (file: File, type: DataSourceType) => void;
    selectRecord: (id: string) => void;
    setSourceFilter: (source: DataSourceType | null) => void;
    filterByTimeSlot: (day: number, hour: number) => void;
    addNote: (note: string) => void;
  };
}
```

### UI Components

| Component | Responsibility | Hooks Used |
|---|---|---|
| `App` | Wraps app in `QueryClientProvider` | — |
| `CasePage` | Page-level Context Provider; orchestrates layout | All domain hooks |
| `NavigationPane` | Device info, case metadata, source list, gap count | `useCaseData`, `useDataSources`, `useEvidenceGaps` |
| `ThreadPane` | Chronological message feed with color highlighting | `useTimeline`, `useSelectedRecord` |
| `MetadataPane` | Forensic detail for selected record | `useSelectedRecord` |
| `SourceLegend` | Color legend for source highlighting | — (static) |
| `EvidenceRecordRow` | Single row in thread; applies Amber/Green background | — (props only) |
| `DataGridView` | AG Grid wrapper for high-volume browsing | `useDataGrid` |
| `HeatmapView` | Chart.js matrix heatmap | `useHeatmap` |
| `AuditTrailView` | Filterable audit log display | `useAuditTrail` |
| `CaseCreationDialog` | Form for new case creation | `useCaseData` |
| `FileLoaderButton` | File input trigger for JSON loading | `useDataSources` |


## Data Models

### Core Domain Types

```typescript
// Enum for data source origin
enum DataSourceType {
  NOTIFICATION_LOG = "NOTIFICATION_LOG",
  DECRYPTED_DATABASE = "DECRYPTED_DATABASE",
}

// Raw input from Notification Log JSON
interface NotificationLogEntry {
  id: string;
  sender: string;
  content: string;
  timestamp: number; // Unix epoch ms
  appPackage: string;
}

// Raw input from Decrypted Database JSON
interface DecryptedDbEntry {
  id: string;
  sender: string;
  content: string;
  timestamp: number; // Unix epoch ms
  status: MessageStatus;
  isDeleted: boolean;
  readTimestamp: number | null;
  deliveredTimestamp: number | null;
}

enum MessageStatus {
  READ = "READ",
  DELIVERED = "DELIVERED",
  DELETED = "DELETED",
}

// Unified evidence record after ingestion
interface EvidenceRecord {
  id: string;
  sender: string;
  content: string;
  timestamp: number; // Unix epoch ms
  sources: DataSourceType[]; // one or both
  status: MessageStatus | null; // null if only from notification log
  hashMD5: string;
  hashSHA256: string;
  isUserDeleted: boolean; // true if flagged as evidence gap
}

// Evidence gap detection result
interface EvidenceGap {
  notificationRecordId: string;
  sender: string;
  content: string;
  notificationTimestamp: number;
}

// Case metadata
interface CaseInfo {
  caseNumber: string; // unique identifier
  createdAt: number; // Unix epoch ms
  investigatorId: string;
  deviceIMEI: string;
  osVersion: string;
  notes: string[];
  dataSources: DataSourceSummary[];
}

interface CreateCaseInput {
  investigatorId: string;
  deviceIMEI: string;
  osVersion: string;
}

interface DataSourceSummary {
  type: DataSourceType;
  fileName: string;
  loadedAt: number;
  recordCount: number;
}

// Heatmap cell data
interface HeatmapCell {
  dayOfWeek: number; // 0 (Sunday) - 6 (Saturday)
  hourOfDay: number; // 0 - 23
  count: number;
}

// Audit trail types
type AuditActionType =
  | "DATA_LOAD"
  | "FILTER_CHANGE"
  | "EXPORT"
  | "CASE_CREATE"
  | "NOTE_ADDED"
  | "RECORD_SELECT";

interface AuditEntry {
  readonly id: string;
  readonly timestamp: number;
  readonly userId: string;
  readonly actionType: AuditActionType;
  readonly description: string;
}

interface AuditFilter {
  actionType?: AuditActionType;
  startDate?: number;
  endDate?: number;
}
```

### JSON File Schemas

**Notification Log JSON:**
```json
{
  "deviceIMEI": "string",
  "exportDate": "number",
  "entries": [
    {
      "id": "string",
      "sender": "string",
      "content": "string",
      "timestamp": "number",
      "appPackage": "string"
    }
  ]
}
```

**Decrypted Database JSON:**
```json
{
  "deviceIMEI": "string",
  "exportDate": "number",
  "entries": [
    {
      "id": "string",
      "sender": "string",
      "content": "string",
      "timestamp": "number",
      "status": "READ | DELIVERED | DELETED",
      "isDeleted": "boolean",
      "readTimestamp": "number | null",
      "deliveredTimestamp": "number | null"
    }
  ]
}
```

### Deduplication Algorithm

Two records are considered duplicates when ALL of the following match:
1. Same `sender` value (exact string match)
2. Same `content` value (exact string match)
3. Timestamps within a 2-second window (`|t1 - t2| <= 2000ms`)

When a duplicate is found:
- A single `EvidenceRecord` is created with `sources: [NOTIFICATION_LOG, DECRYPTED_DATABASE]`
- The `status` field is taken from the Decrypted_Database record
- The `timestamp` is taken from the Decrypted_Database record (considered more precise)
- Both hash values are computed on the merged record

### Evidence Gap Detection Algorithm

After deduplication, any `NotificationLogEntry` that was NOT matched to a `DecryptedDbEntry` is flagged:
- The corresponding `EvidenceRecord` gets `isUserDeleted: true`
- An `EvidenceGap` object is created and added to the gap list
- The gap count in the Navigation Pane is incremented


## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system — essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

### Property 1: Navigation Pane displays all required case fields

*For any* valid `CaseInfo` object with arbitrary IMEI, OS version, case number, and data sources, rendering the `NavigationPane` should produce output containing all four fields and listing every data source.

**Validates: Requirements 1.2**

### Property 2: Source filtering correctness

*For any* set of `EvidenceRecord`s from mixed sources and *for any* source filter (including null/no filter), the displayed records should satisfy: (a) if a filter is active, every displayed record has that source in its `sources` array; (b) if no filter is active, all records are displayed; and (c) in both cases, records are sorted by timestamp ascending.

**Validates: Requirements 1.3, 1.4**

### Property 3: Metadata Pane displays all required record fields

*For any* `EvidenceRecord`, selecting it should cause the `MetadataPane` to render output containing the sender ID, Unix epoch timestamp, UTC-formatted timestamp, message status, and both MD5 and SHA-256 hash values.

**Validates: Requirements 1.5**

### Property 4: Source-based color mapping

*For any* `EvidenceRecord`, the rendered row background color should be Amber when the record's primary source is `NOTIFICATION_LOG` and Green when the primary source is `DECRYPTED_DATABASE`.

**Validates: Requirements 2.1, 2.2**

### Property 5: Notification Log parsing preserves all entries

*For any* valid Notification Log JSON containing N entries, parsing should produce exactly N `EvidenceRecord`s, each with `sender`, `content`, and `timestamp` matching the corresponding input entry, and `sources` containing `NOTIFICATION_LOG`.

**Validates: Requirements 3.1**

### Property 6: Decrypted Database parsing preserves entries and status metadata

*For any* valid Decrypted Database JSON containing N entries, parsing should produce exactly N `EvidenceRecord`s, each preserving `sender`, `content`, `timestamp`, and `status` from the input, with `sources` containing `DECRYPTED_DATABASE`.

**Validates: Requirements 3.2**

### Property 7: Hash computation determinism

*For any* `EvidenceRecord`, computing the MD5 and SHA-256 hashes twice on the same record content should produce identical results, and the hash values should be non-empty strings.

**Validates: Requirements 3.3**

### Property 8: Malformed JSON produces error

*For any* string that is not valid JSON or does not conform to the expected schema, the data loader should return an error result (not throw unhandled) containing a descriptive message.

**Validates: Requirements 3.4**

### Property 9: Data load creates audit entry

*For any* successful data load operation, the audit trail should contain a new entry with `actionType` of `DATA_LOAD`, a valid timestamp, and the file identifier in the description.

**Validates: Requirements 3.5**

### Property 10: Evidence gap detection correctness

*For any* pair of Notification Log records and Decrypted Database records, the gap detection algorithm should identify exactly those notification records that have no matching database record (using the deduplication matching criteria), and the gap count should equal the number of identified gaps.

**Validates: Requirements 4.1, 4.4**

### Property 11: Evidence gap UI marking

*For any* `EvidenceRecord` where `isUserDeleted` is true, the rendered row should contain a visible "User Deleted" indicator.

**Validates: Requirements 4.2**

### Property 12: User-deleted record metadata display

*For any* `EvidenceRecord` marked as `isUserDeleted`, selecting it should cause the `MetadataPane` to display the notification source timestamp, absence confirmation text, and the computed hash value.

**Validates: Requirements 4.3**

### Property 13: Timeline sorting invariant

*For any* set of `EvidenceRecord`s from any combination of sources, the merged timeline should be sorted in ascending order by timestamp — that is, for every consecutive pair of records `(r[i], r[i+1])`, `r[i].timestamp <= r[i+1].timestamp`.

**Validates: Requirements 5.1**

### Property 14: Deduplication correctness

*For any* pair of records where one is from `NOTIFICATION_LOG` and one is from `DECRYPTED_DATABASE`, if they share the same `sender`, same `content`, and their timestamps differ by at most 2000ms, then the merged timeline should contain exactly one `EvidenceRecord` with `sources` containing both `NOTIFICATION_LOG` and `DECRYPTED_DATABASE`. Conversely, if any of those criteria do not match, both records should appear separately.

**Validates: Requirements 5.2, 5.3**

### Property 15: Data grid sorting and filtering

*For any* set of `EvidenceRecord`s and *for any* column sort or text filter applied, the AG Grid output should satisfy: (a) sorted results are ordered by the specified column; (b) filtered results contain only rows matching the filter text in at least one searchable column.

**Validates: Requirements 6.2**

### Property 16: Heatmap aggregation correctness

*For any* set of `EvidenceRecord`s, the computed heatmap matrix should be a 7×24 grid where each cell `(day, hour)` count equals the number of records whose timestamp falls on that day-of-week and hour-of-day, and the sum of all cells equals the total record count.

**Validates: Requirements 7.1**

### Property 17: Heatmap click filters timeline

*For any* heatmap cell `(day, hour)` click, the resulting filtered timeline should contain only `EvidenceRecord`s whose timestamp falls on that day-of-week and hour-of-day.

**Validates: Requirements 7.3**

### Property 18: Case creation uniqueness

*For any* sequence of N case creation operations, each resulting `CaseInfo` should have a unique `caseNumber`, a valid `createdAt` timestamp, and the correct `investigatorId`.

**Validates: Requirements 8.1**

### Property 19: Case-data association invariant

*For any* case with loaded data sources, every `EvidenceRecord` and `DataSourceSummary` should be associated with exactly one case, and querying the case should return all its associated records and sources.

**Validates: Requirements 8.2**

### Property 20: Case state round-trip

*For any* case with loaded data sources, evidence records, and notes, saving the case state and then restoring it should produce an equivalent state — same case metadata, same records, same data sources, same notes.

**Validates: Requirements 8.3**

### Property 21: Adding notes preserves evidence records

*For any* case with existing `EvidenceRecord`s, adding a note should increase the `notes` array length by one and leave all `EvidenceRecord` fields unchanged (content, timestamps, hashes, sources, status).

**Validates: Requirements 8.4**

### Property 22: Audit trail append-only integrity

*For any* sequence of N auditable actions, the audit trail should contain exactly N entries, each with a valid `id`, `timestamp`, `userId`, `actionType`, and `description`. After appending entry N, entries 1 through N-1 should be identical to their state before the append.

**Validates: Requirements 9.1, 9.2**

### Property 23: Audit trail filtering

*For any* audit trail with entries and *for any* filter combination (action type, date range), the filtered results should contain only entries matching all active filter criteria, and should be in chronological order.

**Validates: Requirements 9.3**

## Mock Data

The project includes pre-built JSON fixtures in `src/mocks/` for development and testing:

| File | Purpose | Contents |
|---|---|---|
| `mockNotificationLog.json` | Notification Log fixture | 50+ entries with realistic senders, messages, timestamps across 4+ days and 8+ hours |
| `mockDecryptedDatabase.json` | Decrypted DB fixture | 50+ entries with varied statuses (READ, DELIVERED, DELETED); includes 3+ DELETED records |
| `mockMalformedFile.json` | Error handling fixture | Invalid JSON that fails schema validation |

### Data Overlap Design

The mock datasets are crafted to exercise key algorithms:
- **Deduplication**: At least 5 messages appear in both files with matching sender, content, and timestamps within 2s
- **Evidence Gaps**: At least 5 messages exist only in the Notification Log (no DB match), triggering "User Deleted" flags
- **Heatmap Coverage**: Timestamps span Monday–Thursday and 08:00–22:00 range for meaningful heatmap visualization

### Mock Data Location

```
src/
  mocks/
    mockNotificationLog.json
    mockDecryptedDatabase.json
    mockMalformedFile.json
```

## Error Handling

| Scenario | Handling Strategy |
|---|---|
| Malformed JSON file | `DataLoaderService` catches parse errors, returns a structured `LoadError` with file name and parse error message. React Query `onError` callback surfaces it to the UI via a toast/banner. |
| File too large for browser memory | FileReader `onerror` event caught; user shown a message suggesting file size limits. |
| Hash computation failure | `HashService` wraps Web Crypto calls in try/catch; falls back to error state on the record with empty hash and a warning indicator. |
| Missing required fields in JSON | Schema validation (using a lightweight validator or manual checks) rejects the file before record creation; error message lists missing fields. |
| Duplicate case number generation | `CaseInfo.caseNumber` uses `crypto.randomUUID()` — collision probability is negligible. If detected, retry with new UUID. |
| Audit trail corruption attempt | `AuditTrailService` uses `Object.freeze()` on each entry after creation. The entries array is exposed as `ReadonlyArray`. Direct mutation attempts throw in strict mode. |
| AG Grid rendering failure | AG Grid errors caught by React error boundary wrapping `DataGridView`; fallback UI shows error message with retry option. |
| Chart.js rendering failure | Error boundary wrapping `HeatmapView`; fallback shows tabular data instead of chart. |

### Error Boundary Strategy

Each major view (`DataGridView`, `HeatmapView`, `AuditTrailView`) is wrapped in a React Error Boundary that:
1. Catches rendering errors in the subtree
2. Logs the error to the audit trail (if possible)
3. Renders a fallback UI with error description and retry action
4. Does not crash the entire application

## Testing Strategy

### Dual Testing Approach

The testing strategy uses both unit tests and property-based tests as complementary layers:

- **Unit tests** (Vitest): Verify specific examples, edge cases, integration points, and UI rendering
- **Property-based tests** (fast-check via Vitest): Verify universal properties across randomly generated inputs

### Property-Based Testing Configuration

- **Library**: [fast-check](https://github.com/dubzzz/fast-check) integrated with Vitest
- **Minimum iterations**: 100 per property test (`numRuns: 100`)
- **Each property test** references its design document property with a tag comment:
  ```
  // Feature: investigators-dashboard, Property {N}: {property title}
  ```
- **Each correctness property** is implemented by a single property-based test

### Unit Test Focus Areas

- Specific rendering examples (three-pane layout renders correctly with sample data)
- Source legend displays correct colors and labels
- Heatmap tooltip shows correct count on hover
- Error boundary renders fallback UI on error
- Edge cases: empty data sets, single record, all records from one source
- Integration: React Query cache invalidation after file load

### Property Test Focus Areas

All 23 correctness properties above are implemented as fast-check property tests, organized by domain:

| Domain | Properties | Test File |
|---|---|---|
| Data Loading & Parsing | 5, 6, 7, 8 | `__tests__/properties/dataLoading.property.test.ts` |
| Deduplication & Timeline | 13, 14 | `__tests__/properties/timeline.property.test.ts` |
| Evidence Gap Detection | 10 | `__tests__/properties/evidenceGaps.property.test.ts` |
| Source Filtering & Display | 2, 4, 11 | `__tests__/properties/filtering.property.test.ts` |
| Metadata Display | 1, 3, 12 | `__tests__/properties/metadata.property.test.ts` |
| Heatmap | 16, 17 | `__tests__/properties/heatmap.property.test.ts` |
| Case Management | 18, 19, 20, 21 | `__tests__/properties/caseManagement.property.test.ts` |
| Audit Trail | 9, 15, 22, 23 | `__tests__/properties/auditTrail.property.test.ts` |
| Data Grid | 15 | `__tests__/properties/dataGrid.property.test.ts` |

### Custom Generators (fast-check Arbitraries)

Key generators needed for property tests:

```typescript
// Arbitrary for NotificationLogEntry
const arbNotificationEntry = fc.record({
  id: fc.uuid(),
  sender: fc.string({ minLength: 1, maxLength: 50 }),
  content: fc.string({ minLength: 1, maxLength: 500 }),
  timestamp: fc.integer({ min: 1_000_000_000_000, max: 2_000_000_000_000 }),
  appPackage: fc.string({ minLength: 1, maxLength: 100 }),
});

// Arbitrary for DecryptedDbEntry
const arbDecryptedDbEntry = fc.record({
  id: fc.uuid(),
  sender: fc.string({ minLength: 1, maxLength: 50 }),
  content: fc.string({ minLength: 1, maxLength: 500 }),
  timestamp: fc.integer({ min: 1_000_000_000_000, max: 2_000_000_000_000 }),
  status: fc.constantFrom("READ", "DELIVERED", "DELETED"),
  isDeleted: fc.boolean(),
  readTimestamp: fc.option(fc.integer({ min: 1_000_000_000_000, max: 2_000_000_000_000 })),
  deliveredTimestamp: fc.option(fc.integer({ min: 1_000_000_000_000, max: 2_000_000_000_000 })),
});

// Arbitrary for EvidenceRecord
const arbEvidenceRecord = fc.record({
  id: fc.uuid(),
  sender: fc.string({ minLength: 1, maxLength: 50 }),
  content: fc.string({ minLength: 1, maxLength: 500 }),
  timestamp: fc.integer({ min: 1_000_000_000_000, max: 2_000_000_000_000 }),
  sources: fc.subarray(["NOTIFICATION_LOG", "DECRYPTED_DATABASE"], { minLength: 1 }),
  status: fc.option(fc.constantFrom("READ", "DELIVERED", "DELETED")),
  hashMD5: fc.hexaString({ minLength: 32, maxLength: 32 }),
  hashSHA256: fc.hexaString({ minLength: 64, maxLength: 64 }),
  isUserDeleted: fc.boolean(),
});

// Arbitrary for AuditEntry
const arbAuditEntry = fc.record({
  id: fc.uuid(),
  timestamp: fc.integer({ min: 1_000_000_000_000, max: 2_000_000_000_000 }),
  userId: fc.string({ minLength: 1, maxLength: 30 }),
  actionType: fc.constantFrom("DATA_LOAD", "FILTER_CHANGE", "EXPORT", "CASE_CREATE", "NOTE_ADDED", "RECORD_SELECT"),
  description: fc.string({ minLength: 1, maxLength: 200 }),
});
```

### Test Tooling

| Tool | Purpose |
|---|---|
| Vitest | Test runner and assertion library |
| fast-check | Property-based testing library |
| @testing-library/react | Component rendering and DOM queries |
| jsdom | Browser environment simulation for Vitest |
| msw (Mock Service Worker) | Not needed in Phase 1 (JSON file loading, no HTTP) |

