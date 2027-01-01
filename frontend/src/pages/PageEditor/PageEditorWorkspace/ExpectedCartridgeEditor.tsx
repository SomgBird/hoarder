import { useId } from "react";
import { Button, Input } from "@react95/core";
import { CatalogLabel } from "@components/CatalogLabel/CatalogLabel";
import { SelectField } from "@components/SelectField/SelectField";
import {
  cartridgeClockLabel, cartridgeClockText, cartridgeSuggestions, expectedCartridgeFacts, expectedCartridgeFields,
  type ExpectedCartridge,
} from "@config/expectedCartridge";
import styles from "./PageEditorWorkspace.module.css";

interface Props {
  details?: ExpectedCartridge | null;
  editable: boolean;
  typePickerId: string;
  onChange: (details: ExpectedCartridge) => void;
}

export function ExpectedCartridgeEditor({ details, editable, typePickerId, onChange }: Props) {
  const prefix = useId();
  const count = expectedCartridgeFacts(details).length;
  if (!editable && !count) return null;

  function clearField(key: keyof ExpectedCartridge) {
    document.getElementById(typePickerId)?.focus();
    onChange({ ...details, [key]: null });
  }

  const clock = details?.rtc;
  return <details className={styles.partDetails}>
    <summary>Cartridge details ({count})
      <span>Family, territory, printed revision, board, save technology, clock, sensors and link features</span>
    </summary>
    {!editable && <p>Choose Cartridge to edit the retained details.</p>}
    <div className={styles.editionFields}>
      {expectedCartridgeFields.map(([key, label]) => {
        const value = details?.[key] ?? "";
        if (!editable && !value.trim()) return null;
        const inputId = prefix + key;
        const suggestions = editable ? cartridgeSuggestions[key] : undefined;
        const optionsId = suggestions ? inputId + "-options" : undefined;
        return <div className={styles.field} key={key}>
          <CatalogLabel label={label} htmlFor={inputId} />
          <Input id={inputId} value={value} readOnly={!editable} maxLength={256} list={optionsId}
            onChange={(event) => onChange({ ...details, [key]: event.target.value })} />
          {suggestions && <datalist id={optionsId}>
            {suggestions.map((entry) => <option key={entry} value={entry} />)}
          </datalist>}
          {!editable && <Button type="button" onClick={() => clearField(key)}>Clear {label.toLowerCase()}</Button>}
        </div>;
      })}
      {(editable || clock != null) && <div className={styles.field}>
        <CatalogLabel label={cartridgeClockLabel} htmlFor={prefix + "rtc"} />
        {editable ? <SelectField id={prefix + "rtc"} value={clock == null ? "" : String(clock)}
          onChange={(event) => {
            const choice = event.target.value;
            onChange({ ...details, rtc: choice === "" ? null : choice === "true" });
          }}>
          <option value="">Unknown</option>
          <option value="true">{cartridgeClockText(true)}</option>
          <option value="false">{cartridgeClockText(false)}</option>
        </SelectField> : <>
          <Input id={prefix + "rtc"} value={clock == null ? "" : cartridgeClockText(clock)} readOnly />
          <Button type="button" onClick={() => clearField("rtc")}>Clear real-time clock</Button>
        </>}
      </div>}
    </div>
  </details>;
}
