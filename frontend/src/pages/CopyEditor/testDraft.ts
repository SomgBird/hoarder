import type { TestResult } from "@components/OwnedCopies/testResults";
import type { CopyWithPhotosWrite } from "@types";
import { isRecordedObservation, type DraftLine } from "./inventoryDraft";

export const MAX_TEST_EVENTS_PER_SAVE = 100;

export interface DraftTestEvent {
  id: string;
  inventoryId: string;
  date: string;
  function: string;
  result: TestResult | "";
  notes: string;
}

export function newTestEvent(): DraftTestEvent {
  return {
    id: crypto.randomUUID(), inventoryId: "", date: "", function: "", result: "",
    notes: "",
  };
}

export function buildTestEvents(events: DraftTestEvent[], rows: DraftLine[]): CopyWithPhotosWrite["test_events"] {
  if (!events.length) return undefined;
  const partIds = new Set(rows.filter(isRecordedObservation).map((row) => row.id));
  return events.map((event, index) => {
    const label = `Test ${index + 1}`;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(event.date)) throw new Error(`${label} needs a date.`);
    if (!event.function.trim()) throw new Error(`${label} needs a function.`);
    if (!event.result) throw new Error(`${label} needs a result.`);
    if (event.inventoryId && !partIds.has(event.inventoryId)) {
      throw new Error(`${label} needs an inventory observation or Whole copy.`);
    }
    const data: NonNullable<CopyWithPhotosWrite["test_events"]>[number]["data"] = {
      event_date: event.date, function: event.function, result: event.result,
      ...(event.notes.trim() && { notes: event.notes }),
    };
    return { id: event.id, inventory_id: event.inventoryId || null, data };
  });
}
