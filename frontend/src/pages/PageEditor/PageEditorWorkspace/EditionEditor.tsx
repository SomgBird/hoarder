import { CatalogLabel } from "@components/CatalogLabel/CatalogLabel";
import { Button, Checkbox, Input } from "@react95/core";
import { useId, useRef, useState } from "react";
import { SelectField } from "@components/SelectField/SelectField";
import {
  digitalReleaseFields, digitalReleaseTypeLabel, digitalReleaseTypes, publishedPackageSizeLabel,
} from "@config/digitalRelease";
import type { ItemRead } from "@types";
import { Box } from "./FormControls";
import {
  editionFields, expectedDiscFields, movePart, releasePrecision, type EditionDraft, type PartDraft,
} from "./editionForm";
import styles from "./PageEditorWorkspace.module.css";

const partFields = [
  ["label", "Part name"], ["kind", "Part type"], ["medium", "Material or format"],
  ["role", "Purpose"], ["printed_code", "Printed code"], ["quantity", "Expected quantity"],
] as const;

interface Props {
  value: EditionDraft;
  onChange: (draft: EditionDraft) => void;
  item?: ItemRead;
  isGame: boolean;
}

export function EditionEditor({ value, onChange, item, isGame }: Props) {
  const prefix = useId();
  const { fields, parts, digitalRelease } = value;
  const [selected, setSelected] = useState(parts[0]?.id);
  const list = useRef<HTMLSelectElement>(null);
  const index = parts.findIndex((part) => part.id === selected);
  const part = parts[index];
  const showDiscFields = part && (part.expected_disc || (isGame && part.kind.trim().toLowerCase() === "disc"));
  const download = part?.expected_disc?.extra_download;
  const copies = (item?.owned_copies ?? []).filter((copy) =>
    copy.inventory?.some((line) => line.component_id === selected));
  const [removed, setRemoved] = useState<{ part: PartDraft; index: number }[]>([]);

  function addPart() {
    const id = crypto.randomUUID();
    onChange({ ...value, parts: [...parts, { id, label: "", kind: "", quantity: "", optional: false }] });
    setSelected(id);
  }

  function changePart(changes: Partial<PartDraft>) {
    onChange({ ...value, parts: parts.map((entry) => entry.id === selected ? { ...entry, ...changes } : entry) });
  }

  function move(direction: -1 | 1) {
    onChange({ ...value, parts: movePart({ parts, index, direction }) });
    list.current?.focus();
  }

  function removePart() {
    if (!part || copies.length) return;
    setRemoved([...removed, { part, index }]);
    const remaining = parts.filter((entry) => entry.id !== selected);
    onChange({ ...value, parts: remaining });
    setSelected((remaining[index] ?? remaining[index - 1])?.id);
    list.current?.focus();
  }

  function restorePart(entry: (typeof removed)[number]) {
    const next = [...parts];
    next.splice(entry.index, 0, entry.part);
    onChange({ ...value, parts: next });
    setRemoved(removed.filter((saved) => saved !== entry));
    setSelected(entry.part.id);
    list.current?.focus();
  }

  return <>
    <Box title="Edition details">
      <div className={styles.editionFields}>
        {editionFields.map(([key, label]) => <div key={key} className={styles.field}>
          <CatalogLabel label={label} htmlFor={prefix + key} />
          <Input id={prefix + key} aria-label={label} value={fields[key] ?? ""}
            onChange={(event) => onChange({ ...value, fields: { ...fields, [key]: event.target.value } })} />
        </div>)}
        <div className={styles.field}>
          <CatalogLabel label="Date detail" htmlFor={prefix + "precision"} />
          <SelectField id={prefix + "precision"} aria-label="Date detail" value={fields.release_precision ?? ""}
            onChange={(event) => onChange({ ...value, fields: { ...fields,
              release_precision: releasePrecision.find((option) => option === event.target.value) ?? null,
            } })}>
            <option value="">Unknown</option>
            {releasePrecision.map((option) => <option key={option} value={option}>
              {option === "label" ? "Other wording" : option[0].toUpperCase() + option.slice(1)}
            </option>)}
          </SelectField>
        </div>
      </div>
    </Box>
    {isGame && <Box title="Digital release">
      <div className={styles.editionFields}>
        <div className={styles.field}>
          <CatalogLabel label={digitalReleaseTypeLabel} htmlFor={prefix + "release_type"} />
          <SelectField id={prefix + "release_type"} aria-label={digitalReleaseTypeLabel}
            value={digitalRelease.release_type ?? ""} onChange={(event) => {
              const releaseType = digitalReleaseTypes.find(([type]) => type === event.target.value)?.[0] ?? null;
              onChange({ ...value, digitalRelease: { ...digitalRelease, release_type: releaseType } });
            }}>
            <option value="">Unknown</option>
            {digitalReleaseTypes.map(([type, label]) => <option key={type} value={type}>{label}</option>)}
          </SelectField>
        </div>
        {digitalReleaseFields.map(([key, label]) => <div className={styles.field} key={key}>
          <CatalogLabel label={label} htmlFor={prefix + key} />
          <Input id={prefix + key} aria-label={label} value={digitalRelease[key] ?? ""} maxLength={256}
            onChange={(event) => onChange({ ...value, digitalRelease: { ...digitalRelease, [key]: event.target.value } })} />
        </div>)}
        <div className={styles.field}>
          <CatalogLabel label={`${publishedPackageSizeLabel} (bytes)`} htmlFor={prefix + "file_bytes"} />
          <Input id={prefix + "file_bytes"} inputMode="numeric" value={digitalRelease.file_bytes}
            onChange={(event) => onChange({ ...value, digitalRelease: { ...digitalRelease, file_bytes: event.target.value } })} />
        </div>
      </div>
    </Box>}
    <Box title="Expected contents">
      <p className={styles.partHint}>List what came with this edition. Leave quantity blank if unknown.
        {isGame && " Use Disc as the part type to enter disc details."}</p>
      <div className={styles.columns}>
        <div>
          <select ref={list} size={6} className={styles.partsList} aria-label="Expected parts" value={selected ?? ""}
            onChange={(event) => setSelected(event.target.value)}
            onKeyDown={(event) => {
              if (!event.altKey || !["ArrowUp", "ArrowDown"].includes(event.key)) return;
              event.preventDefault();
              move(event.key === "ArrowUp" ? -1 : 1);
            }}>
            {!parts.length && <option value="" disabled>No parts recorded</option>}
            {parts.map((entry, position) => <option key={entry.id} value={entry.id}>
              {position + 1}. {entry.label || "New part"}{entry.quantity && ` × ${entry.quantity}`}{entry.optional && " (optional)"}
            </option>)}
          </select>
          <div className={styles.partActions}>
            <Button type="button" onClick={addPart}>Add part</Button>
            <Button type="button" disabled={index <= 0} onClick={() => move(-1)}>Move up</Button>
            <Button type="button" disabled={!part || index === parts.length - 1} onClick={() => move(1)}>Move down</Button>
            <Button type="button" disabled={!part || copies.length > 0} onClick={removePart}>Remove part</Button>
          </div>
          {copies.length > 0 && <p role="status">Used by {copies.map((copy) => `copy #${copy.id}`).join(", ")}.
            Review those inventories before removing this part.</p>}
          {removed.map((entry) => <Button className={styles.restorePart} type="button" key={entry.part.id}
            onClick={() => restorePart(entry)}>Restore {entry.part.label || "unnamed part"}</Button>)}
        </div>
        {part && <div className={styles.editionFields} key={part.id}>
          {partFields.map(([key, label]) => key === "printed_code" && (part.printedCodes?.length ?? 0) > 1 ? (
            <div className={styles.field} key={key}>
              <strong>Printed code needs review</strong>
              <ul className={styles.printedCodes}>{part.printedCodes?.map((code) => <li key={code}>{code}</li>)}</ul>
            </div>
          ) : <div className={styles.field} key={key}>
            <CatalogLabel label={label} htmlFor={prefix + key} required={key === "label" || key === "kind"} />
            <Input id={prefix + key} aria-label={label} value={part[key] ?? ""}
              autoFocus={key === "label" && !part.label} inputMode={key === "quantity" ? "numeric" : undefined}
              maxLength={key === "printed_code" ? 256 : undefined}
              onChange={(event) => changePart({ [key]: event.target.value })} />
          </div>)}
          {showDiscFields && expectedDiscFields.map(([key, label]) => <div className={styles.field} key={key}>
            <CatalogLabel label={label} htmlFor={prefix + key} />
            <Input id={prefix + key} aria-label={label} value={part.expected_disc?.[key] ?? ""} maxLength={256}
              onChange={(event) => changePart({ expected_disc: { ...part.expected_disc, [key]: event.target.value } })} />
          </div>)}
          {showDiscFields && <div className={styles.field}>
            <CatalogLabel label="Required download" htmlFor={prefix + "extra_download"} />
            <SelectField id={prefix + "extra_download"} aria-label="Required download" value={String(download ?? "")}
              onChange={(event) => {
                const value = event.target.value;
                changePart({ expected_disc: { ...part.expected_disc, extra_download: value ? value === "true" : null } });
              }}>
              <option value="">Unknown</option>
              <option value="true">Required</option>
              <option value="false">Not required</option>
            </SelectField>
          </div>}
          <div className={styles.optionalPart}>
            <Checkbox id={prefix + "optional"} aria-label="Optional part" checked={!!part.optional}
              onChange={(event) => changePart({ optional: event.target.checked })} />
            <CatalogLabel label="Optional part" htmlFor={prefix + "optional"} />
          </div>
        </div>}
      </div>
    </Box>
  </>;
}
