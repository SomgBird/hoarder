import { describePart } from "@components/OwnedCopies/inventory";
import { SelectField } from "@components/SelectField/SelectField";
import type { DraftLine } from "./inventoryDraft";
import styles from "./CopyEditor.module.css";

interface Props {
  label: string;
  parts: DraftLine[];
  inventoryId: string;
  onChange: (id: string) => void;
}

export function CopyEventPart({ label, parts, inventoryId, onChange }: Props) {
  const isUnavailable = inventoryId !== "" && !parts.some((part) => part.id === inventoryId);
  return <label>{label}
    <SelectField className={styles.servicedPart} value={inventoryId} onChange={(event) => onChange(event.target.value)}>
      <option value="">Whole copy</option>
      {isUnavailable && <option value={inventoryId} disabled>Part no longer recorded</option>}
      {parts.map((row) => <option key={row.id} value={row.id}>
        {row.part ? describePart(row.part) : row.label.trim() || "Unnamed extra"}
      </option>)}
    </SelectField>
  </label>;
}
