import { useRef, type MouseEvent } from "react";
import { New16 } from "@react95/icons";
import { Button, Input, TextArea } from "@react95/core";
import { describePart, stateLabels } from "@components/OwnedCopies/inventory";
import { SelectField } from "@components/SelectField/SelectField";
import type { OwnedCopyRead } from "@types";
import { isRecordedObservation, type DraftLine } from "./inventoryDraft";
import styles from "./CopyEditor.module.css";

const states = ["unknown", "present", "missing", "partial", "substituted"] as const;

interface Props {
  rows: DraftLine[];
  gba: boolean;
  serviceEvents: OwnedCopyRead["service_events"];
  testEvents: OwnedCopyRead["test_events"];
  disabled: boolean;
  onChange: (rows: DraftLine[]) => void;
}

export function CopyInventory({ rows, gba, serviceEvents, testEvents, disabled, onChange }: Props) {
  const addButton = useRef<HTMLButtonElement>(null);
  const expected = rows.filter((row) => row.part);
  const checked = expected.filter((row) => row.state !== "unknown").length;
  const extras = rows.length - expected.length;
  const newExtra = useRef("");

  function edit(row: DraftLine, changes: Partial<DraftLine>) {
    onChange(rows.map((entry) => entry === row ? { ...row, ...changes } : entry));
  }

  function addExtra() {
    newExtra.current = crypto.randomUUID();
    onChange([...rows, { id: newExtra.current, state: "extra", label: "", count: "", notes: "", recorded: false }]);
  }

  return <>
    <div className={styles.commands}>
      <strong aria-live="polite">
        {expected.length ? `${checked} of ${expected.length} parts checked` : "No expected parts"}
        {extras > 0 && ` · ${extras} ${extras === 1 ? "extra" : "extras"}`}
      </strong>
      <Button ref={addButton} type="button" disabled={disabled} onClick={addExtra}>
        <New16 aria-hidden="true" />Add extra
      </Button>
    </div>
    <div>{expected.length
      ? "Leave unverified parts unchecked. Missing sets Quantity to zero. Leave it blank if unknown."
      : "Set expected parts in Page Editor under Edition, or add an extra for this copy."}</div>
    {!!rows.length && <div className={styles.inventory}>
      <div className={styles.columns} aria-hidden="true">
        <span>Part</span><span>Status / name</span><span>Quantity</span><span>Part notes</span><span>Action</span>
      </div>
      {rows.map((row) => {
        const fixed = row.state === "unknown" || row.state === "missing";
        const title = row.part ? describePart(row.part) : "Extra";
        return <fieldset key={row.id} disabled={disabled} className={styles.inventoryRow} aria-label={title}>
          <div className={styles.inventoryFields}>
            <div className={styles.partName}>
              <strong>{row.part?.label ?? "Extra"}</strong>
              {row.part && <div>{[row.part.quantity != null && `Expected ${row.part.quantity}`, row.part.optional && "Optional"]
                .filter(Boolean).join(" · ")}</div>}
            </div>
            {row.part ? <label><span>Status</span>
              <SelectField value={row.state} onChange={(event) => {
                const state = states.find((value) => value === event.target.value);
                if (state) edit(row, { state, count: state === "missing" ? "0" : state === "unknown" || fixed ? "" : row.count });
              }}>
                {states.map((state) => <option key={state} value={state}
                  disabled={state === "partial" && (row.part?.quantity ?? 0) < 2}>{stateLabels[state]}</option>)}
              </SelectField>
            </label> : <label><span>Extra name</span>
              <Input type="text" maxLength={4096} value={row.label}
                ref={(input) => {
                  if (input && newExtra.current === row.id) {
                    newExtra.current = "";
                    input.focus();
                  }
                }} onChange={(event) => edit(row, { label: event.target.value })} />
            </label>}
            <label><span>Quantity</span>
              <Input type="text" inputMode="numeric" disabled={fixed} value={row.count}
                onChange={(event) => edit(row, { count: event.target.value })} />
            </label>
            <label><span>Part notes</span>
              <TextArea rows={1} value={row.notes} onChange={(event) => edit(row, { notes: event.target.value })} />
            </label>
            {!row.part ? <Button type="button" onClick={() => {
              onChange(rows.filter((entry) => entry !== row));
              addButton.current?.focus();
            }}>Remove extra</Button> : isRecordedObservation(row) && <Button type="button" onClick={(event: MouseEvent<HTMLButtonElement>) => {
              event.currentTarget.closest("fieldset")?.querySelector("select")?.focus();
              edit(row, {
                recorded: false, state: "unknown", count: "", notes: "",
                caseStamp: "", pcbRevision: "", panelPosition: "", gameCode: "", revision: "",
              });
            }}>Clear observation</Button>}
          </div>
          {gba && row.part && ["cartridge", "game"].includes(row.part.kind.trim().toLowerCase()) &&
            <div className={styles.headerFields}>
              {(row.stamps?.length ?? 0) > 1 ? <p>Multiple case stamps recorded. See copy details.</p> :
                <label>Case stamp
                  <Input type="text" maxLength={256} value={row.caseStamp}
                    onChange={(event) => edit(row, { caseStamp: event.target.value })} />
                </label>}
              {(row.boardRevisions?.length ?? 0) > 1 ? <p>Multiple PCB revisions recorded. See copy details.</p> :
                <label>PCB revision
                  <Input type="text" maxLength={256} value={row.pcbRevision}
                    onChange={(event) => edit(row, { pcbRevision: event.target.value })} />
                </label>}
              {(row.panelPositions?.length ?? 0) > 1 ? <p>Multiple panel positions recorded. See copy details.</p> :
                <label>Panel position
                  <Input type="text" maxLength={256} value={row.panelPosition}
                    onChange={(event) => edit(row, { panelPosition: event.target.value })} />
                </label>}
              {(row.headers?.length ?? 0) > 1 ? <p>Multiple GBA headers recorded. See copy details for all readings.</p> :
                <>
                  <label>GBA game code
                    <Input type="text" value={row.gameCode} onChange={(event) => edit(row, { gameCode: event.target.value })} />
                  </label>
                  <label>Software revision
                    <Input type="text" inputMode="numeric" value={row.revision}
                      onChange={(event) => edit(row, { revision: event.target.value })} />
                  </label>
                </>}
            </div>}
          {(!!row.stamps?.length || !!row.boardRevisions?.length || !!row.panelPositions?.length || !!row.headers?.length) &&
            <p>Removing this observation also removes its cartridge markings and header history.</p>}
          {serviceEvents.some((event) => event.inventory_id === row.id) &&
            <p>Removing this observation and saving also removes its service history.</p>}
          {testEvents.some((event) => event.inventory_id === row.id) &&
            <p>Removing this observation and saving also removes its test history.</p>}
        </fieldset>;
      })}
    </div>}
  </>;
}
