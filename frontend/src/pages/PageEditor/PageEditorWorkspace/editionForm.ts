import { isCartridge } from "@config/partTypes";
import type { ItemCreate, ItemRead, ItemType, ItemUpdate } from "@types";
import { digitalReleaseFields } from "@config/digitalRelease";
import { expectedCartridgeFields } from "@config/expectedCartridge";

type Edition = NonNullable<ItemCreate["edition"]>;
type Part = NonNullable<ItemCreate["components"]>[number];
type DigitalRelease = NonNullable<ItemCreate["digital_release"]>;
type DigitalReleaseDraft = Omit<DigitalRelease, "file_bytes"> & { file_bytes: string };

export const editionFields = [
  ["edition_label", "Edition name"], ["series", "Series"], ["volume_label", "Volume"],
  ["printing", "Printing"], ["variant", "Variant"], ["packaging", "Packaging"],
  ["release_label", "Release as printed"],
] as const satisfies readonly [keyof Edition, string][];

export const releasePrecision = ["year", "month", "day", "label"] as const;

export const expectedDiscFields = [
  ["family", "Disc family"],
  ["region", "Disc region"],
  ["catalog_id", "Disc catalog ID"],
  ["original_version", "Intended build"],
  ["required_accessories", "Required accessories"],
] as const;

export type PartDraft = Omit<Part, "quantity" | "source_id"> & { quantity: string; printedCodes?: string[]; custom?: boolean };
const formatParts = {
  game: { cartridge: "Cartridge", "optical disc": "Disc" },
  book: { hardcover: "Volume", paperback: "Volume", "mass market paperback": "Volume", "boxed set": "Volume" },
  film: { dvd: "Disc", "blu-ray": "Disc", "4k uhd blu-ray": "Disc", laserdisc: "Disc", vhs: "Tape" },
  journal_issue: { print: "Issue" },
  board_game: { boxed: "Box" },
} as const;

export type RequiredPartKind = "Cartridge" | "Disc" | "Tape" | "Volume" | "Issue" | "Box" | "Figure" | "Device" | "Piece";

export function requiredPartKind(type: ItemType | null, format?: string): RequiredPartKind | undefined {
  switch (type) {
    case null: return;
    case "figurine":
    case "miniature": return "Figure";
    case "hardware": return "Device";
    case "lego_set": return "Piece";
    default: return Object.entries(formatParts[type]).find(([name]) => name === format)?.[1];
  }
}

export function matchesMedium(part: PartDraft, medium: RequiredPartKind) {
  return !part.custom && (medium === "Cartridge" ? isCartridge(part.kind) : part.kind.trim().toLowerCase() === medium.toLowerCase());
}

export interface EditionDraft {
  fields: Omit<Edition, "source_id">;
  parts: PartDraft[];
  removed?: { part: PartDraft; index: number }[];
  digitalRelease: DigitalReleaseDraft;
}

export function editionDraft(source?: ItemRead): EditionDraft {
  const fields: EditionDraft["fields"] = {};
  for (const [key] of editionFields) fields[key] = source?.edition?.[key] ?? "";
  fields.release_precision = source?.edition?.release_precision ?? null;
  const parts = (source?.components ?? []).map((part) => ({
    id: part.id, label: part.label, kind: part.kind, role: part.role, medium: part.medium, optional: part.optional,
    quantity: String(part.quantity ?? ""), printed_code: part.printed_codes?.[0], printedCodes: part.printed_codes,
    expected_disc: part.expected_disc ?? undefined,
    expected_cartridge: part.expected_cartridge ?? undefined,
  }));
  const digitalRelease: DigitalReleaseDraft = { file_bytes: String(source?.digital_release?.file_bytes ?? "") };
  for (const [key] of digitalReleaseFields) digitalRelease[key] = source?.digital_release?.[key] ?? "";
  digitalRelease.release_type = source?.digital_release?.release_type ?? null;
  return { fields, parts, digitalRelease };
}

export class EditionError extends Error {}

export interface PartIssue {
  index: number;
  field: "label" | "kind" | "custom" | "quantity";
  message: string;
}

export function invalidPartQuantity(count: string) {
  return count !== "" && (!/^\d+$/.test(count) || !Number.isSafeInteger(Number(count)) || Number(count) < 1);
}

