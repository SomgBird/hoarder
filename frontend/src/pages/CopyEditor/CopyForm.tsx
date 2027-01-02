import { EditionSelect } from "@components/EditionSelect";
import { useEffect, useRef, useState } from "react";
import { Button, Fieldset, Frame, Input, TextArea } from "@react95/core";
import { ITEM_TYPE } from "@types";
import { SelectField } from "@components/SelectField/SelectField";
import { FirmwareEvidence } from "@components/OwnedCopies/FirmwareEvidence";
import { completenessLabels } from "@components/OwnedCopies/completeness";
import { Controls3000, FolderSettings, Props as PropertiesIcon, Wangimg130 } from "@react95/icons";
import { PropertyPanel, PropertyTabs } from "@components/PropertyTabs/PropertyTabs";
import { itemService, referenceService } from "@services";
import type { ConditionTypeRead, CopyWithPhotosWrite, ItemRead, OwnedCopyRead } from "@types";
import { CopyPhotos, type DraftPhoto } from "./CopyPhotos";
import { CopyInventory } from "./CopyInventory";
import { CopyServiceEditor } from "./CopyServiceEditor";
import { CopyDigitalEditor } from "./CopyDigitalEditor";
import { isGbaPlatform } from "@config/partTypes";
import { buildDigitalCopy, digitalCopyChanged, startDigitalCopy, type DigitalCopyDraft } from "./digitalCopyDraft";
import { buildInventory, inventoryChanged, startInventory, type DraftLine } from "./inventoryDraft";
import { buildServiceEvents, type DraftServiceEvent } from "./serviceDraft";
import { buildTestEvents, MAX_TEST_EVENTS_PER_SAVE, newTestEvent, type DraftTestEvent } from "./testDraft";
import styles from "./CopyEditor.module.css";

const sections = [
  { title: "General", icon: PropertiesIcon }, { title: "Inventory", icon: Controls3000 },
  { title: "Service", label: "Service & tests", icon: FolderSettings }, { title: "Photos", icon: Wangimg130 },
] as const;

export type CopyEditState = "ready" | "dirty" | "busy";

interface Props {
  item: ItemRead;
  parentItem: ItemRead;
  onEditionChange: (id: number) => void;
  copy?: OwnedCopyRead;
  onSaved: (item: ItemRead, keepEditing?: OwnedCopyRead) => void;
  onCancel: () => void;
  onEditState: (state: CopyEditState) => void;
}

function startDraft(item: ItemRead, copy?: OwnedCopyRead) {
  return {
    rows: startInventory(item.components ?? [], copy?.inventory ?? []),
    grade: String(copy?.condition?.condition_type?.id ?? ""),
    firmwareChoice: "",
    firmware: copy?.installed_firmware ?? "",
    serial: copy?.unit_serial ?? "",
    digital: startDigitalCopy(copy),
    completeness: copy?.completeness ?? null,
    conditionNotes: copy?.condition?.notes ?? "",
    notes: copy?.notes ?? "",
  };
}

function savedPhotos(copy?: OwnedCopyRead): DraftPhoto[] {
  return (copy?.photos ?? []).map((saved) => ({
    key: String(saved.id), saved, description: saved.description ?? "", inventoryId: saved.inventory_id ?? undefined,
  }));
}

