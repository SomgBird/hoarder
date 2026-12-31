import type { ItemRead } from "@types";

type DigitalRelease = NonNullable<ItemRead["digital_release"]>;
type ReleaseType = NonNullable<DigitalRelease["release_type"]>;

type DigitalField = readonly [keyof Omit<DigitalRelease, "release_type" | "file_bytes">, string];

export const digitalGroups = [
  { special: "release_type", title: "Digital release", fields: [
    ["provider", "Storefront"], ["product_id", "Product ID"], ["access_model", "Access model"], ["version", "Version"],
  ] },
  { special: null, title: "Compatibility & requirements", fields: [
    ["os", "Operating system"], ["architecture", "Architecture"], ["runtime", "Required runtime"],
    ["requirements", "System requirements"], ["network", "Network requirements"], ["offline", "Offline support"],
  ] },
  { special: "file_bytes", title: "Download & distribution", fields: [
    ["download_size", "Download size"], ["delivery", "Delivery method"], ["container", "Package format"],
  ] },
  { special: null, title: "Technical identifiers", fields: [
    ["package_id", "Package ID"], ["build", "Build"],
  ] },
] as const satisfies readonly { special: "release_type" | "file_bytes" | null; title: string; fields: readonly DigitalField[] }[];

export const digitalReleaseFields = digitalGroups.flatMap<DigitalField>((group) => group.fields);

export const digitalSuggestions: Partial<Record<DigitalField[0], string[]>> = {
  provider: ["Steam", "GOG", "Epic Games Store", "itch.io", "Nintendo eShop", "PlayStation Store", "Microsoft Store"],
  access_model: ["One-time purchase", "Subscription", "Free to play", "Subscription or purchase"],
};

export const publishedPackageSizeLabel = "Published package size";

export const digitalReleaseTypeLabel = "Release type";

export const digitalReleaseTypes = [
  ["base_game", "Base game"],
  ["dlc", "DLC"],
  ["bundle", "Bundle"],
] as const satisfies readonly [ReleaseType, string][];
