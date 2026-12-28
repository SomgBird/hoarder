import type { ItemRead } from "./item";

type Support = ItemRead["platform_support"][number]["support"];

export const SUPPORT_LABELS = {
  native: "Native",
  backward: "Backward compatible",
  adapter: "Adapter required",
  limited: "Limited",
  incompatible: "Incompatible",
  unknown: "Unknown",
} satisfies Record<Support, string>;

export function parseSupport(value: unknown): Support {
  switch (value) {
    case "native":
    case "backward":
    case "adapter":
    case "limited":
    case "incompatible":
    case "unknown":
      return value;
    default:
      throw new Error("Choose a support level.");
  }
}
