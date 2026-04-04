import { describe, it, expect, vi } from "vitest";
import * as fc from "fast-check";
import { render, screen } from "@testing-library/react";
import { DataSourceType, MessageStatus } from "@/types";
import type { CaseInfo, EvidenceRecord, DataSourceSummary, EvidenceGap } from "@/types";
import type { CaseContextValue } from "@/contexts/CaseContext";

// --- Custom Arbitraries ---

const arbDataSourceSummary: fc.Arbitrary<DataSourceSummary> = fc.record({
  type: fc.constantFrom(DataSourceType.NOTIFICATION_LOG, DataSourceType.DECRYPTED_DATABASE),
  fileName: fc.string({ minLength: 1, maxLength: 30 }),
  loadedAt: fc.integer({ min: 1_000_000_000_000, max: 2_000_000_000_000 }),
  recordCount: fc.integer({ min: 0, max: 10000 }),
});

const arbCaseInfo: fc.Arbitrary<CaseInfo> = fc.record({
  caseNumber: fc.uuid(),
  createdAt: fc.integer({ min: 1_000_000_000_000, max: 2_000_000_000_000 }),
  investigatorId: fc.string({ minLength: 1, maxLength: 30 }),
  deviceIMEI: fc.stringMatching(/^[0-9]{15}$/),
  osVersion: fc.string({ minLength: 1, maxLength: 20 }),
  notes: fc.array(fc.string({ minLength: 1, maxLength: 50 }), { maxLength: 5 }),
  dataSources: fc.array(arbDataSourceSummary, { minLength: 0, maxLength: 4 }),
});

const arbEvidenceRecord: fc.Arbitrary<EvidenceRecord> = fc.record({
  id: fc.uuid(),
  sender: fc.string({ minLength: 1, maxLength: 50 }),
  content: fc.string({ minLength: 1, maxLength: 200 }),
  timestamp: fc.integer({ min: 1_000_000_000_000, max: 2_000_000_000_000 }),
  sources: fc.subarray(
    [DataSourceType.NOTIFICATION_LOG, DataSourceType.DECRYPTED_DATABASE],
    { minLength: 1 }
  ),
  status: fc.option(
    fc.constantFrom(MessageStatus.READ, MessageStatus.DELIVERED, MessageStatus.DELETED),
    { nil: null }
  ),
  hashMD5: fc.hexaString({ minLength: 32, maxLength: 32 }),
  hashSHA256: fc.hexaString({ minLength: 64, maxLength: 64 }),
  isUserDeleted: fc.boolean(),
});

// --- Mock CaseContext for NavigationPane ---

const defaultActions: CaseContextValue["actions"] = {
  createCase: () => {},
  loadFile: () => {},
  selectRecord: () => {},
  setSourceFilter: () => {},
  filterByTimeSlot: () => {},
  addNote: () => {},
};

let mockContextValue: CaseContextValue = {
  caseInfo: null,
  dataSources: [],
  timelineRecords: [],
  selectedRecord: null,
  evidenceGaps: [],
  auditEntries: [],
  actions: defaultActions,
};

vi.mock("@/contexts/CaseContext", () => ({
  useCaseContext: () => mockContextValue,
}));

import { NavigationPane } from "@/components/NavigationPane";
import { MetadataPane } from "@/components/MetadataPane";

function setContextValue(caseInfo: CaseInfo, dataSources: DataSourceSummary[], evidenceGaps: EvidenceGap[]) {
  mockContextValue = {
    caseInfo,
    dataSources,
    timelineRecords: [],
    selectedRecord: null,
    evidenceGaps,
    auditEntries: [],
    actions: defaultActions,
  };
}

// Feature: investigators-dashboard, Property 1: Navigation Pane displays all required case fields
describe("Property 1: Navigation Pane displays all required case fields", () => {
  /**
   * Validates: Requirements 1.2
   *
   * For any valid CaseInfo object with arbitrary IMEI, OS version, case number,
   * and data sources, rendering the NavigationPane should produce output containing
   * all four fields and listing every data source.
   */
  it("renders case number, device IMEI, OS version, investigator ID, data sources, and gap count for any CaseInfo", () => {
    fc.assert(
      fc.property(
        arbCaseInfo,
        fc.array(fc.record({
          notificationRecordId: fc.uuid(),
          sender: fc.string({ minLength: 1, maxLength: 30 }),
          content: fc.string({ minLength: 1, maxLength: 100 }),
          notificationTimestamp: fc.integer({ min: 1_000_000_000_000, max: 2_000_000_000_000 }),
        }), { minLength: 0, maxLength: 10 }),
        (caseInfo, gaps) => {
          setContextValue(caseInfo, caseInfo.dataSources, gaps);

          const { unmount } = render(<NavigationPane />);

          // Verify case number is displayed
          const caseNumberEl = screen.getByTestId("case-number");
          expect(caseNumberEl.textContent).toBe(caseInfo.caseNumber);

          // Verify device IMEI is displayed
          const imeiEl = screen.getByTestId("device-imei");
          expect(imeiEl.textContent).toBe(caseInfo.deviceIMEI);

          // Verify OS version is displayed
          const osEl = screen.getByTestId("os-version");
          expect(osEl.textContent).toBe(caseInfo.osVersion);

          // Verify investigator ID is displayed
          const investigatorEl = screen.getByTestId("investigator-id");
          expect(investigatorEl.textContent).toBe(caseInfo.investigatorId);

          // Verify gap count is displayed
          const gapCountEl = screen.getByTestId("gap-count");
          expect(gapCountEl.textContent).toContain(String(gaps.length));

          // Verify all data sources are listed
          const dsItems = screen.queryAllByTestId("data-source-item");
          expect(dsItems).toHaveLength(caseInfo.dataSources.length);

          for (let i = 0; i < caseInfo.dataSources.length; i++) {
            const ds = caseInfo.dataSources[i]!;
            expect(dsItems[i]!.textContent).toContain(ds.fileName);
            expect(dsItems[i]!.textContent).toContain(String(ds.recordCount));
          }

          unmount();
        }
      ),
      { numRuns: 100 }
    );
  });
});

