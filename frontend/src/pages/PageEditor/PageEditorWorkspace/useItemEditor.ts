import { isCartridge, isGbaPlatform, partTypes, presetType } from "@config/partTypes";
import { cartridgeChanges, type EditionDraft, EditionError, invalidPartQuantity, matchesMedium,
  type PartIssue, type PhysicalGamePart } from "./editionForm";
import { useState } from "react";
import type { ItemRead, ItemType } from "@types";
import { formatEditorStatus, formatSaveError, type SaveStatus } from "./itemSaveStatus";
import { ApiError, InvalidResponseError, type ValidationIssue } from "@services/client";
import type { EditorSection } from "./EditorTabs";
import type { PageData } from "../pageTypes";
import { saveExistingItem, saveNewItem } from "./saveNewItem";
import { defaultItemLayout, draftBlocks, writeBlocks, type DraftItemLayout } from "../itemLayout";
import { useReferenceData } from "./referenceData";
import { withoutUntouchedSuggestion, releaseDraft, releaseDrafts, releaseForm, type ReleaseDraft, type EditionChange } from "./itemEditions";
import { buildItemCreate, additionalEditionChange, buildItemUpdate, type Values } from "./itemForm";

export type ItemEditorSource = { initialData: PageData; existingItem?: never } | { initialData?: never; existingItem: ItemRead };

