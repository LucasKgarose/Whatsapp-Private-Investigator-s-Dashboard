import { useCaseContext } from "@/contexts/CaseContext";

export function NavigationPane() {
  const { caseInfo, dataSources, evidenceGaps, actions } = useCaseContext();

  return (
    <aside aria-label="Navigation Pane" style={{ flex: 1, padding: "1rem", overflowY: "auto" }}>
      <h2>Case Information</h2>

      {caseInfo ? (
        <dl>
          <dt>Case Number</dt>
          <dd data-testid="case-number">{caseInfo.caseNumber}</dd>

          <dt>Device IMEI</dt>
          <dd data-testid="device-imei">{caseInfo.deviceIMEI}</dd>

          <dt>OS Version</dt>
          <dd data-testid="os-version">{caseInfo.osVersion}</dd>

          <dt>Investigator</dt>
          <dd data-testid="investigator-id">{caseInfo.investigatorId}</dd>
        </dl>
      ) : (
        <p>No case loaded.</p>
      )}

      <h3>Evidence Gaps</h3>
      <p data-testid="gap-count">
        Detected gaps: <strong>{evidenceGaps.length}</strong>
      </p>

      <h3>Data Sources</h3>
      {dataSources.length > 0 ? (
        <ul aria-label="Data source list">
          {dataSources.map((ds, i) => (
            <li key={`${ds.fileName}-${i}`} data-testid="data-source-item">
              {ds.fileName} — {ds.recordCount} records ({ds.type})
            </li>
          ))}
        </ul>
      ) : (
        <p>No data sources loaded.</p>
      )}

      <h3>Actions</h3>
      <div style={{ display: "flex", flexDirection: "column", gap: "0.5rem" }}>
        <button type="button" onClick={() => actions.createCase({ investigatorId: "", deviceIMEI: "", osVersion: "" })}>
          Create Case
        </button>
        <button type="button" onClick={() => {/* FileLoaderButton placeholder — implemented in task 7.16 */}}>
          Load Notification Log
        </button>
        <button type="button" onClick={() => {/* FileLoaderButton placeholder — implemented in task 7.16 */}}>
          Load Decrypted Database
        </button>
      </div>
    </aside>
  );
}
