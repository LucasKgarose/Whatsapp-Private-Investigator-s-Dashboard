# Requirements Document

## Introduction

Phase 1 of the Investigator's Dashboard focuses exclusively on the React.js frontend — a desktop-ready forensic investigation UI that renders merged evidence data in a three-pane layout. This phase uses mock/JSON data sources to simulate Notification Logs and Decrypted Database records, enabling full UI development and validation without backend dependencies. The frontend architecture follows SOLID principles, uses React Context as a provide/inject pattern for global data propagation, React Query (TanStack Query) for all data fetching, and custom hooks as the primary interface for components to access shared data — minimizing reliance on external state management libraries. Backend features (ADB Bridge, APK Downgrade, Database Decryption, Report Generation, Legal Lock, and Media Recovery) are deferred to subsequent phases.

## Glossary

- **Dashboard**: The main application window containing the three-pane forensic investigation interface.
- **Navigation_Pane**: The left pane of the Dashboard displaying device information, case metadata, and available data sources.
- **Thread_Pane**: The center pane of the Dashboard displaying a chronological feed of messages from all ingested sources.
- **Metadata_Pane**: The right pane of the Dashboard displaying detailed forensic metadata for a selected message.
- **Notification_Log**: A structured JSON data source representing Android notifications captured by a notification scraper, preserving messages even after deletion from the source application.
- **Decrypted_Database**: A JSON data source representing parsed WhatsApp msgstore.db records, containing message history and status metadata.
- **Evidence_Record**: A single message ingested into the Dashboard from any data source, including its content, timestamps, source provenance, and computed hash values.
- **Evidence_Gap**: A discrepancy where a message exists in the Notification_Log but is absent from the Decrypted_Database, indicating potential user deletion.
- **Hash_Value**: A cryptographic digest (MD5 or SHA-256) computed over an Evidence_Record to verify data integrity.
- **Activity_Heatmap**: A visual chart displaying message frequency distribution across time periods to identify subject communication patterns.
- **Investigator**: A PI company employee who uses the Dashboard to conduct forensic investigations.
- **Data_Grid**: The AG Grid-based tabular component used to display and navigate large volumes of Evidence_Records without performance degradation.
- **Context_Provider**: A React Context component placed at a page or view level that provides domain-specific data to its descendant components, analogous to Vue.js provide/inject pattern.
- **Domain_Hook**: A custom React hook that encapsulates data fetching (via React Query), computed state, and actions for a specific domain concern, serving as the single source of truth for that domain.
- **React_Query**: TanStack Query library used for all asynchronous data fetching, caching, and synchronization.
- **Chain_of_Custody**: The documented trail of evidence handling actions, stored as an append-only log within the application.

## Requirements

### Requirement 1: Three-Pane Layout Rendering

**User Story:** As an Investigator, I want the Dashboard to display a three-pane layout, so that I can navigate case data, view the message timeline, and inspect metadata simultaneously.

#### Acceptance Criteria

1. WHEN the Dashboard loads a case, THE Dashboard SHALL render the Navigation_Pane on the left, the Thread_Pane in the center, and the Metadata_Pane on the right.
2. THE Navigation_Pane SHALL display the device IMEI, OS version, Case Number, and a list of available data sources for the loaded case.
3. WHEN an Investigator selects a data source in the Navigation_Pane, THE Thread_Pane SHALL filter the chronological feed to display only Evidence_Records from the selected data source.
4. WHEN no data source filter is active, THE Thread_Pane SHALL display Evidence_Records from all ingested sources in chronological order.
5. WHEN an Investigator selects an Evidence_Record in the Thread_Pane, THE Metadata_Pane SHALL display the Sender ID, exact timestamp in both Unix epoch and UTC format, message status (Read, Delivered, or Deleted), and the Hash_Value of the selected record.

### Requirement 2: Source-Based Message Highlighting

**User Story:** As an Investigator, I want messages color-coded by their forensic source, so that I can immediately distinguish between notification-captured and database-recovered evidence.

#### Acceptance Criteria

