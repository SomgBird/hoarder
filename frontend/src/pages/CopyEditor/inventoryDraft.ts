import { describePart, inventoryRows } from "@components/OwnedCopies/inventory";
import type { CopyWithPhotosWrite, ItemRead, OwnedCopyRead } from "@types";

type Observation = OwnedCopyRead["inventory"][number];

export interface DraftLine {
  part?: ItemRead["components"][number];
  id: string;
  state: Observation["state"];
  label: string;
  count: string;
  notes: string;
  recorded: boolean;
  boardRevisions?: string[];
  pcbRevision?: string;
  panelPositions?: string[];
  panelPosition?: string;
  stamps?: string[];
  caseStamp?: string;
  headers?: Observation["gba_headers"];
  gameCode?: string;
  revision?: string;
}

export function startInventory(parts: ItemRead["components"], observations: Observation[]): DraftLine[] {
  return inventoryRows(parts, observations).map(({ part, line }) => ({
    part, id: line?.id ?? crypto.randomUUID(), state: line?.state ?? "unknown",
    label: line?.extra_label ?? "", count: String(line?.quantity_seen ?? ""),
    notes: line?.notes ?? "", recorded: !!line,
    panelPositions: line?.panel_positions ?? [],
    panelPosition: line?.panel_positions?.[0] ?? "",
    boardRevisions: line?.pcb_revisions ?? [],
    pcbRevision: line?.pcb_revisions?.[0] ?? "",
    stamps: line?.case_stamps ?? [],
    caseStamp: line?.case_stamps?.[0] ?? "",
    headers: line?.gba_headers ?? [],
    gameCode: line?.gba_headers?.[0]?.game_code ?? "",
    revision: String(line?.gba_headers?.[0]?.revision ?? ""),
  }));
}

export function inventoryChanged(rows: DraftLine[], initial: DraftLine[]) {
  return rows.length !== initial.length || rows.some((row, index) => {
    const saved = initial[index];
    return row.id !== saved.id || row.recorded !== saved.recorded || row.state !== saved.state
      || row.count !== saved.count || row.label !== saved.label || row.notes !== saved.notes
      || row.pcbRevision !== saved.pcbRevision || row.panelPosition !== saved.panelPosition
      || row.caseStamp !== saved.caseStamp || row.gameCode !== saved.gameCode || row.revision !== saved.revision;
  });
}

export function isRecordedObservation(row: DraftLine) {
  return row.recorded || row.state !== "unknown" || row.notes !== ""
    || !!row.caseStamp || !!row.pcbRevision || !!row.panelPosition || !!row.gameCode || !!row.revision;
}

function markingChanges(row: DraftLine, name: string) {
  const changes: Partial<NonNullable<CopyWithPhotosWrite["inventory"]>[number]> = {};
  const markings = [
    ["case_stamp", "case stamp", row.caseStamp, row.stamps],
    ["pcb_revision", "PCB revision", row.pcbRevision, row.boardRevisions],
    ["panel_position", "panel position", row.panelPosition, row.panelPositions],
  ] as const;
  for (const [field, label, value, saved] of markings) {
    if ((value ?? "") === (saved?.[0] ?? "")) continue;
    if (value && (row.state === "missing" || row.state === "unknown")) {
      throw new Error(`${name} needs an observed cartridge status for a ${label}.`);
    }
    if (value && !value.trim()) throw new Error(`${name} needs a ${label} or a blank field.`);
    changes[field] = value || null;
  }
  return changes;
}

function headerChange(row: DraftLine, name: string) {
  const saved = row.headers?.[0];
  const code = row.gameCode ?? "";
  const revision = row.revision ?? "";
  if (code === (saved?.game_code ?? "") && revision === String(saved?.revision ?? "")) return {};
  if (!code && !revision) return { gba_header: null };
  if (row.state === "missing" || row.state === "unknown") {
    throw new Error(`${name} needs an observed cartridge status for a GBA header.`);
  }
  if (code && (!code.trim() || new TextEncoder().encode(code).length !== 4)) {
    throw new Error(`${name} needs a four-byte GBA game code or a blank field.`);
  }
  if (revision && (!/^\d+$/.test(revision) || Number(revision) > 255)) {
    throw new Error(`${name} needs a whole software revision from 0 to 255 or a blank field.`);
  }
  return { gba_header: { game_code: code || null, revision: revision ? Number(revision) : null } };
}

export function buildInventory(rows: DraftLine[]) {
  return rows.filter(isRecordedObservation).map((row) => {
    const name = row.part ? describePart(row.part) : row.label.trim();
    if (!name) throw new Error("Give each extra a name or remove it.");
    const quantity = row.count === "" ? null : Number(row.count);
    const invalidCount = !/^\d+$/.test(row.count) || !Number.isSafeInteger(quantity);
    if (row.count && (invalidCount || (quantity === 0 && row.state !== "missing"))) {
      throw new Error(`${name} — enter a positive whole count or leave it blank.`);
    }
    const expected = row.part?.quantity;
    if (row.state === "partial" && (!expected || quantity === null || quantity >= expected)) {
      throw new Error(`${name} — enter a partial count below the expected quantity.`);
    }
    if (row.state === "present" && expected && quantity !== null && quantity < expected) {
      throw new Error(`${name} — choose Partial for a short count.`);
    }
    return {
      ...markingChanges(row, name),
      ...headerChange(row, name),
      id: row.id, component_id: row.part?.id ?? null, extra_label: row.part ? null : row.label,
      state: row.state, quantity_seen: quantity, notes: row.notes || null,
    };
  });
}
