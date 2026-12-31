import { useId } from "react";
import { Button, Input, TextArea } from "@react95/core";
import { CatalogLabel } from "@components/CatalogLabel/CatalogLabel";
import { SelectField } from "@components/SelectField/SelectField";
import { digitalCopyLabels, redemptionLabels } from "@components/OwnedCopies/digitalCopyLabels";
import type { DigitalCopyDraft } from "./digitalCopyDraft";
import styles from "./CopyEditor.module.css";

const accessDates = ["access_start", "expiry"] as const;
const evidenceText = ["installed_version", "update_version", "digest_scheme", "digest"] as const;
const redemptionOptions = Object.entries(redemptionLabels);

interface Props {
  draft: DigitalCopyDraft;
  disabled: boolean;
  testLimitReached: boolean;
  onChange: <Key extends keyof DigitalCopyDraft>(key: Key, value: DigitalCopyDraft[Key]) => void;
  onInvalidDate: (input: HTMLInputElement) => void;
  onOfflineTest: () => void;
}

export function CopyDigitalEditor({ draft, disabled, testLimitReached, onChange, onInvalidDate, onOfflineTest }: Props) {
  const fieldId = useId();
  const accessCount = [draft.license, draft.redemption, ...accessDates.map((key) => draft[key])]
    .filter((value) => value?.trim()).length;
  const evidenceCount = [draft.obtained, draft.checks, ...evidenceText.map((key) => draft[key])]
    .filter((value) => value.trim()).length;

  function dateField(key: "obtained" | typeof accessDates[number]) {
    const id = fieldId + key;
    return <div key={key}>
      <CatalogLabel label={digitalCopyLabels[key]} htmlFor={id} />
      <Input id={id} type="date" min="0001-01-01" max="9999-12-31" data-digital-label={digitalCopyLabels[key]}
        value={draft[key]} onChange={(event) => onChange(key, event.target.value)}
        onInvalid={(event) => {
          event.preventDefault();
          onInvalidDate(event.currentTarget);
        }} />
    </div>;
  }

  function textField(key: "license" | typeof evidenceText[number]) {
    const id = fieldId + key;
    return <div key={key}>
      <CatalogLabel label={digitalCopyLabels[key]} htmlFor={id} />
      <Input id={id} type="text" maxLength={key === "digest_scheme" ? 64 : 256} autoComplete="off"
        spellCheck={false} value={draft[key]} onChange={(event) => onChange(key, event.target.value)} />
    </div>;
  }

  return <>
    <details className={`${styles.digitalAccess} ${styles.privateUnit}`}>
      <summary>Digital access{accessCount > 0 && ` (${accessCount})`}</summary>
      <fieldset className={styles.group} disabled={disabled} aria-label="Digital access">
        {textField("license")}
        <div>
          <CatalogLabel label={digitalCopyLabels.redemption} htmlFor={fieldId + "redemption"} />
          <SelectField id={fieldId + "redemption"} value={draft.redemption ?? ""} onChange={(event) => {
            const value = event.target.value;
            onChange("redemption", value === "redeemed" || value === "unredeemed" || value === "not_applicable" ? value : null);
          }}>
            <option value="">Unknown</option>
            {redemptionOptions.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </SelectField>
        </div>
        {accessDates.map(dateField)}
      </fieldset>
    </details>
    <details className={styles.digitalAccess} data-digital-evidence>
      <summary>Digital evidence{evidenceCount > 0 && ` (${evidenceCount})`}</summary>
      <fieldset className={styles.group} disabled={disabled} aria-label="Digital evidence">
        <div className={styles.privateUnit}>{dateField("obtained")}</div>
        {evidenceText.slice(0, 2).map(textField)}
        <div className={styles.privateUnit}>
          <CatalogLabel label={digitalCopyLabels.checks} htmlFor={fieldId + "checks"} />
          <TextArea id={fieldId + "checks"} rows={2} maxLength={4096} value={draft.checks}
            onChange={(event) => onChange("checks", event.target.value)} />
        </div>
        {evidenceText.slice(2).map((key) => <div key={key} className={styles.privateUnit}>{textField(key)}</div>)}
        <Button type="button" disabled={testLimitReached} onClick={onOfflineTest}>Record offline test…</Button>
      </fieldset>
    </details>
  </>;
}
