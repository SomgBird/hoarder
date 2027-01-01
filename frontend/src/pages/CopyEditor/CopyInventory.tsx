import { useRef, type MouseEvent } from "react";
import { New16 } from "@react95/icons";
import { Button, Input, TextArea } from "@react95/core";
import { CatalogLabel } from "@components/CatalogLabel/CatalogLabel";
import { isCartridge, isDisc } from "@config/partTypes";
import { expectedCartridgeFacts } from "@config/expectedCartridge";
import { describePart, stateLabels } from "@components/OwnedCopies/inventory";
import { SelectField } from "@components/SelectField/SelectField";
import type { OwnedCopyRead } from "@types";
import { isRecordedObservation, type DraftLine } from "./inventoryDraft";
import type { DraftPhoto } from "./CopyPhotos";
import { InventoryRowPhotos } from "./InventoryRowPhotos";
import { DiscPressingEditor } from "./DiscPressingEditor";
import { startDiscPressing } from "./discPressingDraft";
import styles from "./CopyEditor.module.css";

const states = ["unknown", "present", "missing", "partial", "substituted"] as const;

interface Props {
  rows: DraftLine[];
  gba: boolean;
  game: boolean;
  serviceEvents: OwnedCopyRead["service_events"];
  testEvents: OwnedCopyRead["test_events"];
  disabled: boolean;
  photos: DraftPhoto[];
  onChange: (rows: DraftLine[], clearedId?: string) => void;
  onAddPhotos: (inventoryId: string, files: File[]) => void;
  onRemovePhoto: (key: string) => void;
}

