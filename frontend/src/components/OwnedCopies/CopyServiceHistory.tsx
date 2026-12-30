import type { ItemRead, OwnedCopyRead } from "@types";
import { describePart, inventoryRows } from "./inventory";
import styles from "./OwnedCopies.module.css";

export function CopyServiceHistory({ item, copy }: { item: ItemRead; copy: OwnedCopyRead }) {
  if (!copy.service_events?.length) return null;
  const names = new Map(inventoryRows(item.components ?? [], copy.inventory ?? []).flatMap(({ part, line }) =>
    line ? [[line.id, part ? describePart(part) : line.extra_label] as const] : []));
  return <section aria-label={`Service history of copy #${copy.id}`}>
    <strong>Service history</strong>
    <ul className={styles.serviceHistory}>
      {copy.service_events.map(({ id, data, inventory_id }) => <li key={id}>
        <div>
          {data.event_date && <><time>{data.event_date}</time>{" · "}</>}
          <strong>{inventory_id ? names.get(inventory_id) || "Inventory part" : "Whole copy"}</strong>
        </div>
        <ServiceDetails data={data} />
      </li>)}
    </ul>
  </section>;
}

export function ServiceDetails({ data }: { data: OwnedCopyRead["service_events"][number]["data"] }) {
  return <>
    {(data.pre_service_condition || data.symptom) && <div>
      <strong>Pre-service condition</strong> · {[data.pre_service_condition, data.symptom].filter(Boolean).join("\n")}
    </div>}
    {data.work && <div><strong>Work performed</strong> · {data.work}</div>}
    {data.results && <div><strong>Results</strong> · {data.results}</div>}
    {(data.notes || data.history || data.replacement || data.next_check) && <div>
      <strong>Notes</strong> · {[
        data.notes, data.history,
        data.replacement && `Replacement: ${data.replacement}`,
        data.next_check && `Next check: ${data.next_check}`,
      ].filter(Boolean).join("\n")}
    </div>}
  </>;
}
