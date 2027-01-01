import { useId, useRef } from "react";
import { Button, Input } from "@react95/core";
import { CatalogLabel } from "@components/CatalogLabel/CatalogLabel";
import { discPressingFields, ringKindLabels, type DiscRingMark } from "@components/OwnedCopies/discPressingFields";
import { SelectField } from "@components/SelectField/SelectField";
import { MAX_DISC_RING_MARKS, type DraftDisc } from "./discPressingDraft";
import styles from "./CopyEditor.module.css";

const ringKinds = ["matrix", "mastering", "mould"] as const;

interface Props {
  draft: DraftDisc;
  disabled: boolean;
  onChange: (draft: DraftDisc) => void;
}

export function DiscPressingEditor({ draft, disabled, onChange }: Props) {
  const prefix = useId();
  const addButton = useRef<HTMLButtonElement>(null);
  const newMark = useRef("");
  const count = discPressingFields.filter(([key]) => draft[key].trim()).length
    + draft.ringMarks.filter((mark) => mark.value.trim()).length;

  function editMark(id: string, changes: Partial<DiscRingMark>) {
    onChange({ ...draft, ringMarks: draft.ringMarks.map((mark) => mark.id === id ? { ...mark, ...changes } : mark) });
  }

  return <details className={styles.discPressing}>
    <summary>Disc pressing ({count}) · Label, side, layers, volume ID, build, track layout and ring markings</summary>
    <fieldset disabled={disabled} className={styles.group} aria-label="Disc pressing">
      <div className={styles.headerFields}>
        {discPressingFields.map(([key, label]) => <div key={key}>
          <CatalogLabel label={label} htmlFor={prefix + key} />
          <Input type="text" inputMode={key === "layers" ? "numeric" : undefined} maxLength={key === "layers" ? 16 : 256}
            id={prefix + key} value={draft[key]} onChange={(event) => onChange({ ...draft, [key]: event.target.value })} />
        </div>)}
      </div>
      {draft.ringMarks.map((mark, index) => <fieldset key={mark.id} className={styles.group}>
        <legend>Ring marking {index + 1}</legend>
        <div className={styles.headerFields}>
          <div>
            <label htmlFor={mark.id + "-kind"}>Marking type</label>
            <SelectField id={mark.id + "-kind"} value={mark.kind} ref={(select) => {
              if (select && mark.id === newMark.current) {
                newMark.current = "";
                select.focus();
              }
            }} onChange={(event) => {
              const kind = ringKinds.find((option) => option === event.target.value);
              if (kind) editMark(mark.id, { kind });
            }}>
              {ringKinds.map((kind) => <option key={kind} value={kind}>{ringKindLabels[kind]}</option>)}
            </SelectField>
          </div>
          <div>
            <CatalogLabel label="Ring location" htmlFor={mark.id + "-location"} />
            <Input id={mark.id + "-location"} type="text" maxLength={256} value={mark.location ?? ""}
              onChange={(event) => editMark(mark.id, { location: event.target.value })} />
          </div>
          <div>
            <CatalogLabel label={ringKindLabels[mark.kind]} htmlFor={mark.id + "-code"} />
            <Input id={mark.id + "-code"} type="text" maxLength={256} value={mark.value}
              onChange={(event) => editMark(mark.id, { value: event.target.value })} />
          </div>
        </div>
        <Button type="button" onClick={() => {
          onChange({ ...draft, ringMarks: draft.ringMarks.filter((entry) => entry.id !== mark.id) });
          addButton.current?.focus();
        }}>Remove ring marking</Button>
      </fieldset>)}
      <Button ref={addButton} type="button" disabled={draft.ringMarks.length >= MAX_DISC_RING_MARKS} onClick={() => {
        const id = crypto.randomUUID();
        newMark.current = id;
        onChange({
          ...draft, ringMarks: [...draft.ringMarks, { id, kind: "matrix", location: "", value: "" }],
        });
      }}>Add ring marking</Button>
    </fieldset>
  </details>;
}
