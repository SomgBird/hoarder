import { CatalogLabel } from "@components/CatalogLabel/CatalogLabel";
import { Button, Checkbox, Input } from "@react95/core";
import { isCartridge, isDisc, partTypes, presetType } from "@config/partTypes";
import { cartridgeSuggestions, expectedCartridgeFields } from "@config/expectedCartridge";
import { useEffect, useId, useRef, useState } from "react";
import { SelectField } from "@components/SelectField/SelectField";
import type { ItemRead, ItemType } from "@types";
import { EditionFields, EditionGroup } from "./EditionFields";
import {
  expectedDiscFields, movePart, type EditionDraft, type PartDraft, type PartIssue,
} from "./editionForm";
import styles from "./PageEditorWorkspace.module.css";

const partFields = [
  ["label", "Part name"], ["kind", "Part type"], ["medium", "Material or format"],
  ["role", "Purpose"], ["printed_code", "Printed code"], ["quantity", "Expected quantity"],
] as const;

function gamePartGuide({ choice, gba }: { choice: string; gba?: boolean }) {
  if (!choice) {
    return "Choose Disc for region and build details or Cartridge for the expected cartridge family.";
  }
  if (isDisc(choice)) {
    return "Record the track layout you read from a disc in Copy Editor → Inventory → Disc pressing.";
  }
  if (isCartridge(choice)) {
    return "Use Printed code for the product code expected on the cartridge label." +
      (gba ? " Record your cartridge’s case stamp, software revision and save memory type in Copy Editor → Inventory." : "");
  }
  return "";
}

interface Props {
  value: EditionDraft;
  onChange: (draft: EditionDraft) => void;
  item?: ItemRead;
  itemType: ItemType | null;
  digitalFormat: boolean;
  gba?: boolean;
  issue?: PartIssue;
}

