import type { OwnedCopyRead } from "@types";
import styles from "./FirmwareEvidence.module.css";

export function FirmwareEvidence({ copy }: { copy: OwnedCopyRead }) {
  const conflicts = copy.firmware_conflicts ?? [];
  const evidence = copy.firmware_evidence ?? [];
  if (!conflicts.length && evidence.length === 0) return null;

  return <div className={styles.evidence}>
    {!!conflicts.length && <>
      <strong>Installed firmware needs review</strong>
      <ul>
        {conflicts.map(({ id, value, source_id }) =>
          <li key={id}>{value} (source {source_id})</li>)}
      </ul>
    </>}
    {(!conflicts.length || evidence.some((entry) => entry.status !== "accepted")) &&
      <details>
        <summary>Firmware evidence</summary>
        <ul>
          {evidence.map(({ id, value, status, source_id }) =>
            <li key={id}><strong>{value}</strong> ({status}, source {source_id})</li>)}
        </ul>
      </details>}
  </div>;
}