export function cartridgeChanges(current: Part["expected_cartridge"], previous: Part["expected_cartridge"]) {
  const changes: NonNullable<Part["expected_cartridge"]> = {};
  for (const [key] of expectedCartridgeFields) {
    const value = current?.[key] ?? "";
    if (value !== (previous?.[key] ?? "")) changes[key] = value.trim() ? value : null;
  }
  if ((current?.rtc ?? null) !== (previous?.rtc ?? null)) changes.rtc = current?.rtc ?? null;
  return changes;
}

function storedParts(parts: PartDraft[]) {
  return JSON.stringify(parts, (key, value) => key === "custom" ? undefined : value);
}

function writePart({ part, index, initial }: { part: PartDraft; index: number; initial?: PartDraft }): Part {
  const { id, kind, label, quantity, medium, role, optional, printed_code } = part;
  if (!label.trim() || !kind.trim()) throw new EditionError(`Open Expected contents. Part ${index + 1} needs a name and type.`);
  const result: Part = { id, label, kind };
  // A reorder replaces membership. Leave untouched observations and source references on the server.
  if (quantity !== initial?.quantity) {
    const count = quantity.trim();
    if (invalidPartQuantity(count)) {
      throw new EditionError(`Open Expected contents. Part ${index + 1} needs a positive whole quantity or a blank for unknown.`);
    }
    result.quantity = count ? Number(count) : null;
  }
  if (medium !== initial?.medium) result.medium = medium?.trim() ? medium : null;
  if (role !== initial?.role) result.role = role?.trim() ? role : null;
  if (printed_code !== initial?.printed_code) result.printed_code = printed_code?.trim() ? printed_code : null;
  if (optional !== initial?.optional) result.optional = optional;
  const cartridge = cartridgeChanges(part.expected_cartridge, initial?.expected_cartridge);
  if (Object.keys(cartridge).length) result.expected_cartridge = cartridge;
  for (const [key] of expectedDiscFields) {
    const value = part.expected_disc?.[key];
    if (value !== initial?.expected_disc?.[key]) {
      result.expected_disc ??= {};
      result.expected_disc[key] = value?.trim() ? value : null;
    }
  }
  const download = part.expected_disc?.extra_download;
  if (download !== initial?.expected_disc?.extra_download) {
    result.expected_disc ??= {};
    result.expected_disc.extra_download = download ?? null;
  }
  return result;
}

type SharedEditionChanges = Pick<ItemUpdate, "edition" | "components" | "digital_release">;

export function editionChanges(draft: EditionDraft, initial = editionDraft()): SharedEditionChanges {
  const edition: Edition = {};
  for (const [key] of editionFields) {
    const value = draft.fields[key];
    if (value !== initial.fields[key]) edition[key] = value?.trim() ? value : null;
  }
  if (draft.fields.release_precision !== initial.fields.release_precision) {
    edition.release_precision = draft.fields.release_precision;
  }
  const changes: SharedEditionChanges = {};
  if (Object.keys(edition).length) changes.edition = edition;
  for (const [key] of digitalReleaseFields) {
    const value = draft.digitalRelease[key];
    if (value !== initial.digitalRelease[key]) {
      changes.digital_release ??= {};
      changes.digital_release[key] = value?.trim() ? value : null;
    }
  }
  if (draft.digitalRelease.release_type !== initial.digitalRelease.release_type) {
    changes.digital_release ??= {};
    changes.digital_release.release_type = draft.digitalRelease.release_type ?? null;
  }
  if (draft.digitalRelease.file_bytes !== initial.digitalRelease.file_bytes) {
    const size = draft.digitalRelease.file_bytes.trim();
    const byteCount = Number(size);
    if (size && (!/^\d+$/.test(size) || !Number.isSafeInteger(byteCount))) {
      throw new EditionError("In Digital release → Download & distribution, enter the package size as a whole number of bytes or leave it blank.");
    }
    changes.digital_release ??= {};
    changes.digital_release.file_bytes = size ? byteCount : null;
  }
  if (storedParts(draft.parts) !== storedParts(initial.parts)) {
    const previous = new Map(initial.parts.map((part) => [part.id, part]));
    changes.components = draft.parts.map((part, index) => writePart({ part, index, initial: previous.get(part.id) }));
  }
  return changes;
}

export function movePart({ parts, index, direction }: { parts: PartDraft[]; index: number; direction: -1 | 1 }) {
  const target = index + direction;
  if (!parts[index] || !parts[target]) return parts;
  const next = [...parts];
  next.splice(target, 0, ...next.splice(index, 1));
  return next;
}