export function CopyInventory({ rows, gba, game, serviceEvents, testEvents, disabled, photos, onChange,
  onAddPhotos, onRemovePhoto }: Props) {
  const addButton = useRef<HTMLButtonElement>(null);
  const expected = rows.filter((row) => row.part);
  const checked = expected.filter((row) => row.state !== "unknown").length;
  const extras = rows.length - expected.length;
  const newExtra = useRef("");

  function edit(row: DraftLine, changes: Partial<DraftLine>, clearedId?: string) {
    onChange(rows.map((entry) => entry === row ? { ...row, ...changes } : entry), clearedId);
  }

  function addExtra() {
    newExtra.current = crypto.randomUUID();
    onChange([...rows, { id: newExtra.current, state: "extra", label: "", count: "", notes: "", markings: [], recorded: false }]);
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
    {game && expected.some((row) => isDisc(row.part?.kind)) &&
      <p>Use Disc pressing for each disc you inspect. Edit expected disc details in Page Editor → Edition.</p>}
    {gba && expected.some((row) => isCartridge(row.part?.kind)) &&
      <p>Open GBA cartridge details to record markings, the software header or save memory.</p>}
    {!!rows.length && <div className={styles.inventory}>
      <div className={styles.columns} aria-hidden="true">
        <span>Part</span><span>Status / name</span><span>Quantity</span><span>Part notes</span><span>Action</span>
      </div>
      {rows.map((row) => {
        const fixed = row.state === "unknown" || row.state === "missing";
        const title = row.part ? describePart(row.part) : "Extra";
        const cartridge = isCartridge(row.part?.kind);
        const isGameCartridge = (game || gba) && cartridge;
        const isGbaCartridge = gba && cartridge;
        const expectedFacts = expectedCartridgeFacts(row.part?.expected_cartridge);
        const isGameDisc = game && isDisc(row.part?.kind);
        const hasCartridge = row.markings.some((mark) => mark.saved.length > 0) || !!row.headers?.length ||
          !!row.saveMemoryReports?.length;
        const cartridgeCount = [...row.markings.map((mark) => mark.value), row.gameCode, row.revision,
          row.saveMemoryTechnology, row.saveMemorySource].filter((value) => value?.trim()).length;
        const recorded = isRecordedObservation(row);
        const rowPhotos = photos.filter((photo) => photo.inventoryId === row.id && (recorded || photo.file));
        return <fieldset key={row.id} disabled={disabled} className={styles.inventoryRow} aria-label={title}>
          <div className={styles.inventoryFields}>
            <div className={styles.partName}>
              <strong>{row.part?.label ?? "Extra"}</strong>
              {row.part && <div>{[row.part.quantity != null && `Expected ${row.part.quantity}`, row.part.optional && "Optional"]
                .filter(Boolean).join(" · ")}</div>}
              {isGameCartridge && row.part?.printed_codes?.map((code) => <div key={code}>
                Expected printed code <span className={styles.printedCode}>{code}</span>
              </div>)}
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
            }}>Remove extra</Button> : (recorded || rowPhotos.length > 0) && <Button type="button" onClick={(event: MouseEvent<HTMLButtonElement>) => {
              event.currentTarget.closest("fieldset")?.querySelector("select")?.focus();
              edit(row, {
                recorded: false, state: "unknown", count: "", notes: "",
                discPressing: row.discPressing ? { ...startDiscPressing(), saved: row.discPressing.saved } : undefined,
                markings: row.markings.map((mark) => ({ ...mark, value: "" })), gameCode: "", revision: "",
                saveMemoryTechnology: "", saveMemorySource: "",
              }, row.id);
            }}>Clear observation</Button>}
          </div>
          <InventoryRowPhotos title={row.part?.label || row.label.trim() || title} photos={rowPhotos}
            onAdd={(files) => onAddPhotos(row.id, files)} onRemove={onRemovePhoto} />
          {expectedFacts.length > 0 && <details className={styles.discPressing}>
            <summary>Expected cartridge details ({expectedFacts.length})</summary>
            {expectedFacts.map(({ key, label, value }) => <div key={key}>
              <CatalogLabel label={label} /> <span className={styles.printedCode}>{value}</span>
            </div>)}
          </details>}
          {fixed && (isGameDisc || isGbaCartridge) && <p>To enter readings, choose Present, Substituted or Partial when available.</p>}
          {!isGameDisc && row.discPressing?.saved && <p>Saved readings are read-only until the part type is Disc.</p>}
          {row.discPressing && (isGameDisc || row.discPressing.saved) && <DiscPressingEditor
            draft={row.discPressing} disabled={fixed || !isGameDisc}
            onChange={(discPressing) => edit(row, { discPressing })} />}
          {(isGbaCartridge || hasCartridge) && <details className={styles.discPressing}>
            <summary>GBA cartridge details ({cartridgeCount}) · Markings, header and save memory</summary>
            {!isGbaCartridge && <p>Saved readings are read-only. Check the primary platform and part type in Page Editor.</p>}
            <fieldset className={styles.group} disabled={fixed || !isGbaCartridge}>
              <div className={styles.headerFields}>
                {row.markings.map((mark) => mark.saved.length > 1
                  ? <p key={mark.field}>Multiple readings for {mark.label}. See copy details.</p>
                  : <label key={mark.field}>{mark.label}
                    <Input type="text" maxLength={256} value={mark.value} onChange={(event) => edit(row, {
                      markings: row.markings.map((entry) => entry === mark ? { ...entry, value: event.target.value } : entry),
                    })} />
                  </label>)}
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
                {(row.saveMemoryReports?.length ?? 0) > 1 ? <p>Multiple save memory reports. See copy details.</p> : <>
                  <label>Reported save memory type
                    <Input type="text" maxLength={256} value={row.saveMemoryTechnology}
                      onChange={(event) => edit(row, { saveMemoryTechnology: event.target.value })} />
                  </label>
                  <label>Save memory source
                    <Input type="text" maxLength={256} value={row.saveMemorySource}
                      onChange={(event) => edit(row, { saveMemorySource: event.target.value })} />
                  </label>
                </>}
              </div>
            </fieldset>
          </details>}
          {hasCartridge && <p>Removing this observation also removes its cartridge evidence.</p>}
          {row.discPressing?.saved && <p>Removing this observation also removes its disc pressing evidence.</p>}
          {serviceEvents.some((event) => event.inventory_id === row.id) &&
            <p>Removing this observation and saving also removes its service history.</p>}
          {testEvents.some((event) => event.inventory_id === row.id) &&
            <p>Removing this observation and saving also removes its test history.</p>}
          {rowPhotos.some((photo) => photo.saved) &&
            <p>Removing this observation moves its saved photos to the copy’s general photos.</p>}
        </fieldset>;
      })}
    </div>}
  </>;
}