1. WHEN the Thread_Pane displays an Evidence_Record originating from the Notification_Log, THE Thread_Pane SHALL render that record with an Amber background highlight.
2. WHEN the Thread_Pane displays an Evidence_Record originating from the Decrypted_Database, THE Thread_Pane SHALL render that record with a Green background highlight.
3. THE Thread_Pane SHALL display a legend mapping each highlight color to its corresponding data source.

### Requirement 3: Data Loading from JSON Sources

**User Story:** As an Investigator, I want to load evidence data from JSON files, so that I can view and analyze case data in the Dashboard.

#### Acceptance Criteria

1. WHEN an Investigator loads a Notification_Log JSON file, THE Dashboard SHALL parse the file and create Evidence_Records for each notification entry.
2. WHEN an Investigator loads a Decrypted_Database JSON file, THE Dashboard SHALL parse the file and create Evidence_Records including message status metadata (read receipts, delivery status, deletion flags).
3. THE Dashboard SHALL compute and display an MD5 and SHA-256 Hash_Value for each Evidence_Record.
4. IF a loaded JSON file is malformed or unreadable, THEN THE Dashboard SHALL display a descriptive error message identifying the parsing failure.
5. WHEN data is successfully loaded, THE Dashboard SHALL log the load timestamp and file identifier to the Chain_of_Custody audit trail.

### Requirement 4: Evidence Gap Detection

**User Story:** As an Investigator, I want the system to automatically detect messages present in notifications but missing from the database, so that I can identify evidence of intentional message deletion.

#### Acceptance Criteria

1. WHEN both a Notification_Log and a Decrypted_Database have been loaded for the same case, THE Dashboard SHALL cross-reference Evidence_Records to identify messages present in the Notification_Log but absent from the Decrypted_Database.
2. WHEN an Evidence_Gap is detected, THE Thread_Pane SHALL mark the corresponding Notification_Log Evidence_Record with a visible "User Deleted" indicator.
3. WHEN an Investigator selects an Evidence_Record marked as "User Deleted," THE Metadata_Pane SHALL display the Notification_Log source timestamp, the absence confirmation from the Decrypted_Database, and the computed Hash_Value.
4. THE Dashboard SHALL maintain a count of detected Evidence_Gaps per case and display the total in the Navigation_Pane.

### Requirement 5: Unified Timeline Sorting and Deduplication

**User Story:** As an Investigator, I want all messages merged into a single deduplicated timeline, so that I can view a complete chronological picture without duplicate entries.

#### Acceptance Criteria

1. THE Dashboard SHALL merge Evidence_Records from all loaded sources into a single chronological timeline sorted by timestamp in ascending order.
2. WHEN the same message exists in both the Notification_Log and the Decrypted_Database, THE Dashboard SHALL display a single unified Evidence_Record and annotate it with both source references.
3. THE Dashboard SHALL use message content, sender, and timestamp proximity (within a 2-second window) as matching criteria for deduplication.

### Requirement 6: High-Volume Data Grid Performance

**User Story:** As an Investigator, I want to browse thousands of messages without UI lag, so that I can efficiently review large evidence sets.

#### Acceptance Criteria

1. THE Data_Grid SHALL render and allow scrolling through 100,000 Evidence_Records with frame rendering time remaining below 16 milliseconds (60 frames per second).
2. THE Data_Grid SHALL support column sorting, text filtering, and keyword search across all displayed Evidence_Records.
3. WHEN an Investigator applies a filter in the Data_Grid, THE Data_Grid SHALL update the displayed results within 500 milliseconds.

### Requirement 7: Activity Heatmap Visualization

**User Story:** As an Investigator, I want to see a heatmap of the subject's messaging activity, so that I can identify communication patterns and peak activity periods.

#### Acceptance Criteria

1. THE Dashboard SHALL generate an Activity_Heatmap displaying message frequency grouped by day-of-week and hour-of-day for the loaded case.
2. WHEN an Investigator hovers over a cell in the Activity_Heatmap, THE Dashboard SHALL display the exact message count for that time slot.
3. WHEN an Investigator clicks a cell in the Activity_Heatmap, THE Thread_Pane SHALL filter to display only Evidence_Records from the selected time slot.

