import type { ItemRead } from "@types";

type DigitalRelease = NonNullable<ItemRead["digital_release"]>;
type ReleaseType = NonNullable<DigitalRelease["release_type"]>;

export const digitalReleaseFields = [
  ["provider", "Storefront"],
  ["product_id", "Public product ID"],
  ["package_id", "Public package ID"],
  ["version", "Advertised version"],
  ["build", "Advertised build"],
  ["os", "Advertised operating system"],
  ["architecture", "Advertised architecture"],
  ["download_size", "Advertised download size"],
  ["access_model", "Advertised access model"],
  ["delivery", "Delivery method"],
  ["container", "Package format"],
  ["runtime", "Required runtime"],
  ["requirements", "System requirements"],
  ["network", "Network requirements"],
  ["offline", "Offline support"],
] as const satisfies readonly [keyof Omit<DigitalRelease, "release_type" | "file_bytes">, string][];

export const publishedPackageSizeLabel = "Published package size";

export const digitalReleaseTypeLabel = "Release type";

export const digitalReleaseTypes = [
  ["base_game", "Base game"],
  ["dlc", "DLC"],
  ["bundle", "Bundle"],
] as const satisfies readonly [ReleaseType, string][];
