import type { ItemRead, OwnedCopyRead } from "@types";

type Part = ItemRead["components"][number];
type Observation = OwnedCopyRead["inventory"][number];

export const stateLabels = {
  unknown: "Unchecked", present: "Present", missing: "Missing", partial: "Partial",
  substituted: "Substituted", extra: "Extra",
} satisfies Record<Observation["state"], string>;

export function inventoryRows(parts: Part[], observations: Observation[]) {
  const byPart = new Map(observations.map((line) => [line.component_id, line]));
  return [
    ...parts.map((part) => ({ part, line: byPart.get(part.id) })),
    ...observations.filter((line) => line.state === "extra").map((line) => ({ part: undefined, line })),
  ];
}

export function describePart(part: Part) {
  const quantity = part.quantity === null ? "" : ` · expected ${part.quantity}`;
  return part.label + quantity + (part.optional ? " · optional" : "");
}