### Requirement 8: Case Management

**User Story:** As an Investigator, I want to create and manage investigation cases, so that I can organize evidence by engagement.

#### Acceptance Criteria

1. WHEN an Investigator creates a new case, THE Dashboard SHALL assign a unique Case Number and record the creation timestamp and Investigator identifier.
2. THE Dashboard SHALL associate all loaded data sources and Evidence_Records with their parent case.
3. WHEN an Investigator opens an existing case, THE Dashboard SHALL restore the full three-pane layout state with all previously loaded data sources and Evidence_Records.
4. THE Dashboard SHALL allow an Investigator to add descriptive notes to a case without modifying any Evidence_Records.

### Requirement 9: Chain of Custody Audit Trail Display

**User Story:** As an Investigator, I want to view a log of all evidence handling actions, so that I can verify the Chain of Custody is intact.

#### Acceptance Criteria

1. THE Dashboard SHALL record every data load, filter change, and export action with a timestamp, acting user identifier, and action description in the Chain_of_Custody audit trail.
2. THE Dashboard SHALL store the Chain_of_Custody audit trail in an append-only in-memory log that prevents modification or deletion of existing entries.
3. WHEN an Investigator requests the Chain_of_Custody log, THE Dashboard SHALL display the complete audit trail in chronological order with filtering by action type and date range.

### Requirement 10: Frontend Architecture and Data Flow

**User Story:** As a Developer, I want the frontend to follow SOLID principles with a Context-based provide/inject data flow pattern, so that components remain decoupled, testable, and free from external state management dependencies.

#### Acceptance Criteria

1. THE Dashboard frontend SHALL be built with React.js, following SOLID principles across all component and hook implementations.
2. THE Dashboard SHALL use React Query (TanStack Query) as the sole mechanism for all asynchronous data fetching and caching.
3. THE Dashboard SHALL use React Context as the primary mechanism for propagating global and domain-scoped data from parent components (pages and views) to descendant components, following a provide/inject pattern analogous to Vue.js provide/inject.
4. EACH page-level or view-level component SHALL instantiate a Context_Provider that exposes domain-specific data and actions to its descendant component tree.
5. EACH component that consumes shared data SHALL access that data exclusively through a Domain_Hook, and SHALL NOT import or reference the Context_Provider directly.
6. EACH Domain_Hook SHALL encapsulate its data fetching logic using React_Query, expose only the data and actions relevant to its domain concern, and serve as the single source of truth for that domain.
7. THE Dashboard SHALL NOT use external state management libraries (such as Redux, Zustand, or MobX) for application state; all shared state SHALL be managed through the combination of React Context, Domain_Hooks, and React_Query.
8. EACH React component that can logically extract behavior into a custom hook SHALL do so, keeping component files focused on rendering and delegating data access and side effects to hooks.

### Requirement 11: Mock Data for Development and Testing

**User Story:** As a Developer, I want the project to include realistic mock JSON datasets, so that I can develop and test all Dashboard features without requiring real forensic data.

#### Acceptance Criteria

1. THE project SHALL include a mock Notification_Log JSON file containing at least 50 Evidence_Records with realistic sender names, message content, and timestamps spanning multiple days and hours.
2. THE project SHALL include a mock Decrypted_Database JSON file containing at least 50 Evidence_Records with realistic sender names, message content, timestamps, and varied message statuses (Read, Delivered, Deleted).
3. THE mock datasets SHALL include at least 5 messages that exist in both the Notification_Log and Decrypted_Database with matching sender, content, and timestamps within a 2-second window, to exercise the deduplication logic.
4. THE mock datasets SHALL include at least 5 messages that exist only in the Notification_Log (absent from the Decrypted_Database), to exercise the Evidence_Gap detection logic.
5. THE mock datasets SHALL include at least 3 messages marked as Deleted in the Decrypted_Database, to exercise the deletion status display.
6. THE mock datasets SHALL include message timestamps distributed across at least 4 different days-of-week and at least 8 different hours-of-day, to produce a meaningful Activity_Heatmap.
7. THE project SHALL include a mock malformed JSON file that fails schema validation, to exercise error handling paths.
