import { useRef } from "react";
import { Button, Fieldset, Input, TextArea } from "@react95/core";
import { describePart } from "@components/OwnedCopies/inventory";
import { CopyServiceHistory } from "@components/OwnedCopies/CopyServiceHistory";
import { SelectField } from "@components/SelectField/SelectField";
import type { ItemRead, OwnedCopyRead } from "@types";
import { isRecordedObservation, type DraftLine } from "./inventoryDraft";
import { MAX_SERVICE_EVENTS_PER_SAVE, newServiceEvent, optionalServiceFields, type DraftServiceEvent } from "./serviceDraft";
import styles from "./CopyEditor.module.css";

interface Props {
  item: ItemRead;
  copy?: OwnedCopyRead;
  rows: DraftLine[];
  events: DraftServiceEvent[];
  disabled: boolean;
  onChange: (events: DraftServiceEvent[]) => void;
}

export function CopyServiceEditor({ item, copy, rows, events, disabled, onChange }: Props) {
  const parts = rows.filter(isRecordedObservation);
  const focusEvent = useRef("");
  const addButton = useRef<HTMLButtonElement>(null);

  function addEvent() {
    const event = newServiceEvent();
    focusEvent.current = event.id;
    onChange([...events, event]);
  }

  return <>
    {copy && <CopyServiceHistory item={item} copy={copy} />}
    <div>Record dated work on the whole copy or on a part recorded in Inventory.</div>
    {events.map((event, index) => {
      function edit(changes: Partial<DraftServiceEvent>) {
        onChange(events.map((entry) => entry === event ? { ...event, ...changes } : entry));
      }

      const isUnavailable = event.inventoryId !== "" && !parts.some((part) => part.id === event.inventoryId);
      return <Fieldset key={event.id} legend={`Service event ${index + 1}`} className={styles.group} disabled={disabled}>
        <label>Service date
          <Input type="date" aria-required="true" value={event.date} onChange={(change) => edit({ date: change.target.value })}
            ref={(input) => {
              if (input && focusEvent.current === event.id) {
                focusEvent.current = "";
                input.focus();
              }
            }} />
        </label>
        <label>Serviced part
          <SelectField className={styles.servicedPart} value={event.inventoryId}
            onChange={(change) => edit({ inventoryId: change.target.value })}>
            <option value="">Whole copy</option>
            {isUnavailable && <option value={event.inventoryId} disabled>Part no longer recorded</option>}
            {parts.map((row) => <option key={row.id} value={row.id}>
              {row.part ? describePart(row.part) : row.label.trim() || "Unnamed extra"}
            </option>)}
          </SelectField>
        </label>
        <label>Pre-service condition
          <TextArea rows={2} maxLength={4096} value={event.pre_service_condition}
            onChange={(change) => edit({ pre_service_condition: change.target.value })} />
        </label>
        <label>Work performed
          <TextArea rows={2} aria-required="true" maxLength={4096} value={event.work}
            onChange={(change) => edit({ work: change.target.value })} />
        </label>
        {optionalServiceFields.filter(({ key }) => key !== "pre_service_condition").map(({ key, label }) => <label key={key}>{label}
          <TextArea rows={2} maxLength={4096} value={event[key]} onChange={(change) => edit({ [key]: change.target.value })} />
        </label>)}
        <Button className={styles.removeService} type="button" onClick={() => {
          onChange(events.filter((entry) => entry !== event));
          addButton.current?.focus();
        }}>Remove draft event</Button>
      </Fieldset>;
    })}
    <div><Button ref={addButton} type="button" disabled={disabled || events.length >= MAX_SERVICE_EVENTS_PER_SAVE}
      onClick={addEvent}>Add service event</Button></div>
  </>;
}
