import { Frame } from "@react95/core";
import { FileText, FolderSettings } from "@react95/icons";
import { ServiceDetails } from "@components/OwnedCopies/CopyServiceHistory";
import { TestDetails } from "@components/OwnedCopies/CopyTestHistory";
import { inventoryRows } from "@components/OwnedCopies/inventory";
import { testResultLabels } from "@components/OwnedCopies/testResults";
import type { ItemRead, OwnedCopyRead } from "@types";
import styles from "./CopyEditor.module.css";

export function CopyHistoryLog({ item, copy }: { item: ItemRead; copy?: OwnedCopyRead }) {
  const names = new Map(inventoryRows(item.components ?? [], copy?.inventory ?? []).flatMap(({ part, line }) =>
    line ? [[line.id, part?.label ?? line.extra_label] as const] : []));
  const entries = [
    ...(copy?.service_events ?? []).map(({ id, inventory_id, data }) => ({
      id, inventory_id, date: data.event_date, kind: "Service", description: data.work,
      details: <ServiceDetails data={data} />,
    })),
    ...(copy?.test_events ?? []).map(({ id, inventory_id, data }) => ({
      id, inventory_id, date: data.event_date, kind: "Test",
      description: [data.function, data.result && testResultLabels[data.result]].filter(Boolean).join(" · "),
      details: <TestDetails data={data} />,
    })),
  ].sort((left, right) => (right.date ?? "").localeCompare(left.date ?? ""));

  return <section aria-label="Saved history">
    <div className={styles.sectionTitle}>
      <strong>Saved history ({entries.length})</strong>
      {!!entries.length && <span>Newest first</span>}
    </div>
    <Frame className={styles.history} bgColor="$inputBackground" boxShadow="$in">
      {!entries.length && <div className={styles.emptyHistory}>
        <FolderSettings variant="32x32_4" aria-hidden="true" />
        <div><strong>No service or tests recorded</strong>
          <div>Add work or a test for the whole copy. To choose a part, record it in Inventory first.</div>
        </div>
      </div>}
      {entries.map(({ id, inventory_id, date, kind, description, details }) => {
        const Icon = kind === "Service" ? FolderSettings : FileText;
        const target = inventory_id ? names.get(inventory_id) || "Inventory part" : "Whole copy";
        return <details key={kind + id}>
          <summary>
            <span className={styles.summaryRow}>
              <time>{date || "Undated"}</time>
              <strong><Icon variant="16x16_4" aria-hidden="true" />{kind}</strong>
              <span>{target}</span>
              <span>{description}</span>
            </span>
          </summary>
          <div className={styles.entryDetails}><strong>{target}</strong>{details}</div>
        </details>;
      })}
    </Frame>
  </section>;
}
