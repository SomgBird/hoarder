import type { ItemRead } from "@types";
import {
  digitalReleaseFields, digitalReleaseTypeLabel, digitalReleaseTypes, publishedPackageSizeLabel,
} from "@config/digitalRelease";
import type { Row } from "./rows";
import styles from "./ItemView.module.css";

type SharedEdition = Pick<ItemRead, "edition" | "components" | "digital_release">;

export function editionRows({ edition, components, digital_release: digitalRelease }: SharedEdition): Row[] {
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
  if (digitalRelease) {
    const releaseType = digitalReleaseTypes.find(([type]) => type === digitalRelease.release_type);
    if (releaseType) rows.push({ label: digitalReleaseTypeLabel, value: releaseType[1] });
    for (const [key, label] of digitalReleaseFields) {
      const value = digitalRelease[key];
      if (value) rows.push({ label, value: <span className={styles.printedCode}>{value}</span> });
    }
    const packageBytes = digitalRelease.file_bytes;
    if (packageBytes != null) {
      rows.push({ label: publishedPackageSizeLabel, value: `${packageBytes.toLocaleString()} bytes` });
    }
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
          {part.expected_disc?.catalog_id && <div>
            Disc catalog ID <span className={styles.printedCode}>{part.expected_disc.catalog_id}</span>
          </div>}
          {part.expected_disc?.original_version && <div>
            Intended build <span className={styles.printedCode}>{part.expected_disc.original_version}</span>
          </div>}
          {typeof part.expected_disc?.extra_download === "boolean" && <div>
            Download {part.expected_disc.extra_download ? "required" : "not required"}
          </div>}
          {part.expected_disc?.required_accessories && <div>
            Required accessories <span className={styles.printedCode}>{part.expected_disc.required_accessories}</span>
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
