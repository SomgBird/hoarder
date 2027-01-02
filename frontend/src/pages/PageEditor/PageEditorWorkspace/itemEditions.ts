import type { ItemRead, ItemUpdate } from "@types";
import { editionDraft, type PartDraft } from "./editionForm";
import { itemToFormState, type FormState, type Values } from "./itemForm";

export interface ReleaseDraft extends Pick<FormState, "edition" | "details" | "platforms" | "languages" | "barcodes"> {
  key: string;
  saved?: ItemRead;
  initial?: FormState;
  fields: Values;
  suggestion?: { part: PartDraft; original?: PartDraft };
}

export function releaseDraft(key: string, saved?: ItemRead): ReleaseDraft {
  const initial = saved && itemToFormState(saved);
  return {
    key, saved, initial,
    fields: { format_id: initial?.item.format_id ?? "", release_date: initial?.item.release_date ?? "" },
    edition: initial?.edition ?? editionDraft(), details: initial?.details ?? {},
    platforms: initial?.platforms ?? [], languages: initial?.languages ?? [], barcodes: initial?.barcodes ?? [],
  };
}

export function releaseDrafts(item?: ItemRead) {
  const first = releaseDraft("first", item);
  if (!item) return [first];
  return [first, ...(item.additional_editions ?? []).map((release) =>
    releaseDraft(release.key, { ...item, ...release, additional_editions: [] }))];
}

export function releaseForm(form: FormState, release: ReleaseDraft): FormState {
  const { fields, edition, details, languages, platforms, barcodes } = release;
  return { ...form, item: { ...form.item, ...fields }, edition, details, languages, platforms, barcodes };
}

export function withoutUntouchedSuggestion(parts: PartDraft[], suggestion: ReleaseDraft["suggestion"]) {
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
