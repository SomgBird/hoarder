import type { OwnedCopyRead } from "@types";

export const completenessLabels = {
  complete: "Complete",
  incomplete: "Incomplete",
} satisfies Record<NonNullable<OwnedCopyRead["completeness"]>, string>;

export function describeCompleteness(value: OwnedCopyRead["completeness"]): string {
  return value ? completenessLabels[value] : "Unknown";
}
