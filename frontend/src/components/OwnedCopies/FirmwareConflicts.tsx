import type { OwnedCopyRead } from "@types";

export function FirmwareConflicts({ copy }: { copy: OwnedCopyRead }) {
  return <div>
    <strong>Installed firmware needs review</strong>
    <ul>
      {copy.firmware_conflicts.map(({ value, source_id }) =>
        <li key={source_id + value}>{value} (source {source_id})</li>)}
    </ul>
  </div>;
}
