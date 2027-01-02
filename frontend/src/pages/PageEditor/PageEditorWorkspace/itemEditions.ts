import type { ItemRead, ItemType, ItemUpdate } from "@types";
import { editionDraft, invalidPartQuantity, matchesMedium, requiredPartKind, type PartDraft } from "./editionForm";
import { itemToFormState, type FormState, type Values } from "./itemForm";

export interface ReleaseDraft extends Pick<FormState, "edition" | "details" | "platforms" | "languages" | "barcodes"> {
  key: string;
  saved?: ItemRead;
  initial?: FormState;
  fields: Values;
  suggestion?: { part: PartDraft; original?: PartDraft };
}

function releaseDraft(key: string, saved?: ItemRead): ReleaseDraft {
  const initial = saved && itemToFormState(saved);
  return {
    key, saved, initial,
    fields: { format_id: initial?.item.format_id ?? "", release_date: initial?.item.release_date ?? "" },
    edition: initial?.edition ?? editionDraft(), details: initial?.details ?? {},
    platforms: initial?.platforms ?? [], languages: initial?.languages ?? [], barcodes: initial?.barcodes ?? [],
  };
}

export function newRelease(key: string, type: ItemType | null) {
  return preparePart(releaseDraft(key), { type });
}

export function releaseDrafts(item?: ItemRead, type: ItemType | null = null) {
  if (!item) return [newRelease("first", type)];
  const first = releaseDraft("first", item);
  return [first, ...(item.additional_editions ?? []).map((release) =>
    releaseDraft(release.key, { ...item, ...release, additional_editions: [] }))];
}

export function releaseForm(form: FormState, release: ReleaseDraft): FormState {
  const { fields, edition, details, languages, platforms, barcodes } = release;
  return { ...form, item: { ...form.item, ...fields }, edition, details, languages, platforms, barcodes };
}

export function preparePart(row: ReleaseDraft, { type, format }: { type: ItemType | null; format?: string }): ReleaseDraft {
  const kind = requiredPartKind(type, format);
  const count = String(row.details.number_of_pieces ?? "");
  let quantity = "1";
  if (kind === "Piece") quantity = invalidPartQuantity(count) ? "" : count;
  if (type === "book" && format === "boxed set") quantity = "";

  // Keep the same component ID when only the binding or piece count changes.
  const previous = row.suggestion?.part;
  if (kind && previous && !row.suggestion?.original && matchesMedium(previous, kind) && row.edition.parts.includes(previous)) {
    const part = { ...previous, quantity };
    const parts = row.edition.parts.map((entry) => entry === previous ? part : entry);
    return { ...row, edition: { ...row.edition, parts }, suggestion: { part } };
  }

  const parts = withoutUntouchedSuggestion(row.edition.parts, row.suggestion);
  let suggestion: ReleaseDraft["suggestion"];
  if (kind && !parts.some((part) => !part.optional && matchesMedium(part, kind))) {
    const index = parts.findIndex((part) => matchesMedium(part, kind));
    if (index >= 0) {
      const original = parts[index];
      parts[index] = { ...original, optional: false };
      suggestion = { part: parts[index], original };
    } else {
      const part = { id: crypto.randomUUID(), label: kind, kind, quantity, optional: false };
      suggestion = { part };
      parts.push(part);
    }
  }
  return { ...row, edition: { ...row.edition, parts }, suggestion };
}

function withoutUntouchedSuggestion(parts: PartDraft[], suggestion: ReleaseDraft["suggestion"]) {
  const next = [...parts];
  if (suggestion) {
    const index = next.indexOf(suggestion.part);
    if (index >= 0) {
      if (suggestion.original) next[index] = suggestion.original;
      else next.splice(index, 1);
    }
  }
  return next;
}

export type EditionChange = NonNullable<ItemUpdate["additional_editions"]>[number];
