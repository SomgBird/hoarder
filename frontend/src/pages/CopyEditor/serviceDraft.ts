import type { CopyWithPhotosWrite } from "@types";
import { isRecordedObservation, type DraftLine } from "./inventoryDraft";

export const MAX_SERVICE_EVENTS_PER_SAVE = 100;

export const optionalServiceFields = [
  { key: "pre_service_condition", label: "Pre-service condition" },
  { key: "results", label: "Results" },
  { key: "notes", label: "Notes" },
] as const;

export interface DraftServiceEvent {
  id: string;
  inventoryId: string;
  date: string;
  work: string;
  pre_service_condition: string;
  results: string;
  notes: string;
}

export function newServiceEvent(): DraftServiceEvent {
  return {
    id: crypto.randomUUID(), inventoryId: "", date: "", work: "",
    pre_service_condition: "", results: "", notes: "",
  };
}

export function buildServiceEvents(
  events: DraftServiceEvent[], rows: DraftLine[],
): CopyWithPhotosWrite["service_events"] {
  if (!events.length) return undefined;
  const partIds = new Set(rows.filter(isRecordedObservation).map((row) => row.id));
  return events.map((event, index) => {
    const label = `Service event ${index + 1}`;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(event.date)) throw new Error(`${label} needs a date.`);
    if (!event.work.trim()) throw new Error(`${label} needs a description of the work.`);
    if (event.inventoryId && !partIds.has(event.inventoryId)) {
      throw new Error(`${label} needs an inventory observation or Whole copy.`);
    }
    const data: NonNullable<CopyWithPhotosWrite["service_events"]>[number]["data"] = {
      event_date: event.date,
      work: event.work,
    };
    for (const { key } of optionalServiceFields) {
      if (event[key].trim()) data[key] = event[key];
    }
    return { id: event.id, inventory_id: event.inventoryId || null, data };
  });
}
