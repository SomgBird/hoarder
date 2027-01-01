import { isDisc } from "@config/partTypes";
import { describePart, inventoryRows } from "@components/OwnedCopies/inventory";
import { discPressingFields } from "@components/OwnedCopies/discPressingFields";
import type { CopyWithPhotosWrite, ItemRead, OwnedCopyRead } from "@types";
import { buildDiscPressing, discPressingChanged, hasDraftPressing, startDiscPressing, type DraftDisc } from "./discPressingDraft";

type Observation = OwnedCopyRead["inventory"][number];

const markingFields = [
  ["label_product_code", "label_product_codes", "Label product code"],
  ["case_stamp", "case_stamps", "Case stamp"],
  ["pcb_revision", "pcb_revisions", "PCB revision"],
  ["panel_position", "panel_positions", "Panel position"],
  ["rom_marking", "rom_markings", "ROM marking"],
  ["flash_marking", "flash_markings", "Flash marking"],
  ["rtc_marking", "rtc_markings", "RTC marking"],
  ["battery_marking", "battery_markings", "Battery cell marking"],
] as const;

function startMarkings(line?: Observation) {
  return markingFields.map(([field, readings, label]) => {
    const saved = line?.[readings] ?? [];
    return { field, label, saved, value: saved[0] ?? "" };
  });
}

export interface DraftLine {
  part?: ItemRead["components"][number];
  id: string;
  state: Observation["state"];
  label: string;
  count: string;
  notes: string;
  recorded: boolean;
  discPressing?: DraftDisc;
  markings: ReturnType<typeof startMarkings>;
  headers?: Observation["gba_headers"];
  gameCode?: string;
  revision?: string;
  saveMemoryReports?: Observation["save_memory_reports"];
  saveMemoryTechnology?: string;
  saveMemorySource?: string;
}

export function startInventory(parts: ItemRead["components"], observations: Observation[]): DraftLine[] {
  return inventoryRows(parts, observations).map(({ part, line }) => ({
    part, id: line?.id ?? crypto.randomUUID(), state: line?.state ?? "unknown",
    label: line?.extra_label ?? "", count: String(line?.quantity_seen ?? ""),
    notes: line?.notes ?? "", recorded: !!line,
    discPressing: (line?.observed_disc || isDisc(part?.kind)) ?
      startDiscPressing(line?.observed_disc) : undefined,
    markings: part ? startMarkings(line) : [],
    headers: line?.gba_headers ?? [],
    gameCode: line?.gba_headers?.[0]?.game_code ?? "",
    revision: String(line?.gba_headers?.[0]?.revision ?? ""),
    saveMemoryReports: line?.save_memory_reports ?? [],
    saveMemoryTechnology: line?.save_memory_reports?.[0]?.technology ?? "",
    saveMemorySource: line?.save_memory_reports?.[0]?.source ?? "",
  }));
}

export function inventoryChanged(rows: DraftLine[], initial: DraftLine[]) {
  return rows.length !== initial.length || rows.some((row, index) => {
    const saved = initial[index];
    return row.id !== saved.id || row.recorded !== saved.recorded || row.state !== saved.state
      || row.count !== saved.count || row.label !== saved.label || row.notes !== saved.notes
      || row.markings.some((mark, i) => mark.value !== saved.markings[i]?.value)
      || row.gameCode !== saved.gameCode || row.revision !== saved.revision
      || row.saveMemoryTechnology !== saved.saveMemoryTechnology || row.saveMemorySource !== saved.saveMemorySource
      || discPressingChanged(row.discPressing, saved.discPressing);
  });
}

export function isRecordedObservation(row: DraftLine) {
  return row.recorded || row.state !== "unknown" || row.notes !== ""
    || row.markings.some((mark) => !!mark.value) || !!row.gameCode || !!row.revision
    || !!row.saveMemoryTechnology || !!row.saveMemorySource || hasDraftPressing(row.discPressing);
}

function markingChanges(row: DraftLine, name: string) {
  const changes: Partial<NonNullable<CopyWithPhotosWrite["inventory"]>[number]> = {};
  for (const { field, label, value, saved } of row.markings) {
    if (value === (saved[0] ?? "")) continue;
    if (value && (row.state === "missing" || row.state === "unknown")) {
      throw new Error(`${name} needs an observed cartridge status before saving ${label}.`);
    }
    if (value && !value.trim()) throw new Error(`Enter a value for ${label} on ${name} or leave it blank.`);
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

function saveMemoryChange(row: DraftLine, name: string) {
  const saved = row.saveMemoryReports?.[0];
  const technology = row.saveMemoryTechnology ?? "";
  const source = row.saveMemorySource ?? "";
  if (technology === (saved?.technology ?? "") && source === (saved?.source ?? "")) return {};
  if (!technology && !source) return { save_memory_report: null };
  if (!technology.trim()) throw new Error(`${name} needs a reported save memory type before saving its source.`);
  if (source && !source.trim()) throw new Error(`Enter a save memory source for ${name} or leave it blank.`);
  if (row.state === "missing" || row.state === "unknown") {
    throw new Error(`${name} needs an observed cartridge status for a save memory report.`);
  }
  return { save_memory_report: { technology, source: source || null } };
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
    const pressing = buildDiscPressing(row.discPressing, name);
    if ((row.state === "missing" || row.state === "unknown") &&
        (discPressingFields.some(([key]) => Boolean(pressing?.[key])) || pressing?.ring_marks?.length)) {
      throw new Error(`${name} needs an observed status before saving disc pressing evidence.`);
    }
    return {
      ...markingChanges(row, name),
      ...headerChange(row, name),
      ...saveMemoryChange(row, name),
      ...(pressing && { observed_disc: pressing }),
      id: row.id, component_id: row.part?.id ?? null, extra_label: row.part ? null : row.label,
      state: row.state, quantity_seen: quantity, notes: row.notes || null,
    };
  });
}
