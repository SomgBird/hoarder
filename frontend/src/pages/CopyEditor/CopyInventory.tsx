import { Button, Fieldset, Input, TextArea } from "@react95/core";
import { describePart, stateLabels } from "@components/OwnedCopies/inventory";
import { SelectField } from "@components/SelectField/SelectField";
import type { OwnedCopyRead } from "@types";
import type { DraftLine } from "./inventoryDraft";
import styles from "./CopyEditor.module.css";

const states = ["unknown", "present", "missing", "partial", "substituted"] as const;

interface Props {
  rows: DraftLine[];
  serviceEvents: OwnedCopyRead["service_events"];
  disabled: boolean;
  onChange: (rows: DraftLine[]) => void;
}

export function CopyInventory({ rows, serviceEvents, disabled, onChange }: Props) {
  function edit(row: DraftLine, changes: Partial<DraftLine>) {
    onChange(rows.map((entry) => entry === row ? { ...row, ...changes } : entry));
  }

  function addExtra() {
    onChange([...rows, { id: crypto.randomUUID(), state: "extra", label: "", count: "", notes: "", recorded: false }]);
  }

  return <>
    <div>{rows.some((row) => row.part)
      ? "Leave unverified parts unchecked. Choose Missing to record zero. A blank count means unknown."
      : "No expected parts. Set them in Page Editor under Edition, or add an extra for this copy."}</div>
    {rows.map((row) => {
      const fixed = row.state === "unknown" || row.state === "missing";
      return <Fieldset key={row.id} disabled={disabled} className={styles.group}
        legend={row.part ? describePart(row.part) : "Extra"}>
        <div className={styles.inventoryFields}>
          {row.part ? <label>Status
            <SelectField value={row.state} onChange={(event) => {
              const state = states.find((value) => value === event.target.value);
              if (state) edit(row, { state, count: state === "missing" ? "0" : state === "unknown" || fixed ? "" : row.count });
            }}>
              {states.map((state) => <option key={state} value={state}
                disabled={state === "partial" && (row.part?.quantity ?? 0) < 2}>{stateLabels[state]}</option>)}
            </SelectField>
          </label> : <label>Extra name
            <Input type="text" maxLength={4096} value={row.label} onChange={(event) => edit(row, { label: event.target.value })} />
          </label>}
          <label>Count seen
            <Input type="text" inputMode="numeric" disabled={fixed} value={row.count}
              onChange={(event) => edit(row, { count: event.target.value })} />
          </label>
          <label>Part notes
            <TextArea rows={2} value={row.notes} onChange={(event) => edit(row, { notes: event.target.value })} />
          </label>
        </div>
        {serviceEvents.some((event) => event.inventory_id === row.id) &&
          <p>Removing this observation and saving also removes its service history.</p>}
        {!row.part && <Button type="button" onClick={() => onChange(rows.filter((entry) => entry !== row))}>Remove extra</Button>}
        {row.part && (row.recorded || row.state !== "unknown" || row.notes) &&
          <Button type="button" onClick={() => edit(row, { recorded: false, state: "unknown", count: "", notes: "" })}>
            Clear observation
          </Button>}
      </Fieldset>;
    })}
    <div><Button type="button" disabled={disabled} onClick={addExtra}>Add extra</Button></div>
  </>;
}
