import { useEffect, useState, type FormEvent } from "react";
import { Button, Fieldset, Frame, TextArea } from "@react95/core";
import { SelectField } from "@components/SelectField/SelectField";
import { completenessLabels } from "@components/OwnedCopies/completeness";
import { Controls3000, FolderSettings, Props as PropertiesIcon, Wangimg130 } from "@react95/icons";
import { PropertyPanel, PropertyTabs } from "@components/PropertyTabs/PropertyTabs";
import { itemService, referenceService } from "@services";
import type { ConditionTypeRead, CopyWithPhotosWrite, ItemRead, OwnedCopyRead } from "@types";
import { CopyPhotos, type DraftPhoto } from "./CopyPhotos";
import { CopyInventory } from "./CopyInventory";
import { CopyServiceEditor } from "./CopyServiceEditor";
import { buildInventory, inventoryChanged, startInventory } from "./inventoryDraft";
import { buildServiceEvents, type DraftServiceEvent } from "./serviceDraft";
import styles from "./CopyEditor.module.css";

const sections = [
  { title: "General", icon: PropertiesIcon }, { title: "Inventory", icon: Controls3000 },
  { title: "Service", icon: FolderSettings }, { title: "Photos", icon: Wangimg130 },
] as const;

export type CopyEditState = "ready" | "dirty" | "busy";

interface Props {
  item: ItemRead;
  copy?: OwnedCopyRead;
  onSaved: (item: ItemRead) => void;
  onCancel: () => void;
  onEditState: (state: CopyEditState) => void;
}

export function CopyForm({ item, copy, onSaved, onCancel, onEditState }: Props) {
  const [active, setActive] = useState<typeof sections[number]["title"]>("General");
  const itemId = item.id;
  const [initialRows] = useState(() => startInventory(item.components ?? [], copy?.inventory ?? []));
  const initial = {
    rows: initialRows,
    grade: String(copy?.condition?.condition_type?.id ?? ""),
    completeness: copy?.completeness ?? null,
    conditionNotes: copy?.condition?.notes ?? "",
    notes: copy?.notes ?? "",
  };
  const [draft, setDraft] = useState(initial);
  const [serviceEvents, setServiceEvents] = useState<DraftServiceEvent[]>([]);
  const [photos, setPhotos] = useState<DraftPhoto[]>(() => (copy?.photos ?? []).map((saved) => ({
    key: String(saved.id), saved, description: saved.description ?? "",
  })));
  const [requestId] = useState(() => crypto.randomUUID());
  const [grades, setGrades] = useState<ConditionTypeRead[] | null>(null);
  const [loadError, setLoadError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [saveError, setSaveError] = useState("");
  const [busy, setBusy] = useState(false);

  function draftState({ values = draft, images = photos, events = serviceEvents } = {}): CopyEditState {
    const samePhotos = images.length === (copy?.photos.length ?? 0)
      && images.every((photo) => photo.saved && photo.description === (photo.saved.description ?? ""));
    const sameInventory = !inventoryChanged(values.rows, initialRows);
    return events.length === 0 && sameInventory && samePhotos && values.grade === initial.grade
      && values.completeness === initial.completeness
      && values.conditionNotes === initial.conditionNotes && values.notes === initial.notes
      ? "ready" : "dirty";
  }

  function change<Key extends keyof typeof draft>(field: Key, value: typeof draft[Key]) {
    const next = { ...draft, [field]: value };
    setDraft(next);
    onEditState(draftState({ values: next }));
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

  async function save(event: FormEvent) {
    event.preventDefault();
    if (busy || !grades) return;
    let inventory: CopyWithPhotosWrite["inventory"];
    try {
      if (inventoryChanged(draft.rows, initialRows)) inventory = buildInventory(draft.rows);
    } catch (error) {
      setActive("Inventory");
      setSaveError(error instanceof Error ? error.message : "Check the inventory.");
      return;
    }
    let appendedEvents: CopyWithPhotosWrite["service_events"];
    try {
      appendedEvents = buildServiceEvents(serviceEvents, draft.rows);
    } catch (error) {
      setActive("Service");
      setSaveError(error instanceof Error ? error.message : "Check the service events.");
      return;
    }
    setBusy(true);
    onEditState("busy");
    setSaveError("");
    const { grade, completeness, conditionNotes, notes } = draft;
    const data = {
      ...(inventory && { inventory }),
      ...(appendedEvents && { service_events: appendedEvents }),
      ...(completeness !== initial.completeness && { completeness }),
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
      let item: ItemRead;
      if (changes.length || uploads.length) {
        item = await itemService.saveCopyWithPhotos(itemId, {
          ...data, request_id: requestId, copy_id: copy?.id, changes,
          descriptions: uploads.map((photo) => photo.description || null),
        }, uploads.map((photo) => photo.file));
      } else if (copy) {
        item = await itemService.updateCopy(itemId, copy.id, data);
      } else {
        item = await itemService.addCopy(itemId, { ...data, request_id: requestId });
      }
      onSaved(item);
    } catch (error) {
      setSaveError(error instanceof Error ? error.message : "Could not save copy.");
      setBusy(false);
      onEditState(draftState());
    }
  }

  const title = copy ? `Edit copy #${copy.id}` : "Add copy";
  return <form onSubmit={save} className={styles.form} aria-label={title}>
    <PropertyTabs prefix="copy" label={title} sections={sections} active={active} onSelect={setActive} focusOnMount />
    <Frame className={styles.sheet} bgColor="$material" boxShadow="$out">
      <PropertyPanel prefix="copy" title="General" active={active} className={styles.panel}>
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
      </PropertyPanel>
      <PropertyPanel prefix="copy" title="Inventory" active={active} className={styles.panel}>
        <CopyInventory rows={draft.rows} serviceEvents={copy?.service_events ?? []} disabled={busy}
          onChange={(rows) => change("rows", rows)} />
      </PropertyPanel>
      <PropertyPanel prefix="copy" title="Service" active={active} className={styles.panel}>
        <CopyServiceEditor item={item} copy={copy} rows={draft.rows} events={serviceEvents} disabled={busy}
          onChange={(events) => {
            setServiceEvents(events);
            onEditState(draftState({ events }));
          }} />
      </PropertyPanel>
      <PropertyPanel prefix="copy" title="Photos" active={active} className={styles.panel}>
        <CopyPhotos photos={photos} disabled={busy} onChange={(next) => {
          setPhotos(next);
          onEditState(draftState({ images: next }));
        }} />
      </PropertyPanel>
    </Frame>
    {!grades && (loadError ? <div role="alert" className={styles.error}>{loadError} <Button type="button" onClick={() => {
      setLoadError(""); setAttempt((value) => value + 1);
    }}>Retry grades</Button></div> : <p role="status" className={styles.error}>Loading condition grades…</p>)}
    {saveError && <p role="alert" className={styles.error}>{saveError}</p>}
    <div className={styles.actions}>
      <Button className={styles.defaultAction} type="submit" disabled={busy || !grades}>{busy ? "Saving…" : "Save copy"}</Button>
      <Button type="button" disabled={busy} onClick={onCancel}>Cancel</Button>
    </div>
  </form>;
}