/** Own the draft and successful-write checkpoints across image retries. */
export function useItemEditor({ initialData, existingItem }: ItemEditorSource, onSaved?: (item: ItemRead) => void) {
  const [active, setActive] = useState<EditorSection>("General");
  const [releases, setReleases] = useState(() => releaseDrafts(existingItem));
  const initialForm = releases[0].initial;
  const [itemType, setItemType] = useState<ItemType | null>(initialForm?.itemType ?? initialData?.itemType ?? null);
  const [shared, setShared] = useState<Values>(initialForm?.item ?? { is_owned: false });
  const [selected, selectRelease] = useState(0);
  const current = releases[selected];
  const { edition, details, platforms, languages, barcodes } = current;
  const item: Values = { ...shared, ...current.fields };

  function editRelease(change: Partial<ReleaseDraft>) {
    setReleases((rows) => rows.map((row, index) => index === selected ? { ...row, ...change } : row));
  }

  function setItem(values: Values) {
    const { format_id, release_date, ...rest } = values;
    setShared(rest);
    editRelease({ fields: { format_id, release_date } });
  }

  const setEdition = (edition: EditionDraft) => editRelease({ edition });
  const setDetails = (details: Values) => editRelease({ details });
  const setPlatforms = (platforms: Values[]) => editRelease({ platforms });
  const setLanguages = (languages: Values[]) => editRelease({ languages });
  const setBarcodes = (barcodes: Values[]) => editRelease({ barcodes });
  const [titles, setTitles] = useState<Values[]>(initialForm?.titles ?? [
    { title_text: initialData?.title ?? "", short_text: "", language_code: "en" },
  ]);
  const [authorCredits, setAuthorCredits] = useState<Values[]>(initialForm?.authorCredits ?? []);
  const [companyCredits, setCompanyCredits] = useState<Values[]>(initialForm?.companyCredits ?? []);
  const [layout, setLayout] = useState<DraftItemLayout>(() => existingItem?.page_layout
    ? { theme: existingItem.page_layout.theme, blocks: draftBlocks(existingItem.page_layout.blocks) } : defaultItemLayout());
  const [layoutChanged, setLayoutChanged] = useState(false);
  const [layoutPicking, setLayoutPicking] = useState(false);

  const [status, setStatus] = useState<SaveStatus>("idle");
  // A successful write is a checkpoint if a later image upload needs a retry.
  const [savedItem, setSavedItem] = useState<ItemRead | null>(null);
  const [coverFile, setCoverFile] = useState<File | null>(null);
  const [coverError, setCoverError] = useState("");
  const [iconFile, setIconFile] = useState<File | null>(null);
  const [iconError, setIconError] = useState("");
  const [autoGenerateIcon, setAutoGenerateIcon] = useState(!existingItem);
  const [uploadKind, setUploadKind] = useState<"cover" | "icon">("cover");
  const [error, setError] = useState("");
  const [validationErrors, setValidationErrors] = useState<ValidationIssue[]>([]);
  const references = useReferenceData(itemType);
  const platform = references.options["game-platforms"].find((entry) => entry.value === details.game_platform_id);
  const gba = itemType === "game" && isGbaPlatform(platform?.label);
  const [partIssue, setPartIssue] = useState<PartIssue>();

  function formatName(id: Values[string]) {
    const saved = current.saved?.format;
    const name = saved && String(saved.id) === id
      ? saved.name : references.options.formats.find((option) => option.value === id)?.label;
    return name?.trim().toLowerCase();
  }

  function physicalMedium(id: Values[string]): PhysicalGamePart | undefined {
    if (itemType !== "game") return;
    switch (formatName(id)) {
      case "cartridge": return "Cartridge";
      case "optical disc": return "Disc";
    }
  }

  const medium = physicalMedium(item.format_id);
  const requiredPart = medium && edition.parts.find((part) => !part.optional && matchesMedium(part, medium));

  function chooseRelease(index: number) {
    setPartIssue(undefined);
    selectRelease(index);
  }

  function addRelease() {
    setReleases([...releases, releaseDraft(crypto.randomUUID())]);
    chooseRelease(releases.length);
  }

  function discardRelease() {
    if (selected === 0 || current.saved) return;
    setReleases(releases.filter((_, index) => index !== selected));
    chooseRelease(selected - 1);
  }

  function prepareMedium(next?: PhysicalGamePart) {
    const parts = withoutUntouchedSuggestion(edition.parts, current.suggestion);
    let suggestion: ReleaseDraft["suggestion"];
    if (next && !parts.some((part) => !part.optional && matchesMedium(part, next))) {
      const optional = parts.findIndex((part) => matchesMedium(part, next));
      if (optional >= 0) {
        const original = parts[optional];
        parts[optional] = { ...original, optional: false };
        suggestion = { part: parts[optional], original };
      } else {
        const part = { id: crypto.randomUUID(), label: next, kind: next, quantity: "1", optional: false };
        suggestion = { part };
        parts.push(part);
      }
    }
    editRelease({ edition: { ...edition, parts }, suggestion });
  }

  function changeCatalog(values: Values) {
    if (values.format_id !== item.format_id) prepareMedium(physicalMedium(values.format_id));
    setItem(values);
  }

  function validateParts({ edition, saved: source }: ReleaseDraft): PartIssue | undefined {
    const types = partTypes(itemType);
    for (const [index, part] of edition.parts.entries()) {
      if (!part.label.trim()) return { index, field: "label", message: "Enter a part name." };
      if (!part.kind.trim()) return { index, field: part.custom ? "custom" : "kind", message: "Choose or enter a part type." };
      const saved = source?.components?.find((entry) => entry.id === part.id);
      if (part.custom) {
        const match = presetType(types, part.kind) ?? (itemType === "game" && isCartridge(part.kind) && "Cartridge");
        if (match && saved?.kind !== part.kind) {
          return { index, field: "custom", message: `Choose ${match} in Part type or enter a different custom type.` };
        }
      }
      if (itemType !== "game" || part.custom || !isCartridge(part.kind)) {
        const changes = cartridgeChanges(part.expected_cartridge, saved?.expected_cartridge);
        if (Object.values(changes).some((value) => value != null)) {
          return { index, field: "kind", message: "Choose Cartridge to save the edited cartridge details or clear them." };
        }
      }
      const count = part.quantity.trim();
      if (invalidPartQuantity(count)) {
        return { index, field: "quantity", message: "Enter a positive whole quantity or leave it blank." };
      }
    }
  }

  const imageItem = savedItem ?? existingItem;
  const hasCover = !!(coverFile || imageItem?.cover_image_path);
  const generateIconFromCover = autoGenerateIcon && hasCover;

  function changeItemType(next: ItemType | null) {
    if (!next || next === itemType) return;
    prepareMedium();
    setItemType(next);
    setPlatforms([]);
    setDetails({}); // subtype fields differ per type, so old values don't apply
    setItem({ ...item, format_id: "", genre_ids: [] });
  }

  async function save() {
    if (status !== "idle" || layoutPicking || coverError || iconError || references.loading || references.error || references.pending) return;
    setValidationErrors([]);
    if (!itemType) {
      setError("Item type is required.");
      return;
    }
    for (const [index, release] of releases.entries()) {
      const issue = validateParts(release);
      if (issue) {
        selectRelease(index);
        setPartIssue(issue);
        setActive("Edition");
        setError(`Expected contents, part ${issue.index + 1}. ${issue.message}`);
        return;
      }
    }
    setPartIssue(undefined);
    setError("");

    const form = releaseForm({
      itemType, item, edition, details, platforms, titles, languages, barcodes, authorCredits, companyCredits,
    }, releases[0]);
    setStatus(savedItem ? "uploading" : existingItem ? "updating" : "creating");
    let itemSaved = savedItem !== null;
    let validatingFirst = true;
    try {
      const createPayload = existingItem ? null : buildItemCreate(form);
      const updatePayload = existingItem && initialForm ? buildItemUpdate(form, initialForm) : null;
      const payload = updatePayload ?? createPayload;
      validatingFirst = false;
      const additional: EditionChange[] = [];
      for (const [index, row] of releases.entries()) {
        if (index === 0) continue;
        try {
          const change = additionalEditionChange(releaseForm(form, row), row.initial);
          if (!row.saved && !Object.keys(change).length) {
            throw new EditionError(`Edition ${index + 1} is empty. Enter release details or choose Discard draft.`);
          }
          if (Object.keys(change).length) additional.push({ key: row.key, ...change });
        } catch (cause) {
          chooseRelease(index);
          setActive("Edition");
          throw cause;
        }
      }
      if (payload && additional.length) payload.additional_editions = additional;
      if (payload && layoutChanged) payload.page_layout = { theme: layout.theme, blocks: writeBlocks(layout.blocks) };
      const options = {
        cover: coverFile, icon: iconFile, savedItem, generateIconFromCover,
        onSaved(item: ItemRead) {
          itemSaved = true;
          setSavedItem(item);
        },
        onUploading(kind: "cover" | "icon") {
          setUploadKind(kind);
          setStatus("uploading");
        },
        onUploaded(kind: "cover" | "icon") {
          if (kind === "cover") setCoverFile(null);
          else {
            setIconFile(null);
            setAutoGenerateIcon(false);
          }
        },
      };
      const saved = existingItem && updatePayload
        ? await saveExistingItem({ ...options, id: existingItem.id, payload: updatePayload })
        : await saveNewItem({ ...options, payload: createPayload! });
      setSavedItem(saved);
      setStatus("saved");
      onSaved?.(saved);
    } catch (error) {
      setStatus("idle");
      if (validatingFirst && (error instanceof EditionError || itemType === "hardware" && !releases[0].details.kind)) {
        chooseRelease(0);
        setActive("Edition");
      }
      const isUnconfirmed = error instanceof InvalidResponseError || error instanceof TypeError
        || (error instanceof Error && error.name === "TimeoutError");
      let message = error instanceof Error ? error.message : "Failed to save item.";
      if (error instanceof EditionError || (error instanceof ApiError && error.code === "component_in_use")) {
        setActive("Edition");
        if (error instanceof ApiError && error.copyIds.length) {
          message += ` Affected copies include ${error.copyIds.map((id) => `#${id}`).join(", ")}.`;
        }
      }
      setError(formatSaveError({
        message,
        isEditing: !!existingItem, hasCheckpoint: itemSaved, isUnconfirmed,
      }));
      if (itemSaved) setActive("Images");
      if (error instanceof ApiError) setValidationErrors(error.errors);
    }
  }

  const locked = status !== "idle" || references.pending > 0;
  const busy = status === "creating" || status === "updating" || status === "uploading" || references.pending > 0;
  const { saveLabel, statusText } = formatEditorStatus({
    status, uploadKind, generateIconFromCover, isEditing: !!existingItem, hasCheckpoint: !!savedItem,
    hasSavedImages: !!(savedItem?.cover_image_path || savedItem?.icon_image_path),
    hasPendingImages: !!(coverFile || iconFile || generateIconFromCover),
    hasImageError: !!(coverError || iconError),
    isLoadingReferences: references.loading, isAddingReference: references.pending > 0,
  });

  return {
    releases, selected, chooseRelease, addRelease, discardRelease,
    active, setActive, references, edition, setEdition, gba, partIssue, format: formatName(item.format_id),
    metadata: { multipleEditions: releases.length > 1, itemType, item, details, platforms, titles, languages, barcodes, authorCredits, companyCredits,
      medium, requiredPart, changeCatalog, prepareMedium,
      changeItemType, setItem, setDetails, setPlatforms, setTitles, setLanguages, setBarcodes, setAuthorCredits, setCompanyCredits },
    layout, setLayout, setLayoutChanged, layoutPicking, setLayoutPicking,
    savedItem, imageItem, coverFile, coverError, setCoverFile, setCoverError,
    iconFile, iconError, setIconFile, setIconError, hasCover, generateIconFromCover, setAutoGenerateIcon,
    error, validationErrors, locked, busy, save, saveLabel, statusText,
  };
}

export type ItemEditor = ReturnType<typeof useItemEditor>;
