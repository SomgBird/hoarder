import { describePart, inventoryRows } from "@components/OwnedCopies/inventory";
import type { ItemRead, OwnedCopyRead } from "@types";

type Observation = OwnedCopyRead["inventory"][number];

export interface DraftLine {
  part?: ItemRead["components"][number];
  id: string;
  state: Observation["state"];
  label: string;
  count: string;
  notes: string;
  recorded: boolean;
}

export function startInventory(parts: ItemRead["components"], observations: Observation[]): DraftLine[] {
  return inventoryRows(parts, observations).map(({ part, line }) => ({
    part, id: line?.id ?? crypto.randomUUID(), state: line?.state ?? "unknown",
    label: line?.extra_label ?? "", count: String(line?.quantity_seen ?? ""),
    notes: line?.notes ?? "", recorded: !!line,
  }));
}

export function inventoryChanged(rows: DraftLine[], initial: DraftLine[]) {
  return rows.length !== initial.length || rows.some((row, index) => {
    const saved = initial[index];
    return row.id !== saved.id || row.recorded !== saved.recorded || row.state !== saved.state
      || row.count !== saved.count || row.label !== saved.label || row.notes !== saved.notes;
  });
}

export function isRecordedObservation(row: DraftLine) {
  return row.recorded || row.state !== "unknown" || row.notes !== "";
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
      id: row.id, component_id: row.part?.id ?? null, extra_label: row.part ? null : row.label,
      state: row.state, quantity_seen: quantity, notes: row.notes || null,
    };
  });
}
