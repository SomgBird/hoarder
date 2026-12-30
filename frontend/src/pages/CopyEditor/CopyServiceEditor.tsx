import { useRef } from "react";
import { Button, Fieldset, Input, TextArea } from "@react95/core";
import type { ItemRead, OwnedCopyRead } from "@types";
import { FolderSettings, FileText } from "@react95/icons";
import { CopyHistoryLog } from "./CopyHistoryLog";
import { CopyTestEditor } from "./CopyTestEditor";
import { MAX_TEST_EVENTS_PER_SAVE, newTestEvent, type DraftTestEvent } from "./testDraft";
import { CopyEventPart } from "./CopyEventPart";
import { isRecordedObservation, type DraftLine } from "./inventoryDraft";
import { MAX_SERVICE_EVENTS_PER_SAVE, newServiceEvent, optionalServiceFields, type DraftServiceEvent } from "./serviceDraft";
import styles from "./CopyEditor.module.css";

interface Props {
  item: ItemRead;
  copy?: OwnedCopyRead;
  rows: DraftLine[];
  events: DraftServiceEvent[];
  tests: DraftTestEvent[];
  onTestsChange: (tests: DraftTestEvent[]) => void;
  disabled: boolean;
  onChange: (events: DraftServiceEvent[]) => void;
}

export function CopyServiceEditor({ item, copy, rows, events, tests, onTestsChange, disabled, onChange }: Props) {
  const parts = rows.filter(isRecordedObservation);
  const addButton = useRef<HTMLButtonElement>(null);
  const testButton = useRef<HTMLButtonElement>(null);
  const draftCount = events.length + tests.length;

  return <>
    <div className={styles.commands}>
      <Button ref={addButton} type="button" disabled={disabled || events.length >= MAX_SERVICE_EVENTS_PER_SAVE}
        onClick={() => onChange([...events, newServiceEvent()])}>
        <FolderSettings variant="16x16_4" aria-hidden="true" />Add service event
      </Button>
      <Button ref={testButton} type="button" disabled={disabled || tests.length >= MAX_TEST_EVENTS_PER_SAVE}
        onClick={() => onTestsChange([...tests, newTestEvent()])}>
        <FileText variant="16x16_4" aria-hidden="true" />Add test result
      </Button>
    </div>
    {draftCount > 0 && <div className={styles.sectionTitle}>
      <strong>Unsaved entries ({draftCount})</strong><span>* Required</span>
    </div>}
    {events.map((event, index) => {
      function edit(changes: Partial<DraftServiceEvent>) {
        onChange(events.map((entry) => entry === event ? { ...event, ...changes } : entry));
      }

      return <Fieldset key={event.id} legend={`Service event ${index + 1}`} className={styles.group} disabled={disabled}>
        <div className={styles.eventFields}>
          <label>Service date<b aria-hidden="true"> *</b>
            <Input type="date" aria-required="true" value={event.date} onChange={(change) => edit({ date: change.target.value })}
              autoFocus />
          </label>
          <CopyEventPart label="Serviced part" parts={parts} inventoryId={event.inventoryId}
            onChange={(inventoryId) => edit({ inventoryId })} />
          <label>Pre-service condition
            <TextArea rows={2} maxLength={4096} value={event.pre_service_condition}
              onChange={(change) => edit({ pre_service_condition: change.target.value })} />
          </label>
          <label>Work performed<b aria-hidden="true"> *</b>
            <TextArea rows={2} aria-required="true" maxLength={4096} value={event.work}
              onChange={(change) => edit({ work: change.target.value })} />
          </label>
          {optionalServiceFields.filter(({ key }) => key !== "pre_service_condition").map(({ key, label }) => <label key={key}>{label}
            <TextArea rows={2} maxLength={4096} value={event[key]} onChange={(change) => edit({ [key]: change.target.value })} />
          </label>)}
        </div>
        <Button className={styles.removeService} type="button" onClick={() => {
          onChange(events.filter((entry) => entry !== event));
          addButton.current?.focus();
        }}>Remove draft event</Button>
      </Fieldset>;
    })}
    <CopyTestEditor addButton={testButton} rows={rows} tests={tests} disabled={disabled} onChange={onTestsChange} />
    <CopyHistoryLog item={item} copy={copy} />
  </>;
}
