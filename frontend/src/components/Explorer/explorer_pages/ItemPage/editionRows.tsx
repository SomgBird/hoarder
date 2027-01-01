import type { ItemRead } from "@types";
import { CatalogLabel } from "@components/CatalogLabel/CatalogLabel";
import { expectedCartridgeFacts } from "@config/expectedCartridge";
import {
  digitalGroups, digitalReleaseTypeLabel, digitalReleaseTypes, publishedPackageSizeLabel,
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
    for (const group of digitalGroups) {
      const details: Row[] = [];
      if (group.special === "release_type") {
        const releaseType = digitalReleaseTypes.find(([type]) => type === digitalRelease.release_type);
        if (releaseType) details.push({ label: digitalReleaseTypeLabel, value: releaseType[1] });
      }
      for (const [key, label] of group.fields) {
        const value = digitalRelease[key];
        if (value) details.push({ label, value: <span className={styles.printedCode}>{value}</span> });
      }
      if (group.special === "file_bytes" && digitalRelease.file_bytes != null) {
        details.push({ label: publishedPackageSizeLabel, value: `${digitalRelease.file_bytes.toLocaleString()} bytes` });
      }
      if (details.length) {
        details[0].heading = group.title;
        rows.push(...details);
      }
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
          {expectedCartridgeFacts(part.expected_cartridge).map(({ key, label, value }) => <div key={key}>
            <CatalogLabel label={label} /> <span className={styles.printedCode}>{value}</span>
          </div>)}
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
