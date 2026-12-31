import type { ItemRead } from "@types";

type ReleaseType = NonNullable<NonNullable<ItemRead["digital_release"]>["release_type"]>;

export const digitalReleaseTypeLabel = "Release type";

export const digitalReleaseTypes = [
  ["base_game", "Base game"],
  ["dlc", "DLC"],
  ["bundle", "Bundle"],
] as const satisfies readonly [ReleaseType, string][];
