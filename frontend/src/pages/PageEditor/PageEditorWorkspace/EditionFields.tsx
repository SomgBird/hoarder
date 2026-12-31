import { Input } from "@react95/core";
import { useId, type ReactNode } from "react";
import { CatalogLabel } from "@components/CatalogLabel/CatalogLabel";
import { SelectField } from "@components/SelectField/SelectField";
import {
  digitalGroups, digitalReleaseTypeLabel, digitalReleaseTypes, digitalSuggestions, publishedPackageSizeLabel,
} from "@config/digitalRelease";
import type { ItemType } from "@types";
import { editionFields, releasePrecision, type EditionDraft } from "./editionForm";
import { Box } from "./FormControls";
import styles from "./PageEditorWorkspace.module.css";

interface Props {
  value: EditionDraft;
  onChange: (draft: EditionDraft) => void;
  itemType: ItemType | null;
  digitalFormat: boolean;
}

export function EditionGroup({ title, count, expanded = false, children }: {
  title: string; count: number; expanded?: boolean; children: ReactNode;
}) {
  return <details className={styles.editionGroup} open={expanded}>
    <summary>{title}{count > 0 && <span> ({count})</span>}</summary>
    <div>{children}</div>
  </details>;
}

function filled(values: (string | null | undefined)[]) {
  return values.filter((value) => value?.trim()).length;
}

function primaryFields(itemType: ItemType | null) {
  switch (itemType) {
    case "book":
    case "journal_issue": return ["edition_label", "series", "volume_label"];
    case "hardware":
    case "figurine":
    case "miniature":
    case "lego_set": return ["edition_label", "variant", "packaging"];
    case "board_game": return ["edition_label", "printing", "variant"];
    default: return ["edition_label", "release_label", "series"];
  }
}

export function EditionFields({ value, onChange, itemType, digitalFormat }: Props) {
  const prefix = useId();
  const { fields, digitalRelease } = value;
  const primary = primaryFields(itemType);
  const additional = editionFields.filter(([key]) => !primary.includes(key));
  const count = filled([...additional.map(([key]) => fields[key]), fields.release_precision]);

  function editionInput([key, label]: (typeof editionFields)[number]) {
    return <div key={key} className={styles.field}>
      <CatalogLabel label={label} htmlFor={prefix + key} />
      <Input id={prefix + key} aria-label={label} value={fields[key] ?? ""}
        onChange={(event) => onChange({ ...value, fields: { ...fields, [key]: event.target.value } })} />
    </div>;
  }

  function digitalFields(group: (typeof digitalGroups)[number]) {
    return <div className={styles.editionFields}>
      {group.special === "release_type" && <div className={styles.field}>
        <CatalogLabel label={digitalReleaseTypeLabel} htmlFor={prefix + "release_type"} />
        <SelectField id={prefix + "release_type"} aria-label={digitalReleaseTypeLabel}
          value={digitalRelease.release_type ?? ""} onChange={(event) => {
            const releaseType = digitalReleaseTypes.find(([type]) => type === event.target.value)?.[0] ?? null;
            onChange({ ...value, digitalRelease: { ...digitalRelease, release_type: releaseType } });
          }}>
          <option value="">Unknown</option>
          {digitalReleaseTypes.map(([type, label]) => <option key={type} value={type}>{label}</option>)}
        </SelectField>
      </div>}
      {group.fields.map(([key, label]) => {
        const suggestions = digitalSuggestions[key];
        const list = suggestions ? prefix + key + "-options" : undefined;
        return <div className={styles.field} key={key}>
          <CatalogLabel label={label} htmlFor={prefix + key} />
          <Input id={prefix + key} list={list} aria-label={label} value={digitalRelease[key] ?? ""} maxLength={256}
            onChange={(event) => onChange({ ...value, digitalRelease: { ...digitalRelease, [key]: event.target.value } })} />
          {suggestions && <datalist id={list}>
            {suggestions.map((option) => <option key={option} value={option} />)}
          </datalist>}
        </div>;
      })}
      {group.special === "file_bytes" && <div className={styles.field}>
        <CatalogLabel label={`${publishedPackageSizeLabel} (bytes)`} htmlFor={prefix + "file_bytes"} />
        <Input id={prefix + "file_bytes"} inputMode="numeric" value={digitalRelease.file_bytes}
          onChange={(event) => onChange({ ...value, digitalRelease: { ...digitalRelease, file_bytes: event.target.value } })} />
      </div>}
    </div>;
  }

  return <>
    <Box title="Edition details">
      <div className={styles.editionFields}>
        {editionFields.filter(([key]) => primary.includes(key)).map(editionInput)}
      </div>
      <EditionGroup title="Additional edition details" count={count}>
        <div className={styles.editionFields}>
          {additional.map(editionInput)}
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
      </EditionGroup>
    </Box>
    {itemType === "game" && <EditionGroup title={digitalGroups[0].title} count={filled(Object.values(digitalRelease))}
      expanded={digitalFormat}>
      <p className={styles.partHint}>Use public details from the store or publisher. Keep personal licenses and
        installed versions separate from this edition.</p>
      {digitalFields(digitalGroups[0])}
      {digitalGroups.slice(1).map((group) => {
        const values = group.fields.map(([key]) => digitalRelease[key]);
        if (group.special === "file_bytes") values.push(digitalRelease.file_bytes);
        return <EditionGroup key={group.title} title={group.title} count={filled(values)}>
          {digitalFields(group)}
        </EditionGroup>;
      })}
    </EditionGroup>}
  </>;
}
