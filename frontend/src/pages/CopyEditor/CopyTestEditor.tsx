import type { RefObject } from "react";
import { Button, Fieldset, Input, TextArea } from "@react95/core";
import { testResultLabels, type TestResult } from "@components/OwnedCopies/testResults";
import { SelectField } from "@components/SelectField/SelectField";
import { CopyEventPart } from "./CopyEventPart";
import { isRecordedObservation, type DraftLine } from "./inventoryDraft";
import type { DraftTestEvent } from "./testDraft";
import styles from "./CopyEditor.module.css";

const results = ["pass", "fail", "intermittent", "untested"] as const satisfies readonly TestResult[];

interface Props {
  addButton: RefObject<HTMLButtonElement | null>;
  rows: DraftLine[];
  tests: DraftTestEvent[];
  disabled: boolean;
  onChange: (tests: DraftTestEvent[]) => void;
}

export function CopyTestEditor({ addButton, rows, tests, disabled, onChange }: Props) {
  const parts = rows.filter(isRecordedObservation);
  return <>
    {tests.map((test, index) => {
      function edit(changes: Partial<DraftTestEvent>) {
        onChange(tests.map((entry) => entry === test ? { ...test, ...changes } : entry));
      }

      return <Fieldset key={test.id} legend={`Test ${index + 1}`} className={styles.group} disabled={disabled}>
        <div className={styles.eventFields}>
          <label>Test date<b aria-hidden="true"> *</b>
            <Input type="date" aria-required="true" value={test.date} onChange={(event) => edit({ date: event.target.value })}
              autoFocus />
          </label>
          <CopyEventPart label="Tested part" parts={parts} inventoryId={test.inventoryId}
            onChange={(inventoryId) => edit({ inventoryId })} />
          <label>Function<b aria-hidden="true"> *</b>
            <Input type="text" aria-required="true" maxLength={4096} value={test.function}
              onChange={(event) => edit({ function: event.target.value })} />
          </label>
          <label>Result<b aria-hidden="true"> *</b>
            <SelectField aria-required="true" value={test.result}
              onChange={(event) => edit({ result: results.find((result) => result === event.target.value) ?? "" })}>
              <option value="">Choose result</option>
              {results.map((result) => <option key={result} value={result}>{testResultLabels[result]}</option>)}
            </SelectField>
          </label>
          <label className={styles.wide}>Notes
            <TextArea rows={2} maxLength={4096} value={test.notes} onChange={(event) => edit({ notes: event.target.value })} />
          </label>
        </div>
        <Button className={styles.removeService} type="button" onClick={() => {
          onChange(tests.filter((entry) => entry !== test));
          addButton.current?.focus();
        }}>Remove draft test</Button>
      </Fieldset>;
    })}
  </>;
}