export function CopyForm({ item, parentItem, onEditionChange, copy, onSaved, onCancel, onEditState }: Props) {
  const [active, setActive] = useState<typeof sections[number]["title"]>("General");
  const form = useRef<HTMLFormElement>(null);
  const itemId = item.id;
  const [initial, setInitial] = useState(() => startDraft(item, copy));
  const [draft, setDraft] = useState(initial);
  const [serviceEvents, setServiceEvents] = useState<DraftServiceEvent[]>([]);
  const [tests, setTests] = useState<DraftTestEvent[]>([]);
  const [photos, setPhotos] = useState(() => savedPhotos(copy));
  const [requestId, setRequestId] = useState(() => crypto.randomUUID());
  const [grades, setGrades] = useState<ConditionTypeRead[] | null>(null);
  const [loadError, setLoadError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [saveError, setSaveError] = useState("");
  const [applied, setApplied] = useState(false);
  const [busy, setBusy] = useState(false);

  function draftState({ values = draft, images = photos, events = serviceEvents, testDrafts = tests } = {}): CopyEditState {
    const samePhotos = images.length === (copy?.photos.length ?? 0)
      && images.every((photo) => photo.saved && photo.description === (photo.saved.description ?? ""));
    const sameInventory = !inventoryChanged(values.rows, initial.rows);
    return events.length === 0 && testDrafts.length === 0 && sameInventory && samePhotos && values.grade === initial.grade
      && values.completeness === initial.completeness
      && values.firmwareChoice === initial.firmwareChoice
      && values.firmware === initial.firmware
      && values.serial === initial.serial
      && !digitalCopyChanged(values.digital, initial.digital)
      && values.conditionNotes === initial.conditionNotes && values.notes === initial.notes
      ? "ready" : "dirty";
  }

  function change<Key extends keyof typeof draft>(field: Key, value: typeof draft[Key]) {
    const next = { ...draft, [field]: value };
    setDraft(next);
    onEditState(draftState({ values: next }));
  }

  function changeDigital<Key extends keyof DigitalCopyDraft>(key: Key, value: DigitalCopyDraft[Key]) {
    change("digital", { ...draft.digital, [key]: value });
  }

  function changeTests(testDrafts: DraftTestEvent[]) {
    setTests(testDrafts);
    onEditState(draftState({ testDrafts }));
  }

  function updateInventory(rows: DraftLine[], clearedId?: string) {
    const keptIds = new Set(rows.map((row) => row.id));
    const images = photos.filter((photo) => photo.saved || !photo.inventoryId
      || (photo.inventoryId !== clearedId && keptIds.has(photo.inventoryId)));
    const values = { ...draft, rows };
    setDraft(values);
    setPhotos(images);
    onEditState(draftState({ values, images }));
  }

  function addInventoryPhotos(inventoryId: string, files: File[]) {
    changePhotos([...photos, ...files.map((file) => ({ key: crypto.randomUUID(), file, inventoryId, description: "" }))]);
  }

  function changePhotos(images: DraftPhoto[]) {
    setPhotos(images);
    onEditState(draftState({ images }));
  }

  useEffect(() => {
    const controller = new AbortController();
    referenceService.conditionTypes(controller.signal).then((choices) => {
      if (!controller.signal.aborted) setGrades(choices);
    }).catch((error) => {
      if (!controller.signal.aborted) setLoadError(error instanceof Error ? error.message : "Could not load condition grades.");
    });
    return () => controller.abort();
  }, [attempt]);

  function showDigitalError(group: HTMLDetailsElement | null, message: string) {
    setActive("General");
    if (group) group.open = true;
    setSaveError(message);
  }

  function showDateError(input: HTMLInputElement) {
    showDigitalError(input.closest("details"), `${input.dataset.digitalLabel} needs a valid date or a blank field.`);
  }

  async function save(action: "apply" | "close") {
    if (busy || !grades) return;
    const invalidDate = form.current?.querySelector<HTMLInputElement>("input[data-digital-label]:invalid");
    if (invalidDate) {
      showDateError(invalidDate);
      return;
    }
    const digital = buildDigitalCopy({ draft: draft.digital, initial: initial.digital });
    if (digital.digital_evidence?.file_report) {
      const scheme = draft.digital.digest_scheme;
      const digest = draft.digital.digest.trim();
      const error = !!scheme.trim() !== !!digest ? "Enter both the digest algorithm and file digest, or clear both."
        : scheme.trim() && !/^[a-zA-Z0-9][a-zA-Z0-9_.+-]*$/.test(scheme) ? "Enter a digest algorithm such as SHA-256." : "";
      if (error) {
        showDigitalError(form.current?.querySelector<HTMLDetailsElement>("[data-digital-evidence]") ?? null, error);
        return;
      }
    }
    if (action === "close" && applied && unchanged) {
      onCancel();
      return;
    }
    let inventory: CopyWithPhotosWrite["inventory"];
    const photoRows = new Set(photos.filter((photo) => photo.file && photo.inventoryId).map((photo) => photo.inventoryId));
    const rows = draft.rows.map((row) => photoRows.has(row.id) ? { ...row, recorded: true } : row);
    try {
      if (inventoryChanged(rows, initial.rows)) inventory = buildInventory(rows);
    } catch (error) {
      setActive("Inventory");
      setSaveError(error instanceof Error ? error.message : "Check the inventory.");
      return;
    }
    let appendedEvents: CopyWithPhotosWrite["service_events"];
    let appendedTests: CopyWithPhotosWrite["test_events"];
    try {
      appendedEvents = buildServiceEvents(serviceEvents, rows);
      appendedTests = buildTestEvents(tests, rows);
    } catch (error) {
      setActive("Service");
      setSaveError(error instanceof Error ? error.message : "Check the service events and test results.");
      return;
    }
    setBusy(true);
    onEditState("busy");
    setSaveError("");
    const { grade, completeness, conditionNotes, notes } = draft;
    const data = {
      ...digital,
      ...(inventory && { inventory }),
      ...(appendedEvents && { service_events: appendedEvents }),
      ...(appendedTests && { test_events: appendedTests }),
      ...(completeness !== initial.completeness && { completeness }),
      ...(draft.firmwareChoice && copy && {
        firmware_resolution: { chosen: draft.firmwareChoice, reviewed: copy.firmware_conflicts },
      }),
      ...(draft.firmware !== initial.firmware && { installed_firmware: draft.firmware.trim() || null }),
      ...(draft.serial !== initial.serial && { unit_serial: draft.serial || null }),
      condition_type_id: grade ? Number(grade) : null, condition_notes: conditionNotes || null, notes: notes || null,
    };
    try {
      const changes: NonNullable<CopyWithPhotosWrite["changes"]> = [];
      const descriptions = new Map(photos.filter((photo) => photo.saved !== undefined)
        .map((photo) => [photo.saved.id, photo.description]));
      for (const saved of copy?.photos ?? []) {
        const description = descriptions.get(saved.id);
        if (description !== (saved.description ?? "")) {
          changes.push({ id: saved.id, file_path: saved.file_path, remove: description === undefined, description: description || null });
        }
      }
      const uploads = photos.filter((photo) => photo.file !== undefined);
      let updated: ItemRead;
      if (changes.length || uploads.length) {
        updated = await itemService.saveCopyWithPhotos(itemId, {
          ...data, request_id: requestId, copy_id: copy?.id, changes,
          descriptions: uploads.map((photo) => photo.description || null),
          ...(uploads.some((photo) => photo.inventoryId) && {
            photo_inventory_ids: uploads.map((photo) => photo.inventoryId ?? null),
          }),
        }, uploads.map((photo) => photo.file));
      } else if (copy) {
        updated = await itemService.updateCopy(itemId, copy.id, data);
      } else {
        updated = await itemService.addCopy(itemId, { ...data, request_id: requestId });
      }
      if (action === "close") {
        onSaved(updated);
        return;
      }
      const matches = updated.owned_copies.filter((entry) => copy
        ? entry.id === copy.id
        : !item.owned_copies.some((previous) => previous.id === entry.id));
      if (matches.length !== 1) {
        onSaved(updated);
        return;
      }
      const saved = matches[0];
      const next = startDraft(updated, saved);
      setInitial(next);
      setDraft(next);
      setPhotos(savedPhotos(saved));
      setServiceEvents([]);
      setTests([]);
      setRequestId(crypto.randomUUID());
      setBusy(false);
      setApplied(true);
      onSaved(updated, saved);
      form.current?.querySelector<HTMLButtonElement>('[role="tab"][aria-selected="true"]')?.focus();
    } catch (error) {
      setSaveError(error instanceof Error ? error.message : "Could not save copy.");
      setBusy(false);
      onEditState(draftState());
    }
  }

  const title = copy ? `Edit copy #${copy.id}` : "Add copy";
  const unchanged = draftState() === "ready";
  const pickingEdition = !copy && !!parentItem.additional_editions?.length;
  return <form ref={form} onSubmit={(event) => {
    event.preventDefault();
    void save("close");
  }} className={styles.form} aria-label={title}>
    <EditionSelect parentItem={parentItem} selected={item.id} onSelect={onEditionChange}
      disabled={!!copy || busy || !unchanged || !!saveError} autoFocus={pickingEdition} />
    {pickingEdition && (!unchanged || saveError) && <span>Cancel this draft to choose another edition.</span>}
    <PropertyTabs prefix="copy" label={title} sections={sections} active={active} onSelect={setActive} focusOnMount={!pickingEdition} />
    <Frame className={styles.sheet} bgColor="$material" boxShadow="$out">
      <PropertyPanel prefix="copy" title="General" active={active} className={styles.panel}>
        {item.item_type.name === ITEM_TYPE.hardware &&
          <Fieldset legend="Hardware unit" className={styles.group} disabled={busy}>
            <label className={styles.privateUnit}>Private serial number
              <Input type="text" autoComplete="off" spellCheck={false} maxLength={256}
                value={draft.serial} onChange={(event) => change("serial", event.target.value)} />
            </label>
            {copy && <FirmwareEvidence copy={copy} />}
            {copy?.firmware_conflicts?.length ?
              <label>Version to keep
                <SelectField value={draft.firmwareChoice} onChange={(event) => change("firmwareChoice", event.target.value)}>
                  <option value="">Leave unresolved</option>
                  {[...new Set(copy.firmware_conflicts.map((entry) => entry.value))].map((version) =>
                    <option key={version} value={version}>{version}</option>)}
                </SelectField>
                <span>Saving keeps the other versions and their sources as disputed evidence.</span>
              </label> :
              <label>Installed firmware
                <TextArea rows={2} maxLength={4096} spellCheck={false} value={draft.firmware}
                  onChange={(event) => change("firmware", event.target.value)} />
              </label>}
          </Fieldset>}
        <Fieldset legend="Condition" className={styles.group} disabled={busy}>
          <label>Condition grade
            <SelectField className={styles.grade} value={draft.grade} disabled={!grades}
              onChange={(event) => change("grade", event.target.value)}>
              <option value="">Ungraded</option>
              {grades?.filter((entry) => entry.name !== "Incomplete")
                .map((entry) => <option key={entry.id} value={entry.id}>{entry.name}</option>)}
            </SelectField>
          </label>
          <label>Completeness
            <SelectField className={styles.grade} value={draft.completeness ?? ""} onChange={(event) => {
              const value = event.target.value;
              change("completeness", value === "complete" || value === "incomplete" ? value : null);
            }}>
              <option value="">Unknown</option>
              <option value="complete">{completenessLabels.complete}</option>
              <option value="incomplete">{completenessLabels.incomplete}</option>
            </SelectField>
          </label>
          <label>Condition notes
            <TextArea rows={2} value={draft.conditionNotes} onChange={(event) => change("conditionNotes", event.target.value)} />
          </label>
        </Fieldset>
        <Fieldset legend="Notes" className={styles.group} disabled={busy}>
          <label>Copy notes
            <TextArea rows={2} value={draft.notes} onChange={(event) => change("notes", event.target.value)} />
          </label>
        </Fieldset>
        {item.item_type.name === ITEM_TYPE.game && <CopyDigitalEditor draft={draft.digital} disabled={busy}
          testLimitReached={tests.length >= MAX_TEST_EVENTS_PER_SAVE} onChange={changeDigital} onInvalidDate={showDateError}
          onOfflineTest={() => {
            setActive("Service");
            changeTests([...tests, { ...newTestEvent(), function: "Offline play" }]);
          }} />}
      </PropertyPanel>
      <PropertyPanel prefix="copy" title="Inventory" active={active} className={styles.panel}>
        <CopyInventory rows={draft.rows} game={item.item_type.name === ITEM_TYPE.game}
          gba={item.details?.type_name === "game" && isGbaPlatform(item.details.game_platform?.name)}
          serviceEvents={copy?.service_events ?? []} testEvents={copy?.test_events ?? []} disabled={busy}
          photos={photos} onChange={updateInventory} onAddPhotos={addInventoryPhotos}
          onRemovePhoto={(key) => changePhotos(photos.filter((photo) => photo.key !== key))} />
      </PropertyPanel>
      <PropertyPanel prefix="copy" title="Service" active={active} className={styles.panel}>
        <CopyServiceEditor item={item} copy={copy} rows={draft.rows} events={serviceEvents} tests={tests}
          disabled={busy}
          onChange={(events) => {
            setServiceEvents(events);
            onEditState(draftState({ events }));
          }}
          onTestsChange={changeTests} />
      </PropertyPanel>
      <PropertyPanel prefix="copy" title="Photos" active={active} className={styles.panel}>
        <CopyPhotos photos={photos} disabled={busy} onChange={changePhotos} />
      </PropertyPanel>
    </Frame>
    {!grades && (loadError ? <div role="alert" className={styles.error}>{loadError} <Button type="button" onClick={() => {
      setLoadError(""); setAttempt((value) => value + 1);
    }}>Retry grades</Button></div> : <p role="status" className={styles.error}>Loading condition grades…</p>)}
    {saveError && <p role="alert" className={styles.error}>{saveError}</p>}
    <div className={styles.actions}>
      {applied && unchanged && <span role="status">Saved</span>}
      <Button className={styles.defaultAction} type="submit" disabled={busy || !grades}>{busy ? "Saving…" : "Save copy"}</Button>
      <Button type="button" disabled={busy || !grades || (!!copy && unchanged)}
        onClick={() => void save("apply")}>Apply</Button>
      <Button type="button" disabled={busy} onClick={onCancel}>Cancel</Button>
    </div>
  </form>;
}
