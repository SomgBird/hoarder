import type { OwnedCopyRead } from "@types";

export type ObservedDisc = NonNullable<OwnedCopyRead["inventory"][number]["observed_disc"]>;
export type DiscRingMark = NonNullable<ObservedDisc["ring_marks"]>[number];

export const discPressingFields = [
  ["catalog_id", "Disc label code"],
  ["side", "Observed side"],
  ["layers", "Layer count"],
  ["volume_id", "Volume ID"],
  ["original_version", "On-disc build"],
  ["track_layout", "Track layout"],
] as const;

export const ringKindLabels = {
  matrix: "Matrix code", mastering: "Mastering code", mould: "Mould code",
} satisfies Record<DiscRingMark["kind"], string>;
