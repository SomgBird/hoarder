import type { ItemRead, OwnedCopyRead } from "@types";
import { describePart, inventoryRows } from "./inventory";
import { testResultLabels } from "./testResults";
import styles from "./OwnedCopies.module.css";

export function CopyTestHistory({ item, copy }: { item: ItemRead; copy: OwnedCopyRead }) {
  if (!copy.test_events?.length) return null;
  const names = new Map(inventoryRows(item.components ?? [], copy.inventory ?? []).flatMap(({ part, line }) =>
    line ? [[line.id, part ? describePart(part) : line.extra_label] as const] : []));
  return <section aria-label={`Test history of copy #${copy.id}`}>
    <strong>Test history</strong>
    <ul className={styles.serviceHistory}>
      {copy.test_events.map(({ id, data, inventory_id }) => <li key={id}>
        <div>
          {data.event_date && <><time>{data.event_date}</time>{" · "}</>}
          <strong>{inventory_id ? names.get(inventory_id) || "Inventory part" : "Whole copy"}</strong>
        </div>
        <TestDetails data={data} />
      </li>)}
    </ul>
  </section>;
}

export function TestDetails({ data }: { data: OwnedCopyRead["test_events"][number]["data"] }) {
  const notes = [
    data.notes,
    data.setup && `Test setup: ${data.setup}`,
    data.model && `Test model: ${data.model}`,
    data.symptom && `Symptom: ${data.symptom}`,
    data.next_check && `Next check: ${data.next_check}`,
  ].filter(Boolean).join("\n");
  return <>
    {data.function && <div><strong>Function</strong> · {data.function}</div>}
    {data.result && <div><strong>Result</strong> · {testResultLabels[data.result]}</div>}
    {notes && <div><strong>Notes</strong> · {notes}</div>}
  </>;
}
