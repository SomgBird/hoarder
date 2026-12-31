import type { ItemRead } from "@types";
import type { Row } from "./rows";
import styles from "./ItemView.module.css";

export function editionRows({ edition, components }: Pick<ItemRead, "edition" | "components">): Row[] {
  const rows: Row[] = [];
  if (edition) {
    rows.push(
      { label: "Edition name", value: edition.edition_label },
      { label: "Series", value: edition.series },
      { label: "Volume", value: edition.volume_label },
      { label: "Printing", value: edition.printing },
      { label: "Variant", value: edition.variant },
      { label: "Packaging", value: edition.packaging },
      { label: "Release as printed", value: edition.release_label },
      { label: "Date detail", value: edition.release_precision === "label" ? "Other wording" : edition.release_precision },
    );
  }
  if (components?.length) {
    rows.push({
      label: "Expected contents",
      value: <ol className={styles.expectedParts}>
        {components.map((part) => <li key={part.id}>
          <strong>{part.label}</strong>{part.quantity === null ? " · Quantity unknown" : ` × ${part.quantity}`}
          {part.optional && " (optional)"}
          <div>{[part.kind, part.medium, part.role].filter(Boolean).join(" · ")}</div>
          {part.expected_disc?.family && <div>Disc family <span className={styles.printedCode}>{part.expected_disc.family}</span></div>}
          {part.expected_disc?.region && <div>Disc region <span className={styles.printedCode}>{part.expected_disc.region}</span></div>}
          {part.expected_disc?.original_version && <div>
            Intended build <span className={styles.printedCode}>{part.expected_disc.original_version}</span>
          </div>}
          {typeof part.expected_disc?.extra_download === "boolean" && <div>
            Download {part.expected_disc.extra_download ? "required" : "not required"}
          </div>}
          {part.printed_codes?.map((code) => <div key={code}>
            Printed code <span className={styles.printedCode}>{code}</span>
          </div>)}
          {(part.printed_codes?.length ?? 0) > 1 && <div>Printed code needs review</div>}
        </li>)}
      </ol>,
    });
  }
  return rows;
}