// Feature: investigators-dashboard, Property 3: Metadata Pane displays all required record fields
describe("Property 3: Metadata Pane displays all required record fields", () => {
  /**
   * Validates: Requirements 1.5
   *
   * For any EvidenceRecord, selecting it should cause the MetadataPane to render
   * output containing the sender ID, Unix epoch timestamp, UTC-formatted timestamp,
   * message status, and both MD5 and SHA-256 hash values.
   */
  it("displays sender, epoch timestamp, UTC timestamp, status, MD5 hash, and SHA-256 hash for any record", () => {
    fc.assert(
      fc.property(
        arbEvidenceRecord,
        (record) => {
          const { unmount } = render(<MetadataPane selectedRecord={record} />);

          // Sender ID
          const senderEl = screen.getByTestId("meta-sender");
          expect(senderEl.textContent).toBe(record.sender);

          // Unix epoch timestamp
          const epochEl = screen.getByTestId("meta-timestamp-epoch");
          expect(epochEl.textContent).toBe(String(record.timestamp));

          // UTC-formatted timestamp
          const utcEl = screen.getByTestId("meta-timestamp-utc");
          expect(utcEl.textContent).toBe(new Date(record.timestamp).toUTCString());

          // Message status
          const statusEl = screen.getByTestId("meta-status");
          expect(statusEl.textContent).toBe(record.status ?? "N/A");

          // MD5 hash
          const md5El = screen.getByTestId("meta-hash-md5");
          expect(md5El.textContent).toBe(record.hashMD5);

          // SHA-256 hash
          const sha256El = screen.getByTestId("meta-hash-sha256");
          expect(sha256El.textContent).toBe(record.hashSHA256);

          unmount();
        }
      ),
      { numRuns: 100 }
    );
  });
});

// Feature: investigators-dashboard, Property 12: User-deleted record metadata display
describe("Property 12: User-deleted record metadata display", () => {
  /**
   * Validates: Requirements 4.3
   *
   * For any EvidenceRecord marked as isUserDeleted, selecting it should cause the
   * MetadataPane to display the notification source timestamp, absence confirmation
   * text, and the computed hash value.
   */
  it("displays notification timestamp, absence confirmation, and hash for user-deleted records", () => {
    const arbDeletedRecord = arbEvidenceRecord.map((r) => ({
      ...r,
      isUserDeleted: true,
    }));

    fc.assert(
      fc.property(
        arbDeletedRecord,
        (record) => {
          const { unmount } = render(<MetadataPane selectedRecord={record} />);

          // User-deleted section should be visible
          const deletedSection = screen.getByTestId("meta-user-deleted-section");
          expect(deletedSection).toBeTruthy();

          // Notification source timestamp
          const notifTimestamp = screen.getByTestId("meta-notification-timestamp");
          expect(notifTimestamp.textContent).toBe(String(record.timestamp));

          // Absence confirmation
          const absenceEl = screen.getByTestId("meta-absence-confirmation");
          expect(absenceEl.textContent).toContain("absent");

          // Hash value
          const hashEl = screen.getByTestId("meta-deleted-hash");
          expect(hashEl.textContent).toBe(record.hashSHA256);

          unmount();
        }
      ),
      { numRuns: 100 }
    );
  });

  it("does not show user-deleted section for non-deleted records", () => {
    const arbNonDeletedRecord = arbEvidenceRecord.map((r) => ({
      ...r,
      isUserDeleted: false,
    }));

    fc.assert(
      fc.property(
        arbNonDeletedRecord,
        (record) => {
          const { unmount } = render(<MetadataPane selectedRecord={record} />);

          const deletedSection = screen.queryByTestId("meta-user-deleted-section");
          expect(deletedSection).toBeNull();

          unmount();
        }
      ),
      { numRuns: 100 }
    );
  });
});