export function EditionEditor({ value, onChange, item, itemType, digitalFormat, gba, issue }: Props) {
  const isGame = itemType === "game";
  const prefix = useId();
  const { parts } = value;
  const [selected, setSelected] = useState(parts[0]?.id);
  const list = useRef<HTMLSelectElement>(null);
  const index = parts.findIndex((part) => part.id === selected);
  const part = parts[index];
  const customTypes = useRef(new Map<string, string>());
  const types = partTypes(itemType);
  const saved = item?.components?.find((entry) => entry.id === selected);
  const legacy = isGame && saved?.kind.trim().toLowerCase() === "game";
  if (legacy) types.push("Game");
  const choice = part && (part.custom ? "custom" : presetType(types, part.kind) ?? (part.kind ? "custom" : ""));
  const guide = isGame && gamePartGuide({ choice, gba });
  const disc = isGame && choice === "Disc";
  const cartridge = isGame && isCartridge(choice);
  const cartridgeCount = expectedCartridgeFields.filter(([key]) => part?.expected_cartridge?.[key]?.trim()).length;
  const discCount = expectedDiscFields.filter(([key]) => part?.expected_disc?.[key]?.trim()).length
    + Number(part?.expected_disc?.extra_download != null);
  const showDiscFields = disc || discCount > 0;
  const download = part?.expected_disc?.extra_download;
  const copies = (item?.owned_copies ?? []).filter((copy) =>
    copy.inventory?.some((line) => line.component_id === selected));
  const [removed, setRemoved] = useState<{ part: PartDraft; index: number }[]>([]);

  const [lastIssue, setLastIssue] = useState<PartIssue>();
  if (issue !== lastIssue) {
    setLastIssue(issue);
    if (issue) setSelected(parts[issue.index]?.id);
  }
  useEffect(() => {
    if (!issue) return;
    const group = list.current?.closest("details");
    if (group) group.open = true;
    document.getElementById(prefix + issue.field)?.focus();
  }, [issue, prefix]);

  function chooseType(next: string) {
    if (!part.id) return;
    if (choice === "custom") customTypes.current.set(part.id, part.kind);
    const custom = next === "custom";
    const original = saved && presetType(types, saved.kind) === next ? saved.kind : next;
    const kind = custom ? customTypes.current.get(part.id) ?? "" : original;
    changePart({ kind, custom: custom || undefined });
  }

  function addPart() {
    const id = crypto.randomUUID();
    onChange({ ...value, parts: [...parts, { id, label: "", kind: "", quantity: "", optional: false }] });
    setSelected(id);
  }

  function changePart(changes: Partial<PartDraft>) {
    onChange({ ...value, parts: parts.map((entry) => entry.id === selected ? { ...entry, ...changes } : entry) });
  }

  function move(direction: -1 | 1) {
    onChange({ ...value, parts: movePart({ parts, index, direction }) });
    list.current?.focus();
  }

  function removePart() {
    if (!part || copies.length) return;
    setRemoved([...removed, { part, index }]);
    const remaining = parts.filter((entry) => entry.id !== selected);
    onChange({ ...value, parts: remaining });
    setSelected((remaining[index] ?? remaining[index - 1])?.id);
    list.current?.focus();
  }

  function restorePart(entry: (typeof removed)[number]) {
    const next = [...parts];
    next.splice(entry.index, 0, entry.part);
    onChange({ ...value, parts: next });
    setRemoved(removed.filter((saved) => saved !== entry));
    setSelected(entry.part.id);
    list.current?.focus();
  }

  return <>
    <EditionFields value={value} onChange={onChange} itemType={itemType} digitalFormat={digitalFormat} />
    <EditionGroup title="Expected contents" count={parts.length}>
      <p className={styles.partHint}>List what came with this edition. Leave quantity blank if unknown.</p>
      <div className={styles.columns}>
        <div>
          <select ref={list} size={6} className={styles.partsList} aria-label="Expected parts" value={selected ?? ""}
            onChange={(event) => setSelected(event.target.value)}
            onKeyDown={(event) => {
              if (!event.altKey || !["ArrowUp", "ArrowDown"].includes(event.key)) return;
              event.preventDefault();
              move(event.key === "ArrowUp" ? -1 : 1);
            }}>
            {!parts.length && <option value="" disabled>No parts recorded</option>}
            {parts.map((entry, position) => <option key={entry.id} value={entry.id}>
              {position + 1}. {entry.label || "New part"}{entry.quantity && ` × ${entry.quantity}`}{entry.optional && " (optional)"}
            </option>)}
          </select>
          <div className={styles.partActions}>
            <Button type="button" onClick={addPart}>Add part</Button>
            <Button type="button" disabled={index <= 0} onClick={() => move(-1)}>Move up</Button>
            <Button type="button" disabled={!part || index === parts.length - 1} onClick={() => move(1)}>Move down</Button>
            <Button type="button" disabled={!part || copies.length > 0} onClick={removePart}>Remove part</Button>
          </div>
          {copies.length > 0 && <p role="status">Used by {copies.map((copy) => `copy #${copy.id}`).join(", ")}.
            Review those inventories before removing this part.</p>}
          {removed.map((entry) => <Button className={styles.restorePart} type="button" key={entry.part.id}
            onClick={() => restorePart(entry)}>Restore {entry.part.label || "unnamed part"}</Button>)}
        </div>
        {part && <div className={styles.editionFields} key={part.id}>
          {partFields.map(([key, label]) => key === "kind" ? (
            <div key={key} className={styles.partType}>
              <CatalogLabel label={label} htmlFor={prefix + key} required />
              <SelectField id={prefix + key} aria-label={label} value={choice} aria-required="true"
                aria-describedby={guide ? prefix + "guide" : undefined}
                onChange={(event) => chooseType(event.target.value)}>
                <option value="" disabled>Choose a type…</option>
                {types.map((type) => <option key={type} value={type}>{type === "Game" ? "Game (cartridge)" : type}</option>)}
                <option value="custom">Custom…</option>
              </SelectField>
              {guide && <div id={prefix + "guide"}>{guide}</div>}
              {choice === "custom" && <>
                <label htmlFor={prefix + "custom"}>Custom part type *</label>
                <Input id={prefix + "custom"} aria-required="true" value={part.kind}
                  onChange={(event) => changePart({ kind: event.target.value, custom: true })} />
              </>}
              {!!copies.length && isGame && isDisc(saved?.kind) && !disc &&
                <div role="status">Saved disc readings remain visible. Choose Disc to record new readings.</div>}
              {!!copies.length && gba && isCartridge(saved?.kind) && !isCartridge(choice) &&
                <div role="status">Saved cartridge readings remain visible. Choose Cartridge to record new readings.</div>}
            </div>
          ) : key === "printed_code" && (part.printedCodes?.length ?? 0) > 1 ? (
            <div className={styles.field} key={key}>
              <strong>Printed code needs review</strong>
              <ul className={styles.printedCodes}>{part.printedCodes?.map((code) => <li key={code}>{code}</li>)}</ul>
            </div>
          ) : <div className={styles.field} key={key}>
            <CatalogLabel label={label} htmlFor={prefix + key} required={key === "label"} />
            <Input id={prefix + key} aria-label={label} value={part[key] ?? ""}
              autoFocus={key === "label" && !part.label} inputMode={key === "quantity" ? "numeric" : undefined}
              maxLength={key === "printed_code" ? 256 : undefined}
              onChange={(event) => changePart({ [key]: event.target.value })} />
          </div>)}
          {showDiscFields && <details className={styles.partDetails}>
            <summary>Disc details ({discCount} of 6)
              <span>Family, region, catalog ID, intended build, required accessories and required download</span>
            </summary>
            <div className={styles.editionFields}>
              {expectedDiscFields.map(([key, label]) => <div className={styles.field} key={key}>
                <CatalogLabel label={label} htmlFor={prefix + key} />
                <Input id={prefix + key} aria-label={label} value={part.expected_disc?.[key] ?? ""} maxLength={256}
                  onChange={(event) => changePart({ expected_disc: { ...part.expected_disc, [key]: event.target.value } })} />
              </div>)}
              <div className={styles.field}>
                <CatalogLabel label="Required download" htmlFor={prefix + "extra_download"} />
                <SelectField id={prefix + "extra_download"} aria-label="Required download" value={String(download ?? "")}
                  onChange={(event) => {
                    const value = event.target.value;
                    changePart({ expected_disc: { ...part.expected_disc, extra_download: value ? value === "true" : null } });
                  }}>
                  <option value="">Unknown</option>
                  <option value="true">Required</option>
                  <option value="false">Not required</option>
                </SelectField>
              </div>
            </div>
          </details>}
          {showDiscFields && !disc && <div role="status" className={styles.partType}>
            Kept from a previous type. Clear individual fields to remove them.
          </div>}
          {(cartridge || cartridgeCount > 0) && <details className={styles.partDetails}>
            <summary>Cartridge details ({cartridgeCount}) <span>Cartridge family and territory code</span></summary>
            {!cartridge && <p>Choose Cartridge to edit the retained details.</p>}
            <div className={styles.editionFields}>
              {expectedCartridgeFields.map(([key, label]) => {
                const text = part.expected_cartridge?.[key] ?? "";
                const inputId = prefix + key;
                const optionsId = inputId + "-options";
                return (cartridge || text.trim()) && <div className={styles.field} key={key}>
                  <CatalogLabel label={label} htmlFor={inputId} />
                  <Input id={inputId} value={text} readOnly={!cartridge} maxLength={256}
                    list={cartridge ? optionsId : undefined}
                    onChange={(event) => changePart({
                      expected_cartridge: { ...part.expected_cartridge, [key]: event.target.value },
                    })} />
                  {cartridge ? <datalist id={optionsId}>
                    {cartridgeSuggestions[key].map((entry) => <option key={entry} value={entry} />)}
                  </datalist> : <Button type="button" onClick={() => {
                    document.getElementById(prefix + "kind")?.focus();
                    changePart({ expected_cartridge: { ...part.expected_cartridge, [key]: null } });
                  }}>Clear {label.toLowerCase()}</Button>}
                </div>;
              })}
            </div>
          </details>}
          <div className={styles.optionalPart}>
            <Checkbox id={prefix + "optional"} aria-label="Optional part" checked={!!part.optional}
              onChange={(event) => changePart({ optional: event.target.checked })} />
            <CatalogLabel label="Optional part" htmlFor={prefix + "optional"} />
          </div>
        </div>}
      </div>
    </EditionGroup>
  </>;
}
