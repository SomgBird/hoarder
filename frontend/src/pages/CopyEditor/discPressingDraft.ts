import { discPressingFields, type DiscRingMark, type ObservedDisc } from "@components/OwnedCopies/discPressingFields";

export const MAX_DISC_RING_MARKS = 64;

export function startDiscPressing(saved?: ObservedDisc | null) {
  return {
    saved,
    catalog_id: saved?.catalog_id ?? "",
    side: saved?.side ?? "",
    layers: String(saved?.layers ?? ""),
    volume_id: saved?.volume_id ?? "",
    original_version: saved?.original_version ?? "",
    track_layout: saved?.track_layout ?? "",
    ringMarks: (saved?.ring_marks ?? []).map((mark) => ({ ...mark, id: crypto.randomUUID() })),
  };
}

export type DraftDisc = ReturnType<typeof startDiscPressing>;

export function discPressingChanged(draft?: DraftDisc, initial?: DraftDisc) {
  return discPressingFields.some(([key]) => draft?.[key] !== initial?.[key])
    || JSON.stringify(draft?.ringMarks) !== JSON.stringify(initial?.ringMarks);
}

export function hasDraftPressing(draft?: DraftDisc) {
  return !!draft && (discPressingFields.some(([key]) => Boolean(draft[key])) || draft.ringMarks.length > 0);
}

export function buildDiscPressing(draft: DraftDisc | undefined, name: string): ObservedDisc | undefined {
  if (!draft) return undefined;
  const { saved, layers, ringMarks } = draft;
  const changes: ObservedDisc = {};
  for (const [key, label] of discPressingFields) {
    if (key === "layers") continue;
    const value = draft[key];
    if (value === (saved?.[key] ?? "")) continue;
    if (value && !value.trim()) throw new Error(`${name} needs a value for ${label} or a blank field.`);
    changes[key] = value || null;
  }
  if (layers !== String(saved?.layers ?? "")) {
    const count = Number(layers);
    if (layers && (!/^\d+$/.test(layers) || !Number.isSafeInteger(count) || count < 1)) {
      throw new Error(`${name} needs a positive whole layer count or a blank field.`);
    }
    changes.layers = layers ? count : null;
  }
  const marks: DiscRingMark[] = ringMarks.map(({ kind, location, value }) => ({
    kind, location: location || null, value,
  }));
  if (JSON.stringify(marks.map(markKey)) !== JSON.stringify((saved?.ring_marks ?? []).map(markKey))) {
    if (marks.some((mark) => !mark.value.trim() || (mark.location && !mark.location.trim()))) {
      throw new Error(`${name} needs a code for each ring marking. Leave the location blank if unknown.`);
    }
    if (new Set(marks.map(markKey)).size !== marks.length) {
      throw new Error(`${name} has a duplicate ring marking at the same location.`);
    }
    changes.ring_marks = marks;
  }
  return Object.keys(changes).length ? changes : undefined;
}

function markKey({ kind, location, value }: DiscRingMark) {
  return JSON.stringify([kind, location ?? null, value]);
}
